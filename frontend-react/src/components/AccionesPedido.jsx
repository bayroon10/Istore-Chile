import { useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import api from '../lib/api';
import { avisar } from '../lib/aviso';
import VentanaPago from './VentanaPago';

const REPETIBLES = ['cancelled', 'delivered'];

function plazo(fecha) {
  const limite = new Date(fecha);
  if (limite < new Date()) return 'Se acabó el plazo para pagarlo, pero todavía no se anula. Puedes intentarlo.';
  return `Te guardamos estos productos hasta las ${limite.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}.`;
}

/** El servidor dice a qué correo puede mandar el detalle. Si aprietan de nuevo antes de una hora, no lo repite. */
function EnviarDetalle({ pedido }) {
  const [estado, setEstado] = useState(null);

  const enviar = async () => {
    if (estado === 'enviando') return;
    setEstado('enviando');
    try {
      await api.post(`/orders/${pedido.id}/receipt`, {});
      setEstado('enviado');
    } catch (error) {
      setEstado(null);
      avisar({ title: 'No salió el correo', text: error.message, icon: 'error' });
    }
  };

  return (
    <>
      <button onClick={enviar} className="boton boton-linea">
        {estado === 'enviando' ? 'Enviando…' : 'Enviar a mi correo'}<span className="sr-only"> el pedido {pedido.order_number}</span>
      </button>
      <p role="status" className="basis-full break-words font-medium leading-snug">
        {estado === 'enviado' && `Te lo mandamos a ${pedido.receipt_email}. Si no lo ves, revisa el correo no deseado.`}
      </p>
    </>
  );
}

/**
 * Lo que se puede hacer con un pedido propio: pagarlo o cancelarlo si está pendiente, llevarse el detalle si está pagado
 * y pedir lo mismo si ya terminó.
 */
export default function AccionesPedido({ pedido, alCambiar }) {
  const { user } = useAuth();
  const { addItem, abrirCarrito } = useCart();
  const [ocupado, setOcupado] = useState(false);
  const [porPagar, setPorPagar] = useState(null);
  const botonPagar = useRef(null);

  /** Le pide un cambio al servidor y muestra cómo quedó el pedido, también si lo rechazó. */
  const pedir = async (accion, titulo) => {
    setOcupado(true);
    try {
      const respuesta = await api.post(`/orders/${pedido.id}/${accion}`, {});
      alCambiar(respuesta.data);
      return respuesta;
    } catch (error) {
      avisar({ title: titulo, text: error.message, icon: 'error' });
      await api.get(`/orders/${pedido.id}`).then(({ data }) => alCambiar(data)).catch(() => {});
      return null;
    } finally {
      setOcupado(false);
    }
  };

  const pagar = async () => {
    const respuesta = await pedir('payment', 'No se pudo abrir el pago');
    if (!respuesta) return;
    const { client_secret: clientSecret, data } = respuesta;
    if (clientSecret) setPorPagar({ id: data.id, numero: data.order_number, total: Number(data.total), clientSecret, nombre: data.shipping.name, email: user.email });
    else if (data.status === 'pending') avisar({ title: 'Pago en camino', text: 'Stripe todavía lo está confirmando. Vuelve a mirar en un minuto.', icon: 'info' });
    else avisar({ title: 'Ya está pagado', text: 'Stripe confirmó el pago de este pedido.', icon: 'success' });
  };

  const cancelar = async () => {
    const { isConfirmed } = await avisar({
      title: '¿Cancelar este pedido?',
      text: 'No se ha cobrado nada. Los productos vuelven a la tienda.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, cancelar',
      cancelButtonText: 'Volver',
    });
    if (isConfirmed && await pedir('cancel', 'No se pudo cancelar')) {
      avisar({ title: 'Pedido cancelado', text: 'Los productos volvieron a la tienda.', icon: 'success', timer: 2000, showConfirmButton: false });
    }
  };

  const repetir = async () => {
    setOcupado(true);
    const faltan = [];
    for (const { product_id: id, product_name: nombre, quantity } of pedido.items) {
      const { success } = id ? await addItem({ id }, quantity) : { success: false };
      if (!success) faltan.push(nombre);
    }
    setOcupado(false);
    if (faltan.length < pedido.items.length) abrirCarrito();
    if (faltan.length) avisar({ title: 'No está todo', text: `No se pudo agregar: ${faltan.join(', ')}. Puede que se haya agotado.`, icon: 'info' });
  };

  const repetible = REPETIBLES.includes(pedido.status);
  if (repetible || pedido.receipt_email) {
    return (
      <div className="mt-6 flex flex-wrap gap-2">
        {repetible && <button onClick={repetir} disabled={ocupado} className="boton boton-linea">Pedir otra vez</button>}
        {pedido.receipt_email && <EnviarDetalle pedido={pedido} />}
      </div>
    );
  }
  // Sin plazo no hay nada que pagar desde aquí.
  if (pedido.status !== 'pending' || !pedido.pay_until) return null;
  return (
    <div className="mt-6 border-t-2 border-dashed border-asfalto pt-5">
      <p className="font-medium leading-snug">{plazo(pedido.pay_until)}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button ref={botonPagar} onClick={pagar} disabled={ocupado} className="boton boton-negro">Pagar ahora</button>
        <button onClick={cancelar} disabled={ocupado} className="boton boton-linea">Cancelar pedido</button>
      </div>
      {porPagar && <VentanaPago pendiente={porPagar} volverA={botonPagar} alCerrar={() => setPorPagar(null)} />}
    </div>
  );
}
