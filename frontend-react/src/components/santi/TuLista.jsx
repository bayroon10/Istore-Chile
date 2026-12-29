import { useState } from 'react';
import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import useAgregarVarios from '../../hooks/useAgregarVarios';
import { MAXIMO_COMPARAR } from '../../hooks/useLista';
import { productosDeCopia } from '../../lib/catalogo';
import { colorDeCategoria } from '../../lib/categorias';
import { formatearPrecio } from '../../lib/formato';
import { enviar } from '../../lib/santi/charla';
import ProductoImagen from '../ProductoImagen';

function Acciones({ elegidos }) {
  const { estado, error, agregar } = useAgregarVarios(elegidos);
  const total = elegidos.reduce((suma, p) => suma + p.price, 0);
  const comparables = elegidos.length > 1 && elegidos.length <= MAXIMO_COMPARAR;

  return (
    <div className="shrink-0 border-t-4 border-asfalto p-4">
      <p className="flex items-baseline justify-between">
        <span className="font-bold">{elegidos.length} {elegidos.length === 1 ? 'elegido' : 'elegidos'}</span>
        <span className="letrero text-3xl">{formatearPrecio(total)}</span>
      </p>
      <button onClick={agregar} disabled={estado === 'agregando'} className="boton boton-negro mt-3 w-full">
        {{ listo: 'Agregar a la bolsa', agregando: 'Agregando…', agregado: '✓ Está en tu bolsa' }[estado]}
      </button>
      <button onClick={() => enviar(`Compara ${elegidos.map((p) => p.name).join(' con ')}`)} disabled={!comparables} className="boton boton-linea mt-2 w-full">
        {comparables ? 'Comparar aquí' : `Elige 2 o ${MAXIMO_COMPARAR} para comparar`}
      </button>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-rojo">{error}</p>}
    </div>
  );
}

/** Los productos que han salido en la conversación, para elegir, comparar o llevar varios. */
export default function TuLista({ slugs, alAbrir }) {
  const [marcados, setMarcados] = useState([]);
  const productos = productosDeCopia(slugs);
  const elegidos = productos.filter((p) => marcados.includes(p.slug));
  const alternar = (slug) => setMarcados((antes) => (antes.includes(slug) ? antes.filter((otro) => otro !== slug) : [...antes, slug]));

  return (
    <section aria-label="Productos de esta conversación" className="flex h-full flex-col bg-papel">
      <h2 className="letrero shrink-0 px-4 pb-3 pt-4 text-4xl">En la mesa</h2>
      <ul className="min-h-0 flex-1 overflow-y-auto px-2">
        {productos.map((p) => {
          const marcado = marcados.includes(p.slug);
          return (
            <li key={p.slug} className="flex items-center gap-1 border-t border-cemento-2 py-1.5">
              <button onClick={() => alternar(p.slug)} role="checkbox" aria-checked={marcado} aria-label={`Elegir ${p.name}`} className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
                <span className={`flex size-6 items-center justify-center rounded-[4px] border-2 border-asfalto ${marcado ? 'bg-micro' : ''}`}>{marcado && <Check aria-hidden="true" className="size-4" strokeWidth={4} />}</span>
              </button>
              <Link to={`/producto/${p.slug}`} onClick={alAbrir} className="group flex min-w-0 flex-1 items-center gap-3 rounded-chapa">
                <span className="relative flex h-16 w-13 shrink-0 items-center justify-center overflow-hidden rounded-[4px]" style={{ backgroundColor: colorDeCategoria(p.category?.slug) }}>
                  <ProductoImagen src={p.primary_image_url} nombre={p.name} categoria={p.category?.name} tamano="52px" className="max-h-full max-w-full object-contain" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] font-bold leading-tight group-hover:underline">{p.name}</span>
                  <span className="angosta">{formatearPrecio(p.price)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {elegidos.length > 0
        ? <Acciones key={marcados.join()} elegidos={elegidos} />
        : <p className="shrink-0 border-t border-cemento-2 p-4 font-medium leading-snug text-humo">Marca los que te gusten para compararlos o llevarlos juntos.</p>}
    </section>
  );
}
