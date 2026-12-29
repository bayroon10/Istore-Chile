import { useCallback, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Heart, LayoutGrid, Search, ShieldCheck, ShoppingBag, User } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../hooks/useCart';
import { useFavoritos } from '../hooks/useLista';
import Buscador from './Buscador';

const ICONO = { 'aria-hidden': true, className: 'size-5', strokeWidth: 2.25 };
const BOTON = 'relative flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-chapa px-2.5 text-[0.9375rem] font-bold transition-colors';

function Contador({ valor, className }) {
  if (valor === 0) return null;
  return (
    <span key={valor} aria-hidden="true" style={{ animation: 'flip-number 300ms ease-in-out' }} className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-extrabold ${className}`}>
      {valor}
    </span>
  );
}

function Enlace({ to, texto, icono, contador = 0, className = '' }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) => `${BOTON} hover:bg-asfalto/12 ${isActive ? 'lg:underline lg:decoration-[3px] lg:underline-offset-[6px]' : ''} ${className}`}
    >
      {icono}
      <span className="max-lg:sr-only">{texto}{contador > 0 && <span className="sr-only"> ({contador})</span>}</span>
      <Contador valor={contador} className="absolute -right-0.5 -top-0.5 bg-asfalto text-micro lg:static" />
    </NavLink>
  );
}

/** Menú de arriba. */
export default function Navbar() {
  const { user } = useAuth();
  const { totalItems, abrirCarrito } = useCart();
  const favoritos = useFavoritos();
  const [buscando, setBuscando] = useState(false);
  const abrir = useCallback(() => setBuscando(true), []);
  const cerrar = useCallback(() => setBuscando(false), []);

  return (
    <header className="fixed inset-x-0 top-0 z-50 h-(--barra) border-b-4 border-asfalto bg-micro text-asfalto [view-transition-name:barra]">
      <button onClick={() => document.querySelector('main').focus()} className="boton boton-negro sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-2 focus:z-10 focus:min-h-11 focus:px-4">Saltar al contenido</button>
      <nav aria-label="Principal" className="mx-auto flex h-full max-w-[110rem] items-center gap-0.5 px-3 sm:gap-1 sm:px-6">
        <Link to="/" className="letrero mr-auto whitespace-nowrap pt-1 text-[clamp(1.35rem,7.55vw,1.7rem)] normal-case! sm:text-[2.1rem] lg:mr-6">iStore Chile</Link>

        <Enlace to="/#catalogo" texto="Catálogo" icono={<LayoutGrid {...ICONO} />} className="hidden sm:flex" />
        <Enlace to="/favoritos" texto="Favoritos" icono={<Heart {...ICONO} />} contador={favoritos.slugs.length} />
        <Enlace to="/mi-cuenta" texto="Cuenta" icono={<User {...ICONO} />} />
        {user?.role === 'admin' && <Enlace to="/admin" texto="Admin" icono={<ShieldCheck {...ICONO} />} />}

        <button onClick={abrir} className={`${BOTON} hover:bg-asfalto/12 lg:ml-auto lg:w-80 lg:min-w-0 lg:shrink lg:justify-start lg:bg-cal lg:px-3.5 lg:font-medium lg:text-humo lg:hover:bg-papel`}>
          <Search {...ICONO} className="size-5 shrink-0" />
          <span className="truncate max-lg:sr-only">Buscar en la tienda o preguntar</span>
          <kbd aria-hidden="true" className="ml-auto hidden shrink-0 whitespace-nowrap rounded border border-humo/40 px-1.5 py-0.5 font-sans text-xs lg:inline">Ctrl K</kbd>
        </button>
        <button onClick={abrirCarrito} className={`${BOTON} ml-1 bg-asfalto text-cal hover:bg-azul lg:px-4`}>
          <ShoppingBag {...ICONO} />
          <span className="max-lg:sr-only"><span className="sr-only">Abrir </span>Bolsa{totalItems > 0 && <span className="sr-only"> ({totalItems})</span>}</span>
          <Contador valor={totalItems} className="bg-micro text-asfalto" />
        </button>
      </nav>
      <Buscador abierto={buscando} alAbrir={abrir} alCerrar={cerrar} />
    </header>
  );
}
