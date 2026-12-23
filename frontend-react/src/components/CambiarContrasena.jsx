import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { avisar } from '../lib/aviso';
import { CONTRASENA_NUEVA } from '../lib/contrasena';
import Campo from './Campo';

const VACIO = { actual: '', password: '' };

/** Cambia la contraseña con la sesión iniciada. `campo` es la referencia al primer campo, para llevar el cursor hasta aquí. */
export default function CambiarContrasena({ correo, campo }) {
  const [formulario, setFormulario] = useState(VACIO);
  const [guardando, setGuardando] = useState(false);
  const alEscribir = (nombre) => (evento) => setFormulario({ ...formulario, [nombre]: evento.target.value });

  const guardar = async (evento) => {
    evento.preventDefault();
    setGuardando(true);
    try {
      await api.put('/cliente/contrasena', formulario);
      setFormulario(VACIO);
      avisar({ title: 'Contraseña cambiada', text: 'Cerramos la sesión en tus otros equipos.', icon: 'success' });
    } catch (err) {
      avisar({ title: 'No pudimos cambiarla', text: err.message, icon: 'error' });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <section aria-labelledby="titulo-contrasena" className="mx-auto grid max-w-4xl scroll-mt-6 gap-x-12 gap-y-6 px-3 pb-16 sm:px-6 md:grid-cols-2 lg:pb-24">
      <div>
        <h2 id="titulo-contrasena" className="letrero text-5xl sm:text-6xl">Tu contraseña</h2>
        <p className="mt-3 text-xl font-medium leading-snug">Al cambiarla se cierra la sesión en tus otros equipos.</p>
      </div>
      <form onSubmit={guardar} className="space-y-4">
        {/* No se ve: le dice al administrador de contraseñas de qué cuenta es. */}
        <input type="email" autoComplete="username" value={correo} readOnly hidden />
        <Campo ref={campo} id="contrasena-actual" texto="Contraseña actual" type="password" autoComplete="current-password" required value={formulario.actual} onChange={alEscribir('actual')} />
        <Campo id="contrasena-nueva" texto="Contraseña nueva" required {...CONTRASENA_NUEVA} value={formulario.password} onChange={alEscribir('password')} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <button disabled={guardando} className="boton boton-negro">Guardar contraseña</button>
          <Link to="/recuperar" state={{ correo }} className="enlace">No recuerdo la actual</Link>
        </div>
      </form>
    </section>
  );
}
