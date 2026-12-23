import { Link, useNavigate } from 'react-router-dom';
import fichas from '../data/fichas.json' with { type: 'json' };
import { colorDeCategoria } from '../lib/categorias';
import { formatearPrecio } from '../lib/formato';
import { crecerFoto } from '../lib/transicion';
import BotonAgregar from './BotonAgregar';
import BotonesLista from './BotonesLista';
import ProductoImagen from './ProductoImagen';
import Promedio from './Promedio';

/**
 * Una casa de la cuadra: el muro con el producto, la solera con el precio y la calle con sus datos.
 * Van una al lado de la otra sin espacio, y como todas las fotos comparten la línea de la vereda, forman una calle.
 * Con `simple` muestra solo la foto, el precio y el nombre.
 */
export default function TarjetaProducto({ producto: p, orden, simple = false }) {
  const navegar = useNavigate();
  const destino = `/producto/${p.slug}`;
  const descuento = p.compare_price > p.price ? Math.round((1 - p.price / p.compare_price) * 100) : 0;
  const claves = (!simple && fichas[p.slug]?.claves) || [];

  return (
    <article data-stagger style={{ '--orden': orden, '--color-casa': colorDeCategoria(p.category?.slug) }} className="casa sobre-oscuro">
      <div className={`casa-foto ${p.stock === 0 ? 'grayscale' : ''}`}>
        <div className="casa-escena flex items-center justify-center">
          <ProductoImagen
            src={p.primary_image_url}
            nombre={p.name}
            categoria={p.category?.name}
            mural={p.slug}
            tamano="(min-width: 1280px) 25vw, (min-width: 1024px) 34vw, 50vw"
            className="max-h-[70%] max-w-[80%] object-contain"
          />
        </div>
        {descuento > 0 && (
          <span className="cartulina absolute bottom-2 left-2 -rotate-6 px-2.5 py-1 text-2xl sm:bottom-3 sm:left-3 sm:px-3.5 sm:py-1.5 sm:text-4xl">-{descuento}%</span>
        )}
      </div>

      <div className="solera flex flex-col gap-2 px-3 py-3 sm:px-4 xl:flex-row xl:items-center xl:justify-between">
        <p className="flex flex-wrap items-baseline gap-x-2 leading-none">
          <span className="angosta text-[1.375rem] sm:text-2xl">{formatearPrecio(p.price)}</span>
          {descuento > 0 && <s className="text-sm font-medium">{formatearPrecio(p.compare_price)}</s>}
        </p>
        {!simple && <BotonAgregar producto={p} className="relative z-[1] w-full px-3! text-sm! xl:w-auto" />}
      </div>

      <div className="flex flex-1 flex-wrap content-start items-start gap-x-3 gap-y-2 px-3 pb-6 pt-3.5 sm:px-4">
        <h3 className="basis-full text-[0.9375rem] font-bold leading-snug sm:basis-0 sm:grow sm:text-lg">
          {/* after:inset-0 hace que toda la casa lleve al producto */}
          <Link to={destino} onClick={(evento) => crecerFoto(evento, navegar, destino)} className="outline-none after:absolute after:inset-0 focus-visible:after:outline-4 focus-visible:after:-outline-offset-4 focus-visible:after:outline-micro">
            {p.name}
          </Link>
        </h3>
        {!simple && <BotonesLista producto={p} className="relative z-[1] order-last -ml-1 sm:order-none sm:-mr-2 sm:-mt-1.5 sm:ml-0" />}
        {!simple && p.reviews_count > 0 && <p className="basis-full text-[0.8125rem] font-semibold leading-snug text-cal sm:text-sm"><Promedio producto={p} huellas="text-base text-micro" /></p>}
        {claves.length > 0 && (
          <ul className="flex basis-full flex-wrap gap-x-3 gap-y-0.5 text-[0.8125rem] leading-snug text-[#cfc9bb] sm:text-sm">
            {claves.map(([valor, texto]) => <li key={valor + texto}><b className="font-bold text-cal">{valor}</b> {texto}</li>)}
          </ul>
        )}
      </div>
    </article>
  );
}
