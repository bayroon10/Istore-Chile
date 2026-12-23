import { Link } from 'react-router-dom';
import { formatearPrecio } from '../lib/formato';
import BotonAgregar from './BotonAgregar';
import BotonesLista from './BotonesLista';
import ProductoImagen from './ProductoImagen';

/** Tarjeta del catálogo: toda la superficie lleva al producto, salvo el botón. */
export default function TarjetaProducto({ producto: p, orden }) {
  const descuento = p.compare_price > p.price ? Math.round((1 - p.price / p.compare_price) * 100) : 0;

  return (
    <div
      data-stagger
      style={{ '--orden': orden }}
      className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0d0f14]/80 transition-all duration-300 hover:-translate-y-1 hover:border-urban-blue/50 hover:shadow-neon-blue"
    >
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-gradient-to-b from-[#1b1f2a] to-transparent p-3 sm:p-5">
        <ProductoImagen
          src={p.primary_image_url}
          nombre={p.name}
          categoria={p.category?.name}
          tamano="(min-width: 1280px) 290px, (min-width: 1024px) 33vw, 50vw"
          className={`max-h-full max-w-full object-contain transition-transform duration-500 group-hover:scale-105 ${p.stock === 0 ? 'opacity-40 grayscale' : ''}`}
        />
        <BotonesLista producto={p} className="absolute right-3 top-3 z-[1] flex-col" />
        {descuento > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-emerald-400 px-2 py-0.5 text-xs font-black text-black">-{descuento}%</span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 p-3 sm:p-5">
        <span className="text-xs font-bold text-blue-400">{p.category?.name}</span>
        <h3 className="line-clamp-2 text-sm font-bold leading-snug sm:text-base">
          {/* after:inset-0 hace que toda la tarjeta lleve al producto */}
          <Link
            to={`/producto/${p.slug}`}
            className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-urban-blue"
          >
            {p.name}
          </Link>
        </h3>
        <div className="mb-3 mt-auto flex flex-wrap items-baseline gap-x-2 pt-2">
          <span className="text-lg font-black tracking-tight sm:text-xl">{formatearPrecio(p.price)}</span>
          {descuento > 0 && <s className="text-xs text-gray-400">{formatearPrecio(p.compare_price)}</s>}
        </div>
        <BotonAgregar producto={p} className="relative z-[1]" />
      </div>
    </div>
  );
}
