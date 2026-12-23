import { Link } from 'react-router-dom';
import { productosDeCopia } from '../lib/catalogo';
import { formatearPrecio } from '../lib/formato';
import ProductoImagen from './ProductoImagen';

const DESTACADOS = productosDeCopia([
  'macbook-pro-16-m3-max-macbook1',
  'sony-wh-1000xm5-sony1',
  'nvidia-geforce-rtx-4090-nvidia1',
]);

/** Presentación de la tienda, con productos a la vista desde el primer momento. */
export default function Portada() {
  return (
    <section className="relative mt-4 grid items-center gap-8 overflow-hidden rounded-[2.5rem] border border-white/5 bg-radial-[at_80%_20%] from-urban-blue/25 via-[#0b0d12] to-black p-6 sm:p-10 lg:grid-cols-2 lg:p-14">
      <div>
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
            onClick={() => window.dispatchEvent(new Event('santi:abrir'))}
            className="cursor-pointer rounded-2xl border border-white/20 px-6 py-4 text-sm font-black transition-colors hover:border-urban-blue hover:bg-urban-blue/20"
          >
            Preguntarle a Santi
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {DESTACADOS.map((p, i) => (
          <Link
            key={p.id}
            to={`/producto/${p.slug}`}
            className={`group rounded-3xl border border-white/10 bg-black/40 p-4 transition-colors hover:border-urban-blue/60 ${i === 0 ? 'col-span-2' : ''}`}
          >
            <div className={`flex items-center justify-center ${i === 0 ? 'h-36 sm:h-52' : 'h-24 sm:h-32'}`}>
              <ProductoImagen
                src={p.primary_image_url}
                nombre={p.name}
                categoria={p.category?.name}
                className="max-h-full max-w-full object-contain transition-transform duration-500 group-hover:scale-105"
              />
            </div>
            <p className="mt-2 truncate text-sm font-bold">{p.name}</p>
            <p className="text-sm text-gray-400">{formatearPrecio(p.price)}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
