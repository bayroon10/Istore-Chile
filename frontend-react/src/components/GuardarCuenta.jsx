import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { avisar } from '../lib/aviso';
import { CONTRASENA_NUEVA } from '../lib/contrasena';
import Campo from './Campo';
import ParteDeCuenta from './ParteDeCuenta';

/** Quien compró sin registrarse le pone sus datos a la cuenta. `campo` es la referencia al primer campo, para llevar el cursor hasta aquí. */
export default function GuardarCuenta({ campo }) {
  const { keepAccount } = useAuth();
  const [formulario, setFormulario] = useState({ name: '', email: '', password: '' });
  const [guardando, setGuardando] = useState(false);
  const alEscribir = (nombre) => (evento) => setFormulario({ ...formulario, [nombre]: evento.target.value });

  const guardar = async (evento) => {
    evento.preventDefault();
    setGuardando(true);
    try {
      await keepAccount(formulario);
      avisar({ title: 'Cuenta guardada', text: 'Desde ahora entras con tu correo y tu contraseña.', icon: 'success' });
    } catch (err) {
      avisar({ title: 'No pudimos guardarla', text: err.message, icon: 'error' });
      setGuardando(false);
    }
  };

  return (
    <ParteDeCuenta id="titulo-guardar" titulo="Guarda tu cuenta" texto="Con un correo y una contraseña vuelves a ver tus pedidos cuando quieras, desde cualquier equipo.">
      <form onSubmit={guardar} className="space-y-4">
        <Campo ref={campo} id="guardar-name" texto="Nombre" type="text" autoComplete="name" required value={formulario.name} onChange={alEscribir('name')} />
        <Campo id="guardar-email" texto="Correo" type="email" autoComplete="email" required value={formulario.email} onChange={alEscribir('email')} />
        <Campo id="guardar-password" texto="Contraseña" required {...CONTRASENA_NUEVA} value={formulario.password} onChange={alEscribir('password')} />
        <button disabled={guardando} className="boton boton-negro">Guardar con estos datos</button>
      </form>
    </ParteDeCuenta>
  );
}
