import { useCallback, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Heart, LayoutGrid, Search, ShieldCheck, ShoppingBag, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { useFavoritos } from '../hooks/useLista';
import useScrollShrink from '../hooks/useScrollShrink';
import Buscador from './Buscador';

const ICONO = { 'aria-hidden': true, className: 'h-4.5 w-4.5' };
const BOTON = 'relative flex h-10 cursor-pointer items-center gap-2 rounded-full px-2.5 text-sm font-bold transition-colors sm:px-3.5';

function Contador({ valor }) {
  if (valor === 0) return null;
  return (
    <span key={valor} style={{ animation: 'flip-number 300ms ease-in-out' }} className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-urban-blue px-1 text-[10px] font-black text-white">
      {valor}
    </span>
  );
}

function Enlace({ to, texto, icono, contador = 0 }) {
  return (
    <NavLink
      to={to}
      end
      aria-label={contador > 0 ? `${texto} (${contador})` : texto}
      className={({ isActive }) => `${BOTON} ${isActive ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white'}`}
    >
      {icono}
      <span className="hidden sm:inline">{texto}</span>
      <Contador valor={contador} />
    </NavLink>
  );
}

export default function Navbar() {
  const { user } = useAuth();
  const { totalItems, toggleCarrito } = useCart();
  const favoritos = useFavoritos();
  const scrolled = useScrollShrink();
  const [buscando, setBuscando] = useState(false);
  const abrir = useCallback(() => setBuscando(true), []);
  const cerrar = useCallback(() => setBuscando(false), []);

  return (
    <header className="fixed inset-x-0 top-3 z-50 mx-auto w-full max-w-4xl px-3 sm:top-5 sm:px-4">
      <nav
        aria-label="Principal"
        className={`flex items-center gap-1 rounded-full border border-white/10 bg-[#0a0c12]/80 pl-5 pr-2 shadow-2xl backdrop-blur-xl transition-all duration-300 ${scrolled ? 'py-1.5' : 'py-2.5'}`}
      >
        <Link to="/" className="mr-auto text-lg font-black tracking-tighter sm:text-xl">
          iStore<span className="text-urban-blue">.</span>
        </Link>

        <Enlace to="/" texto="Catálogo" icono={<LayoutGrid {...ICONO} />} />
        <Enlace to="/favoritos" texto="Favoritos" icono={<Heart {...ICONO} />} contador={favoritos.slugs.length} />
        <Enlace to="/mi-cuenta" texto="Cuenta" icono={<User {...ICONO} />} />
        {user?.role === 'admin' && <Enlace to="/admin" texto="Admin" icono={<ShieldCheck {...ICONO} />} />}

        <button onClick={abrir} aria-label="Buscar en la tienda" className={`${BOTON} text-gray-400 hover:text-white`}>
          <Search aria-hidden="true" className="h-4.5 w-4.5" />
          <kbd className="hidden rounded-md border border-white/15 px-1.5 py-0.5 font-sans text-[10px] text-gray-400 lg:inline">Ctrl K</kbd>
        </button>
        <button onClick={toggleCarrito} aria-label="Abrir bolsa de compras" className={`${BOTON} bg-white text-black hover:bg-blue-500 hover:text-white`}>
          <ShoppingBag aria-hidden="true" className="h-4.5 w-4.5" />
          <Contador valor={totalItems} />
        </button>
      </nav>
      <Buscador abierto={buscando} alAbrir={abrir} alCerrar={cerrar} />
    </header>
  );
}
