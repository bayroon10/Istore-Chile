import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import useAgregarVarios from '../../hooks/useAgregarVarios';
import { productoDeCopia } from '../../lib/catalogo';
import { formatearPrecio } from '../../lib/formato';
import ProductoImagen from '../ProductoImagen';

const conProducto = (pares) => pares.map(([slug, razon]) => ({ otro: productoDeCopia(slug), razon })).filter(({ otro }) => otro);

/** Dos fotos juntas: como comparten la línea de la vereda, sus muros quedan uno al lado del otro. */
function Dupla({ producto, otro, razon }) {
  const { estado, error, agregar } = useAgregarVarios([producto, otro]);

  return (
    <li className="flex flex-col bg-papel text-asfalto">
      <div className="relative flex">
        {[producto, otro].map((p) => (
          <span key={p.slug} className="relative block aspect-[4/5] w-1/2 overflow-hidden">
            <ProductoImagen src={p.primary_image_url} nombre={p.name} categoria={p.category?.name} mural={p.slug} tamano="(min-width: 1024px) 24vw, 48vw" className="size-full object-contain" />
          </span>
        ))}
        <span aria-hidden="true" className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-micro text-asfalto">
          <Plus className="size-8" strokeWidth={3.5} />
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-7">
        <h3 className="text-xl font-bold leading-snug sm:text-2xl">
          <Link to={`/producto/${otro.slug}`} className="decoration-micro decoration-4 underline-offset-4 hover:underline">{otro.name}</Link>
        </h3>
        <p className="mb-5 mt-1.5 text-lg font-medium leading-snug text-humo">{razon}</p>
        <button onClick={agregar} disabled={estado === 'agregando'} className="boton boton-negro mt-auto self-start">
          {{ listo: `Llevar los dos por ${formatearPrecio(producto.price + otro.price)}`, agregando: 'Agregando…', agregado: 'Los dos están en tu bolsa' }[estado]}
        </button>
        {error && <p role="alert" className="mt-2 text-sm font-semibold text-rojo">{error}</p>}
      </div>
    </li>
  );
}

/** Con qué se lleva bien el producto y con qué no conviene juntarlo. */
export default function Combina({ producto, combina = [], evita = [] }) {
  const duplas = conProducto(combina);
  const problemas = conProducto(evita);
  if (duplas.length === 0) return null;

  return (
    <section aria-labelledby="titulo-combina" className="asfalto sobre-oscuro">
      <div className="mx-auto max-w-[110rem] px-4 py-16 sm:px-6 lg:px-12 lg:py-24">
        <h2 id="titulo-combina" className="letrero pintura text-[clamp(3.4rem,9vw,7.5rem)]">Se lleva bien con</h2>
        <ul className="mt-8 grid gap-4 lg:grid-cols-2">
          {duplas.map(({ otro, razon }) => <Dupla key={otro.slug} producto={producto} otro={otro} razon={razon} />)}
        </ul>
        {problemas.length > 0 && (
          <div className="mt-4 bg-rojo p-5 text-cal sm:p-7">
            <h3 className="letrero text-3xl sm:text-4xl">No lo juntes con</h3>
            <ul className="mt-3 space-y-2 text-lg font-medium leading-snug">
              {problemas.map(({ otro, razon }) => (
                <li key={otro.slug}>
                  <Link to={`/producto/${otro.slug}`} className="font-bold underline decoration-2 underline-offset-4">{otro.name}</Link>. {razon}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
