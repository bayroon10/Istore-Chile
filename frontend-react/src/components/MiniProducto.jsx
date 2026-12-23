import { Link } from 'react-router-dom';
import { colorDeCategoria } from '../lib/categorias';
import { formatearPrecio } from '../lib/formato';
import ProductoImagen from './ProductoImagen';

/** Producto en una línea, para el chat, el buscador y las sugerencias. */
export default function MiniProducto({ producto, className = '', detalle, ...resto }) {
  return (
    <Link
      to={`/producto/${producto.slug}`}
      className={`flex items-center gap-3 overflow-hidden rounded-chapa bg-papel pr-3 text-asfalto shadow-[inset_0_0_0_1.5px_var(--color-cemento-2)] transition-shadow hover:shadow-[inset_0_0_0_2px_var(--color-asfalto)] ${className}`}
      {...resto}
    >
      <span className="relative flex h-[4.5rem] w-[3.6rem] shrink-0 items-center justify-center overflow-hidden" style={{ backgroundColor: colorDeCategoria(producto.category?.slug) }}>
        <ProductoImagen src={producto.primary_image_url} nombre={producto.name} categoria={producto.category?.name} tamano="58px" className="max-h-full max-w-full object-contain" />
      </span>
      <span className="min-w-0 flex-1 py-2">
        <span className="block text-[0.9375rem] font-bold leading-snug">{producto.name}</span>
        <span className="angosta block text-base">{formatearPrecio(producto.price)}</span>
        {detalle && <span className="mt-0.5 block text-sm font-medium leading-snug text-humo">{detalle}</span>}
      </span>
    </Link>
  );
}
