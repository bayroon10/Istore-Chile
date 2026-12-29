import { useCallback, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import AccionesPedido from '../components/AccionesPedido';
import CambiarContrasena from '../components/CambiarContrasena';
import Campo from '../components/Campo';
import Cargando from '../components/Cargando';
import Encabezado from '../components/Encabezado';
import Footer from '../components/Footer';
import GuardarCuenta from '../components/GuardarCuenta';
import Paradero from '../components/Paradero';
import Pedido from '../components/Pedido';
import { useAuth } from '../hooks/useAuth';
import useAvance from '../hooks/useAvance';
import useCarga from '../hooks/useCarga';
import { useCart } from '../hooks/useCart';
import useSalir from '../hooks/useSalir';
import useTituloPagina from '../hooks/useTituloPagina';
import api from '../lib/api';
import { avisar } from '../lib/aviso';
import { CONTRASENA_NUEVA } from '../lib/contrasena';
import { adondeVa } from '../lib/seguimiento';
import { traerTodo } from '../lib/terminal';

const cargar = () => traerTodo(api, '/orders');
const llevarA = (elemento) => elemento?.scrollIntoView();
const DEL_ENLACE = { pending: 'Stripe todavía no confirma este pago.', cancelled: 'Este pedido se canceló.' };

function Panel({ user }) {
  const [parametros] = useSearchParams();
  const { datos: historial, fallo, cambiar, reintentar } = useCarga(cargar);
  const salir = useSalir();
  // El que se acaba de pagar o el que se abre desde el correo.
  const buscado = parametros.get('order_id');
  const formulario = useRef(null);
  const visita = user.is_guest;

  // Una consulta nueva o un cambio a mano deja atrás las listas que vienen en camino.
  const cambios = useRef(0);
  const alCambiar = (nuevo) => {
    cambios.current += 1;
    cambiar((antes) => antes.map((otro) => (otro.id === nuevo.id ? nuevo : otro)));
  };
  const actualizar = useCallback(async () => {
    const antes = ++cambios.current;
    const nuevos = await cargar().catch(() => null);
    if (cambios.current !== antes) return;
    if (nuevos) cambiar(() => nuevos);
    return Boolean(nuevos);
  }, [cambiar]);
  useAvance(historial, actualizar);

  const irAlFormulario = () => {
    formulario.current.closest('section').scrollIntoView();
    formulario.current.focus({ preventScroll: true });
  };

  return (
    <>
      <Encabezado titulo={visita ? 'Tu compra' : `Hola, ${user.name?.split(' ')[0] ?? ''}`}>
        <p className="wrap-anywhere">{visita ? 'Compraste sin crear una cuenta: esto se ve solo en este navegador, hasta un día después de tu última visita.' : user.email}</p>
        <div className="mt-3 flex flex-wrap gap-2.5">
          <button onClick={irAlFormulario} className="boton boton-linea">{visita ? 'Guardar mi cuenta' : 'Cambiar contraseña'}</button>
          <button onClick={salir} className="boton boton-linea">Cerrar sesión</button>
        </div>
      </Encabezado>
      <section aria-labelledby="titulo-pedidos" className="mx-auto min-h-[50vh] max-w-4xl px-3 py-14 sm:px-6 lg:py-20">
        <h2 id="titulo-pedidos" className="letrero text-5xl sm:text-6xl">Mis pedidos</h2>
        {fallo && (
          <div role="alert" className="mt-6">
            <p className="text-xl font-medium leading-snug">No pudimos cargar tus pedidos. El servidor puede estar despertando.</p>
            <button onClick={reintentar} className="boton boton-negro mt-4">Reintentar</button>
          </div>
        )}
        {!historial && !fallo && (
          <p role="status" className="mt-8 flex items-center gap-3 text-lg font-bold">
            <span className="size-7 animate-spin rounded-full border-4 border-current border-t-transparent" /> Cargando pedidos…
          </p>
        )}
        {historial?.length === 0 && (
          <div className="mt-6 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            <img src="/calle/santi-atento-192.webp" alt="" width="192" height="192" className="size-32 rounded-chapa object-cover" />
            <div>
              <p className="text-xl font-medium leading-snug">Aún no realizas ningún pedido.</p>
              <Link to="/#catalogo" className="boton boton-negro mt-4">Ir al catálogo</Link>
            </div>
          </div>
        )}
        {historial?.length > 0 && (
          <ul className="mt-8 space-y-8">
            {historial.map((pedido, i) => (
              <li key={pedido.id} ref={i > 0 && String(pedido.id) === buscado ? llevarA : null} className={String(pedido.id) === buscado ? 'bg-micro p-2 sm:p-3' : ''}>
                {String(pedido.id) === buscado && <p className="px-3 pb-2 pt-1 text-lg font-bold">{DEL_ENLACE[pedido.status] ?? 'Este es el pedido que pagaste.'}</p>}
                <Pedido pedido={pedido} detalle={<p className="wrap-anywhere pt-4 font-medium leading-snug">{adondeVa(pedido)}</p>}>
                  <AccionesPedido pedido={pedido} alCambiar={alCambiar} />
                </Pedido>
              </li>
            ))}
          </ul>
        )}
      </section>
      {visita ? <GuardarCuenta campo={formulario} /> : <CambiarContrasena correo={user.email} campo={formulario} />}
      <Footer />
    </>
  );
}

function Ingreso({ porPagar }) {
  const { login, register } = useAuth();
  const { totalItems } = useCart();
  const [modo, setModo] = useState('login');
  const [enviando, setEnviando] = useState(false);
  const [formulario, setFormulario] = useState({ name: '', email: '', password: '' });
  const alEscribir = (campo) => (evento) => setFormulario({ ...formulario, [campo]: evento.target.value });

  const enviar = async (evento) => {
    evento.preventDefault();
    setEnviando(true);
    try {
      if (modo === 'login') await login(formulario.email, formulario.password);
      else await register(formulario.name, formulario.email, formulario.password);
      avisar({ title: '¡Hola!', text: 'Ya iniciaste sesión.', icon: 'success', timer: 1500, showConfirmButton: false });
    } catch (err) {
      avisar({ title: 'No pudimos entrar', text: err.message || 'Revisa tus datos e intenta de nuevo.', icon: 'error' });
      setEnviando(false);
    }
  };

  return (
    <>
      <Paradero>
        <h1 className="letrero text-6xl sm:text-7xl">Tu cuenta</h1>
        {porPagar && (
          <div className="mt-3 rounded-chapa bg-micro px-4 pb-1.5 pt-3 leading-snug">
            <p className="font-bold">Entra y seguimos con tu compra.</p>
            {totalItems > 0 && <Link to="/tienda?checkout=true" className="enlace">Prefiero pagar sin cuenta</Link>}
          </div>
        )}
        <p className="mt-2 text-lg font-medium">{modo === 'login' ? 'Entra para ver tus pedidos.' : 'Crea tu cuenta en un minuto. Es una tienda de prueba: puedes usar datos inventados.'}</p>

        <div className="mt-6 grid grid-cols-2 gap-1 rounded-[9px] bg-cemento p-1">
          {[['login', 'Ingresar'], ['registro', 'Registrar']].map(([valor, texto]) => (
            <button key={valor} type="button" aria-pressed={modo === valor} onClick={() => setModo(valor)} className={`min-h-11 cursor-pointer rounded-chapa font-bold transition-colors ${modo === valor ? 'bg-asfalto text-cal' : 'hover:bg-cemento-2'}`}>{texto}</button>
          ))}
        </div>

        <form onSubmit={enviar} className="mt-6 space-y-4">
          {modo === 'registro' && <Campo id="cuenta-name" texto="Nombre" autoComplete="name" type="text" placeholder="Tu nombre" required value={formulario.name} onChange={alEscribir('name')} />}
          <Campo id="cuenta-email" texto="Correo" autoComplete="email" type="email" placeholder="tu@correo.cl" required value={formulario.email} onChange={alEscribir('email')} />
          <Campo
            id="cuenta-password"
            texto="Contraseña"
            required
            value={formulario.password}
            onChange={alEscribir('password')}
            {...(modo === 'login' ? { type: 'password', autoComplete: 'current-password' } : CONTRASENA_NUEVA)}
          />
          <button type="submit" disabled={enviando} className="boton boton-negro min-h-13! w-full text-lg!">{modo === 'login' ? 'Entrar' : 'Crear cuenta'}</button>
        </form>
        {modo === 'login' && <Link to="/recuperar" state={{ correo: formulario.email }} className="enlace mt-3">¿Olvidaste tu contraseña?</Link>}
      </Paradero>
      <Footer />
    </>
  );
}

export default function MiCuenta() {
  useTituloPagina('Mi cuenta');
  const { user, loading } = useAuth();
  const [parametros] = useSearchParams();
  // Quien iba a pagar y prefirió entrar vuelve al pago apenas entra.
  const porPagar = parametros.get('volver') === 'pago';

  if (loading) return <div className="min-h-[70vh]"><Cargando>Buscando tu cuenta...</Cargando></div>;
  if (!user) return <Ingreso porPagar={porPagar} />;
  return porPagar ? <Navigate to="/tienda?checkout=true" replace /> : <Panel key={user.id ?? user.email} user={user} />;
}
