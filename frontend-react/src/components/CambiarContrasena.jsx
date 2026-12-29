import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { avisar } from '../lib/aviso';
import { CONTRASENA_NUEVA } from '../lib/contrasena';
import Campo from './Campo';
import ParteDeCuenta from './ParteDeCuenta';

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
    <ParteDeCuenta id="titulo-contrasena" titulo="Tu contraseña" texto="Al cambiarla se cierra la sesión en tus otros equipos.">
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
    </ParteDeCuenta>
  );
}
