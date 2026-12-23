import { Link } from 'react-router-dom';
import { productosDeCopia } from '../lib/catalogo';
import { formatearPrecio } from '../lib/formato';
import { abrirSanti } from '../lib/santi';
import ProductoImagen from './ProductoImagen';
import VideoPortada from './VideoPortada';

const DESTACADOS = productosDeCopia([
  'macbook-pro-16-m3-max-macbook1',
  'sony-wh-1000xm5-sony1',
  'nvidia-geforce-rtx-4090-nvidia1',
]);

/** Presentación de la tienda, con productos a la vista desde el primer momento. */
export default function Portada() {
  return (
    <section className="relative mt-4 flex flex-col justify-between gap-10 overflow-hidden rounded-[2.5rem] border border-white/10 bg-[#05060a] p-5 pt-60 sm:p-10 sm:pt-72 lg:min-h-[660px] lg:p-12 lg:pt-20">
      <VideoPortada />
      <div className="relative lg:max-w-[50%]">
        <h1 className="text-5xl font-black leading-[0.95] tracking-tighter sm:text-6xl xl:text-7xl">
          Tecnología para{' '}
          <span className="bg-gradient-to-r from-blue-500 to-cyan-400 bg-clip-text text-transparent">trabajar, jugar y crear.</span>
        </h1>
        <p className="mt-5 max-w-md text-gray-300 sm:text-lg">
          Laptops, componentes, periféricos y audio. Si no sabes cuál elegir, pregúntale a Santi.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <a href="#catalogo" className="rounded-2xl bg-white px-6 py-4 text-sm font-black text-black transition-colors hover:bg-blue-500 hover:text-white">
            Ver el catálogo
          </a>
          <button
            onClick={() => abrirSanti()}
            className="cursor-pointer rounded-2xl border border-white/20 px-6 py-4 text-sm font-black transition-colors hover:border-urban-blue hover:bg-urban-blue/20"
          >
            Preguntarle a Santi
          </button>
        </div>
      </div>

      <ul className="relative grid gap-3 md:grid-cols-3">
        {DESTACADOS.map((p) => (
          <li key={p.id}>
            <Link
              to={`/producto/${p.slug}`}
              className="group flex items-center gap-4 rounded-3xl border border-white/10 bg-black/50 p-2.5 backdrop-blur-md transition-colors hover:border-urban-blue/60"
            >
              <span className="relative flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl">
                <ProductoImagen
                  src={p.primary_image_url}
                  nombre={p.name}
                  categoria={p.category?.name}
                  tamano="112px"
                  prioridad
                  className="max-h-full max-w-full object-contain transition-transform duration-500 group-hover:scale-105"
                />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold leading-snug">{p.name}</span>
                <span className="mt-1 block text-sm text-gray-300">{formatearPrecio(p.price)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
