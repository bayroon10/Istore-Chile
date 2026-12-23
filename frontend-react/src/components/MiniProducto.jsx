import { Link } from 'react-router-dom';
import { formatearPrecio } from '../lib/formato';
import ProductoImagen from './ProductoImagen';

/** Producto en una línea, para el chat, el buscador y las sugerencias. */
export default function MiniProducto({ producto, className = '', ...resto }) {
  return (
    <Link
      to={`/producto/${producto.slug}`}
      className={`flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2 pr-4 transition-colors hover:border-urban-blue hover:bg-urban-blue/10 ${className}`}
      {...resto}
    >
      <span className="relative flex h-14 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl">
        <ProductoImagen src={producto.primary_image_url} nombre={producto.name} categoria={producto.category?.name} className="max-h-full max-w-full object-contain" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold text-white">{producto.name}</span>
        <span className="block text-sm text-gray-400">{formatearPrecio(producto.price)}</span>
      </span>
    </Link>
  );
}
