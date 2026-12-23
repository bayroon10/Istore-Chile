import { Link, useLocation } from 'react-router-dom';
import { MAXIMO_COMPARAR, useComparados } from '../hooks/useLista';

const PAGINAS_CON_PRODUCTOS = /^\/(tienda|favoritos|producto\/.+)?$/;

/** Aparece al elegir productos para comparar y lleva a la página del comparador. */
export default function BarraComparar() {
  const { slugs, vaciar } = useComparados();
  const { pathname } = useLocation();
  if (slugs.length === 0 || !PAGINAS_CON_PRODUCTOS.test(pathname)) return null;

  return (
    <div role="region" aria-label="Productos para comparar" className="sobre-oscuro fixed bottom-[calc(1rem+var(--bajo,0px))] left-4 right-24 z-[80] flex items-center gap-2 rounded-[10px] bg-asfalto p-2 pl-4 text-cal shadow-xl sm:left-1/2 sm:right-auto sm:-translate-x-1/2">
      <p className="flex-1 font-bold sm:pr-4">{slugs.length} de {MAXIMO_COMPARAR}</p>
      <button onClick={vaciar} className="min-h-11 cursor-pointer px-3 text-[0.9375rem] font-semibold underline-offset-4 hover:underline">Vaciar</button>
      {slugs.length > 1
        ? <Link to={`/comparar?p=${slugs.join(',')}`} className="boton boton-micro">Comparar</Link>
        : <span className="px-3 text-[0.9375rem] font-medium">Elige otro</span>}
    </div>
  );
}
