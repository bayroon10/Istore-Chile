import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Campo from '../components/Campo';
import { useAuth } from '../contexts/AuthContext';
import useTituloPagina from '../hooks/useTituloPagina';
import { avisar } from '../lib/aviso';

export default function Login() {
  useTituloPagina('Administración');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();
  const { adminLogin } = useAuth();

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const data = await adminLogin(email, password);
      avisar({ title: `Hola, ${data.usuario}`, icon: 'success', timer: 1500, showConfirmButton: false });
      navigate(data.role === 'admin' ? '/admin' : '/mi-cuenta');
    } catch (err) {
      avisar({ title: 'No pudiste entrar', text: err.message || 'Revisa el correo y la contraseña.', icon: 'error' });
    }
  };

  return (
    <section className="asfalto flex min-h-[calc(100svh-var(--barra))] items-center justify-center px-3 py-12">
      <div className="afiche w-full max-w-md">
        <div className="px-6 py-9 sm:px-9">
          <h1 className="letrero text-6xl">Terminal</h1>
          <p className="mt-2 text-lg font-medium">Entrada solo para quien administra la tienda.</p>
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <Campo id="admin-email" texto="Correo" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Campo id="admin-password" texto="Contraseña" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            <button className="boton boton-negro min-h-13! w-full text-lg!">Iniciar sesión</button>
          </form>
        </div>
      </div>
    </section>
  );
}
