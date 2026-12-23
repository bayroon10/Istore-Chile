import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Campo from '../components/Campo';
import Footer from '../components/Footer';
import Paradero from '../components/Paradero';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import useTituloPagina from '../hooks/useTituloPagina';
import api from '../lib/api';
import { avisar } from '../lib/aviso';
import { CONTRASENA_NUEVA } from '../lib/contrasena';

const TITULO = 'letrero text-6xl outline-none sm:text-7xl';
const BOTON = 'boton boton-negro min-h-13! w-full text-lg!';

/** Al cambiar de paso, el teclado y el lector de pantalla siguen desde el título nuevo. */
const enfocar = (titulo) => titulo?.focus({ preventScroll: true });

function PedirEnlace({ inicial }) {
  const [correo, setCorreo] = useState(inicial);
  const [paso, setPaso] = useState('escribir');

  const enviar = async (evento) => {
    evento.preventDefault();
    setPaso('enviar');
    try {
      await api.post('/cliente/recuperar', { email: correo });
      setPaso('listo');
    } catch (err) {
      avisar({ title: 'No pudimos mandarlo', text: err.message, icon: 'error' });
      setPaso('escribir');
    }
  };

  if (paso === 'listo') {
    return (
      <>
        <p className="tablero w-full! text-center text-lg text-balance">Próxima parada: tu correo</p>
        <h1 ref={enfocar} tabIndex={-1} className={`mt-7 ${TITULO}`}>Va en camino</h1>
        <p className="mt-3 text-lg font-medium leading-snug">Si <strong className="break-words">{correo}</strong> tiene cuenta, el enlace llega en unos minutos y dura una hora. Si no lo ves, revisa el spam.</p>
        <button onClick={() => setPaso('escribir')} className="boton boton-linea mt-6">No me llegó</button>
      </>
    );
  }

  return (
    <>
      <h1 className={TITULO}>¿Se te olvidó?</h1>
      <p className="mt-2 text-lg font-medium">Escribe el correo de tu cuenta y te mandamos un enlace para elegir otra contraseña.</p>
      <form onSubmit={enviar} className="mt-6 space-y-4">
        <Campo id="recuperar-correo" texto="Correo" type="email" autoComplete="email" placeholder="tu@correo.cl" required value={correo} onChange={(evento) => setCorreo(evento.target.value)} />
        <button disabled={paso === 'enviar'} className={BOTON}>{paso === 'enviar' ? 'Mandando…' : 'Mandar el enlace'}</button>
      </form>
      <Link to="/mi-cuenta" className="enlace mt-3">Volver a ingresar</Link>
    </>
  );
}

function ElegirContrasena({ codigo, correo }) {
  const { login } = useAuth();
  const { refreshCart } = useCart();
  const navegar = useNavigate();
  const [contrasena, setContrasena] = useState('');
  const [guardando, setGuardando] = useState(false);

  const guardar = async (evento) => {
    evento.preventDefault();
    setGuardando(true);
    try {
      await api.post('/cliente/restablecer', { email: correo, token: codigo, password: contrasena });
    } catch (err) {
      avisar({ title: 'No pudimos cambiarla', text: err.message, icon: 'error' });
      // 409: el enlace venció o ya se usó, así que toca pedir otro.
      if (err.status === 409) navegar('/recuperar', { replace: true, state: { correo } });
      else setGuardando(false);
      return;
    }

    // La contraseña ya cambió. Si no se pudo entrar al tiro, la página de la cuenta la pide.
    const entro = await login(correo, contrasena).then(() => true, () => false);
    if (entro) refreshCart();
    navegar('/mi-cuenta', { replace: true });
    avisar({ title: 'Contraseña cambiada', text: entro ? 'Ya estás en tu cuenta.' : 'Ahora entra con la nueva.', icon: 'success' });
  };

  return (
    <>
      <h1 className={TITULO}>Elige otra</h1>
      <p className="mt-2 text-lg font-medium leading-snug">Será la contraseña de <strong className="break-words">{correo}</strong>.</p>
      <form onSubmit={guardar} className="mt-6 space-y-4">
        {/* No se ve: le dice al administrador de contraseñas de qué cuenta es. */}
        <input type="email" autoComplete="username" value={correo} readOnly hidden />
        <Campo id="recuperar-contrasena" texto="Contraseña nueva" required {...CONTRASENA_NUEVA} value={contrasena} onChange={(evento) => setContrasena(evento.target.value)} />
        <button disabled={guardando} className={BOTON}>{guardando ? 'Guardando…' : 'Guardar y entrar'}</button>
      </form>
    </>
  );
}

/** Recuperar la cuenta. El enlace del correo trae el código y la dirección después del #, donde solo los lee esta página. */
export default function Recuperar() {
  useTituloPagina('Recuperar contraseña');
  const { hash, state } = useLocation();
  const datos = new URLSearchParams(hash.slice(1));
  const codigo = datos.get('codigo');
  const correo = datos.get('correo');

  return (
    <>
      <Paradero>
        {codigo && correo ? <ElegirContrasena codigo={codigo} correo={correo} /> : <PedirEnlace inicial={state?.correo ?? ''} />}
      </Paradero>
      <Footer />
    </>
  );
}
