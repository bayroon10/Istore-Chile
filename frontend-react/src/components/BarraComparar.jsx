import { Link, useLocation } from 'react-router-dom';
import { MAXIMO_COMPARAR, useComparados } from '../hooks/useLista';

const PAGINAS_CON_PRODUCTOS = /^\/(tienda|favoritos|producto\/.+)?\/?$/;

/** Aparece al elegir productos para comparar y lleva a la página del comparador. */
export default function BarraComparar() {
  const { slugs, vaciar } = useComparados();
  const { pathname } = useLocation();
  if (slugs.length === 0 || !PAGINAS_CON_PRODUCTOS.test(pathname)) return null;

  return (
    <div role="region" aria-label="Productos para comparar" className="sobre-oscuro fixed bottom-[calc(1rem+var(--bajo,0px))] left-4 right-24 z-[80] flex items-center gap-2 whitespace-nowrap rounded-[10px] bg-asfalto p-2 pl-4 text-[0.9375rem] text-cal shadow-xl max-[23rem]:gap-0 max-[23rem]:pl-3 max-[23rem]:text-sm sm:left-1/2 sm:right-auto sm:-translate-x-1/2">
      <p className="flex-1 font-bold sm:pr-4 sm:text-base">{slugs.length} de {MAXIMO_COMPARAR}</p>
      <button onClick={vaciar} className="min-h-11 cursor-pointer px-3 font-semibold underline-offset-4 hover:underline max-[23rem]:px-2">Vaciar</button>
      {slugs.length > 1
        ? <Link to={`/comparar?p=${slugs.join(',')}`} className="boton boton-micro text-[length:inherit]! max-[23rem]:px-2.5!">Comparar</Link>
        : <span className="px-3 font-medium max-[23rem]:px-1">Elige otro</span>}
    </div>
  );
}
