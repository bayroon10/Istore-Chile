import { Link } from 'react-router-dom';
import fichas from '../../data/fichas.json' with { type: 'json' };
import { productosDeCopia } from '../../lib/catalogo';
import { colorDeCategoria } from '../../lib/categorias';
import { formatearPrecio } from '../../lib/formato';
import BotonAgregar from '../BotonAgregar';
import ProductoImagen from '../ProductoImagen';

function Precio({ producto }) {
  return (
    <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
      <span className="angosta text-lg leading-tight">{formatearPrecio(producto.price)}</span>
      {producto.compare_price > producto.price && <s className="text-sm font-medium text-humo">{formatearPrecio(producto.compare_price)}</s>}
    </span>
  );
}

function Foto({ producto, tamano, className }) {
  return (
    <span className={`relative flex items-center justify-center overflow-hidden ${className}`} style={{ backgroundColor: colorDeCategoria(producto.category?.slug) }}>
      <ProductoImagen src={producto.primary_image_url} nombre={producto.name} categoria={producto.category?.name} mural={producto.slug} tamano={tamano} className="max-h-full max-w-full object-contain" />
    </span>
  );
}

const avisoDeStock = (stock) => (stock > 0 ? (stock < 10 ? `Quedan ${stock}` : 'Disponible') : 'Agotado');

/** Los productos de una respuesta. Uno solo se muestra con su resumen; varios, como afiches uno al lado del otro. */
export default function ProductosEnCharla({ slugs, stock = {}, alAbrir }) {
  const productos = productosDeCopia(slugs).map((p) => ({ ...p, stock: stock[p.slug] ?? p.stock }));

  if (productos.length === 1) {
    const [p] = productos;
    return (
      <article className="relative flex overflow-hidden rounded-[10px] bg-papel">
        <Link to={`/producto/${p.slug}`} onClick={alAbrir} className="group flex min-w-0 flex-1">
          <Foto producto={p} tamano="150px" className="w-34 shrink-0" />
          <span className="min-w-0 flex-1 px-3.5 pb-16 pt-3">
            <span className="block font-extrabold leading-tight decoration-micro decoration-[3px] underline-offset-4 group-hover:underline">{p.name}</span>
            <Precio producto={p} />
            <span className="mt-1 block text-sm font-medium leading-snug text-humo">{fichas[p.slug]?.frase}</span>
          </span>
        </Link>
        <BotonAgregar producto={p} texto="Agregar" className="absolute! bottom-3 left-[calc(8.5rem+0.875rem)] right-3.5 min-h-10! px-3! py-1.5!" />
      </article>
    );
  }

  return (
    <ul className="sin-barra -mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 sm:-mx-5 sm:scroll-px-5 sm:px-5">
      {productos.map((p) => (
        <li key={p.slug} className="flex w-[9.75rem] shrink-0 snap-start flex-col overflow-hidden rounded-[10px] bg-papel @2xl:w-[14.75rem]">
          <Link to={`/producto/${p.slug}`} onClick={alAbrir} className="group flex flex-1 flex-col">
            <Foto producto={p} tamano="236px" className="aspect-[4/4.4]" />
            <span className="flex flex-1 flex-col px-2.5 pt-2.5">
              <span className="text-[0.9375rem] font-bold leading-tight decoration-micro decoration-[3px] underline-offset-2 group-hover:underline">{p.name}</span>
              <span className="mt-auto block pt-1"><Precio producto={p} /></span>
              <span className={`block text-sm font-medium ${p.stock > 0 ? 'text-humo' : 'text-rojo'}`}>{avisoDeStock(p.stock)}</span>
            </span>
          </Link>
          <div className="p-2.5 pt-2"><BotonAgregar producto={p} texto="Agregar" className="min-h-10! w-full px-2! py-1.5!" /></div>
        </li>
      ))}
    </ul>
  );
}
