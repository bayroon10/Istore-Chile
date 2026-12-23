import { Link, useLocation } from 'react-router-dom';
import { MAXIMO_COMPARAR, useComparados } from '../hooks/useLista';

const PAGINAS_CON_PRODUCTOS = /^\/(tienda|favoritos|producto\/.+)?$/;

/** Aparece al elegir productos para comparar y lleva a la página del comparador. */
export default function BarraComparar() {
  const { slugs, vaciar } = useComparados();
  const { pathname } = useLocation();
  if (slugs.length === 0 || !PAGINAS_CON_PRODUCTOS.test(pathname)) return null;

  return (
    <div role="region" aria-label="Productos para comparar" className="fixed bottom-4 left-4 right-20 z-[80] flex items-center gap-3 rounded-2xl border border-white/15 bg-[#0d0f14]/95 p-3 pl-4 shadow-2xl backdrop-blur sm:left-1/2 sm:right-auto sm:-translate-x-1/2">
      <p className="flex-1 text-sm font-bold sm:pr-6">{slugs.length} de {MAXIMO_COMPARAR}</p>
      <button onClick={vaciar} className="cursor-pointer px-2 py-2 text-sm font-bold text-gray-400 hover:text-white">Vaciar</button>
      {slugs.length > 1
        ? <Link to={`/comparar?p=${slugs.join(',')}`} className="rounded-xl bg-urban-blue px-4 py-2 text-sm font-black hover:bg-blue-500">Comparar</Link>
        : <span className="px-2 text-sm text-gray-400">Elige otro</span>}
    </div>
  );
}
