import { useState } from 'react';
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { Link } from 'react-router-dom';
import Campo from './Campo';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../hooks/useCart';
import useCopiar from '../hooks/useCopiar';
import api from '../lib/api';
import { avisar } from '../lib/aviso';
import { ENVIOS } from '../lib/envios';
import { formatearPrecio } from '../lib/formato';

const REGIONES = [
  'Arica y Parinacota', 'Tarapacá', 'Antofagasta', 'Atacama', 'Coquimbo', 'Valparaíso', 'Metropolitana', "O'Higgins",
  'Maule', 'Ñuble', 'Biobío', 'Araucanía', 'Los Ríos', 'Los Lagos', 'Aysén', 'Magallanes',
];

const CAMPOS = [
  { name: 'nombre', texto: 'Nombre completo', type: 'text', autoComplete: 'name', className: 'sm:col-span-2' },
  { name: 'email', texto: 'Correo', type: 'email', autoComplete: 'email' },
  { name: 'telefono', texto: 'Teléfono', type: 'tel', autoComplete: 'tel-national', pattern: '[0-9]{9}', title: '9 dígitos, sin espacios', placeholder: '912345678' },
  { name: 'direccion', texto: 'Dirección', type: 'text', autoComplete: 'street-address', className: 'sm:col-span-2' },
  { name: 'ciudad', texto: 'Ciudad', type: 'text', autoComplete: 'address-level2' },
];

/** Para probar la compra sin escribir nada. example.com está reservado para ejemplos. */
const INVENTADOS = { nombre: 'Ana Prueba', email: 'ana@example.com', telefono: '912345678', direccion: 'Calle Inventada 123', ciudad: 'Santiago' };
const TARJETA_DE_PRUEBA = '4242 4242 4242 4242';

/**
 * Los datos de despacho y la tarjeta. Con `pendiente` ({ id, numero, total, clientSecret, nombre }) paga un pedido
 * que ya existe, así que solo pide la tarjeta.
 */
export default function CheckoutForm({ total, pendiente, cerrarModal, onSuccess }) {
  const stripe = useStripe();
  const elements = useElements();
  const { user, enterAsGuest } = useAuth();
  const { abrirCarrito } = useCart();
  const [copiado, copiar] = useCopiar();
  const [cargando, setCargando] = useState(false);
  const [fallo, setFallo] = useState(false);

  // Datos del cliente. Quien compró sin registrarse tiene una cuenta, pero sin nada suyo.
  const cuenta = user?.is_guest ? null : user;
  const [datos, setDatos] = useState({
    nombre: pendiente?.nombre ?? cuenta?.name ?? '',
    email: cuenta?.email ?? '',
    direccion: '',
    ciudad: '',
    telefono: '',
    region: 'Metropolitana'
  });

  const [shippingMethod, setShippingMethod] = useState('Starken');

  const [errors, setErrors] = useState({});

  // El backend crea el pedido y vacía la bolsa antes del cobro. Una sola clave por
  // checkout y guardar el pedido permiten reintentar el pago sin duplicarlo.
  const [claveCheckout] = useState(() => crypto.randomUUID());
  const [pedido, setPedido] = useState(pendiente ?? null);

  const costoEnvio = ENVIOS.find((envio) => envio.metodo === shippingMethod).costo;
  const totalAPagar = pedido ? pedido.total : total + costoEnvio;

  const handleChange = (e) => {
    setDatos({ ...datos, [e.target.name]: e.target.value });
    if (errors[e.target.name]) {
      setErrors(prev => ({ ...prev, [e.target.name]: false }));
    }
  };

  // Solo completa lo que falta.
  const rellenar = () => {
    setDatos((antes) => ({ ...antes, ...Object.fromEntries(Object.entries(INVENTADOS).filter(([campo]) => !antes[campo].trim())) }));
    setErrors({});
  };

  const avisarFallo = (opciones) => {
    avisar({ icon: 'error', ...opciones });
    setFallo(true);
    setCargando(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!stripe || !elements || cargando) return;

    // Validar campos requeridos y resaltar en rojo si están vacíos. Un pedido creado ya los tiene.
    const vacios = pedido ? [] : CAMPOS.filter(({ name }) => !datos[name].trim());
    if (vacios.length > 0) {
      setErrors(Object.fromEntries(vacios.map(({ name }) => [name, true])));
      avisar({ title: 'Faltan datos', text: 'Completa los campos marcados en rojo.', icon: 'warning' });
      return;
    }

    setCargando(true);

    try {
      // 1. Crear el pedido, salvo que un intento anterior ya lo haya creado
      let actual = pedido;
      if (!actual) {
        if (!user) await enterAsGuest();
        const { client_secret, data } = await api.post('/orders/checkout', {
          shipping_name: datos.nombre,
          shipping_street: datos.direccion,
          shipping_city: datos.ciudad,
          shipping_region: datos.region,
          shipping_phone: datos.telefono,
          shipping_method: shippingMethod
        }, { 'Idempotency-Key': claveCheckout });
        actual = { id: data.id, numero: data.order_number, total: Number(data.total), clientSecret: client_secret };
        setPedido(actual);
        if (client_secret === null) {
          window.location.href = `/mi-cuenta?order_id=${actual.id}`;
          return;
        }
        if (actual.total !== totalAPagar) {
          await avisar({ title: 'El total cambió', text: `Ahora son ${formatearPrecio(actual.total)}. Confirma de nuevo para pagar.`, icon: 'info' });
          setCargando(false);
          return;
        }
      }

      // 2. Confirmar pago con Stripe
      const result = await stripe.confirmCardPayment(actual.clientSecret, {
        payment_method: {
          card: elements.getElement(CardElement),
          billing_details: {
            name: datos.nombre,
            email: datos.email || undefined,
          },
        },
      });

      // Si un intento anterior sí se cobró, Stripe responde con error pero incluye el pago exitoso.
      const pago = result.paymentIntent ?? result.error?.payment_intent;

      if (pago?.status === 'succeeded') {
        // El servidor comprueba el cobro con Stripe y marca el pedido. Si no alcanza en 5 segundos, lo hará el aviso de Stripe.
        const comprobado = Promise.race([api.post(`/orders/${actual.id}/payment`, {}), new Promise((listo) => setTimeout(listo, 5000))]).catch(() => {});
        // Sigue en «Procesando» hasta salir de la página, para que no se pueda pagar de nuevo.
        await avisar({
          title: '¡Pago Exitoso!',
          text: `Tu pedido ${actual.numero} quedó listo. Te llevamos a tu cuenta…`,
          icon: 'success',
          timer: 2000,
          showConfirmButton: false,
        });
        await comprobado;
        onSuccess();
        window.location.href = `/mi-cuenta?order_id=${actual.id}`;
      } else if (pago?.status === 'processing') {
        await avisar({ title: 'Stripe todavía está confirmando el pago', text: 'Puedes ver el estado en tu cuenta.', icon: 'info', timer: 3000 });
        window.location.href = `/mi-cuenta?order_id=${actual.id}`;
      } else if (pago?.status === 'canceled') {
        await avisar({ title: 'Este pedido se anuló', text: 'Pasó más de una hora sin pago y los productos volvieron a la tienda. En tu cuenta puedes pedirlos otra vez.', icon: 'info' });
        window.location.href = '/mi-cuenta';
      } else {
        avisarFallo({
          title: 'Pago no completado',
          text: `${result.error?.message ?? 'Stripe todavía no confirma el pago.'} Tu pedido sigue pendiente: puedes intentarlo otra vez.`,
        });
      }
    } catch (error) {
      // Algo se agotó o salió de la venta mientras pagaba. Se arregla en la bolsa, no en este formulario.
      if (error.data?.code === 'BAG_CHANGED') {
        await avisar({ title: 'Tu bolsa cambió', text: error.message, icon: 'info', confirmButtonText: 'Ver mi bolsa' });
        cerrarModal();
        abrirCarrito();
        return;
      }
      avisarFallo({ title: pedido ? 'No se pudo pagar' : 'No se pudo hacer el pedido', text: error.message || 'Inténtalo de nuevo en unos segundos.' });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <fieldset hidden={Boolean(pendiente)} disabled={Boolean(pedido)} className="grid gap-4 sm:grid-cols-2">
        <legend className="letrero text-3xl">Dónde te lo dejamos</legend>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 sm:col-span-2">
          <button type="button" onClick={rellenar} className="enlace">Rellenar con datos inventados</button>
          {!user && <Link to="/mi-cuenta?volver=pago" className="enlace">Ya tengo cuenta</Link>}
        </div>
        {CAMPOS.map(({ name, texto, className, ...campo }) => (
          <Campo key={name} id={`pago-${name}`} name={name} texto={texto} required value={datos[name]} onChange={handleChange} error={errors[name]} className={className} {...campo} />
        ))}
        <Campo id="pago-region" name="region" texto="Región" required value={datos.region} onChange={handleChange} opciones={REGIONES.map((region) => [region, region])} />
        <Campo
          id="pago-envio"
          texto="Método de envío"
          value={shippingMethod}
          onChange={(e) => setShippingMethod(e.target.value)}
          opciones={ENVIOS.map(({ metodo, detalle, costo }) => [metodo, `${metodo} (${detalle}): ${costo ? formatearPrecio(costo) : 'gratis'}`])}
          className="sm:col-span-2"
        />
      </fieldset>

      <div>
        <h3 className="letrero text-3xl">Tarjeta</h3>
        <div className="mt-3 rounded-chapa bg-papel px-4 py-4 shadow-[inset_0_0_0_2px_#8b887f] focus-within:shadow-[inset_0_0_0_3px_var(--color-asfalto)]">
          <CardElement options={{
            hidePostalCode: true,
            style: {
              base: { fontSize: '16px', color: '#15130f', fontFamily: 'Archivo, Arial, sans-serif', fontWeight: '500', '::placeholder': { color: '#5b5951' } },
              invalid: { color: '#b9301f' },
            },
          }} />
        </div>
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-6">
          <p className="text-sm font-medium text-humo">Para probar: {TARJETA_DE_PRUEBA}, cualquier fecha futura y cualquier CVC.</p>
          <button type="button" onClick={() => copiar(TARJETA_DE_PRUEBA)} className="enlace text-sm">{copiado ? 'Número copiado' : 'Copiar el número'}</button>
        </div>
      </div>

      <dl className="border-t-2 border-dashed border-asfalto pt-4 text-lg font-medium">
        {!pedido && (
          <>
            <div className="flex justify-between"><dt>Tu bolsa</dt><dd>{formatearPrecio(total)}</dd></div>
            <div className="flex justify-between"><dt>Envío</dt><dd>{costoEnvio ? formatearPrecio(costoEnvio) : 'Gratis'}</dd></div>
          </>
        )}
        <div className="mt-1 flex items-baseline justify-between"><dt className="font-bold">Total</dt><dd className="letrero text-5xl">{formatearPrecio(totalAPagar)}</dd></div>
      </dl>

      {pedido && fallo && !cargando && (
        <p role="status" className="bg-micro px-4 py-3 font-semibold leading-snug">
          Tu pedido {pedido.numero} está creado y pendiente de pago. Revisa la tarjeta e intenta de nuevo, o págalo más tarde desde tu cuenta.
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <button type="button" disabled={cargando} onClick={cerrarModal} className="boton boton-linea">{pedido ? 'Pagar después' : 'Cancelar'}</button>
        <button disabled={!stripe || cargando} className="boton boton-negro min-h-14! flex-1 text-lg!">
          {cargando ? 'Procesando…' : `${pedido && fallo ? 'Reintentar' : pendiente ? 'Pagar' : 'Confirmar'} — ${formatearPrecio(totalAPagar)}`}
        </button>
      </div>

      <p className="text-center text-sm font-medium text-humo">Pago procesado por Stripe en modo de prueba. No se cobra dinero real.</p>
    </form>
  );
}
