import { Link } from 'react-router-dom';
import fichas from '../../data/fichas.json' with { type: 'json' };
import { productosDeCopia } from '../../lib/catalogo';
import { colorDeCategoria } from '../../lib/categorias';
import { formatearPrecio } from '../../lib/formato';
import { filasComunes } from '../../lib/santi/productos';
import BotonAgregar from '../BotonAgregar';
import ProductoImagen from '../ProductoImagen';

/** Dos o tres productos frente a frente, con los datos que comparten. */
export default function TablaComparar({ slugs, stock = {}, alAbrir }) {
  const productos = productosDeCopia(slugs).map((p) => ({ ...p, stock: stock[p.slug] ?? p.stock }));
  const minimo = Math.min(...productos.map((p) => p.price));
  const columnas = { gridTemplateColumns: `repeat(${productos.length}, minmax(0, 1fr))` };
  const filas = [
    ['Precio', productos.map((p) => (
      <>
        <span className="angosta block text-lg leading-tight">{formatearPrecio(p.price)}</span>
        {p.price === minimo && <span className="text-sm font-bold text-verde">El más económico</span>}
      </>
    ))],
    ...filasComunes(productos),
    ['Ojo', productos.map((p) => fichas[p.slug]?.ojo ?? 'Sin información')],
  ];

  return (
    <div className="overflow-hidden rounded-[10px] bg-papel">
      <div role="table" aria-label="Comparación">
        <div role="row" className="grid" style={columnas}>
          {productos.map((p) => (
            <div key={p.slug} role="columnheader" className="bg-asfalto text-cal">
              <Link to={`/producto/${p.slug}`} onClick={alAbrir} className="group block">
                <span className="relative flex aspect-[4/3] items-center justify-center overflow-hidden" style={{ backgroundColor: colorDeCategoria(p.category?.slug) }}>
                  <ProductoImagen src={p.primary_image_url} nombre={p.name} categoria={p.category?.name} tamano="240px" className="max-h-full max-w-full object-contain" />
                </span>
                <span className="block p-2.5 text-[0.9375rem] font-bold leading-tight decoration-micro decoration-[3px] underline-offset-2 group-hover:underline">{p.name}</span>
              </Link>
            </div>
          ))}
        </div>
        {filas.map(([titulo, valores]) => (
          <div key={titulo} role="row" className="border-t border-cemento-2">
            <span role="rowheader" className="block px-2.5 pt-2 text-sm font-semibold text-humo">{titulo}</span>
            <div className="grid" style={columnas}>
              {valores.map((valor, i) => <div key={i} role="cell" className="px-2.5 pb-2 text-[0.9375rem] font-semibold leading-snug">{valor}</div>)}
            </div>
          </div>
        ))}
      </div>
      <div className="grid border-t border-cemento-2" style={columnas}>
        {productos.map((p) => <div key={p.slug} className="p-2.5"><BotonAgregar producto={p} texto="Agregar" className="min-h-10! w-full px-2! py-1.5!" /></div>)}
      </div>
    </div>
  );
}
