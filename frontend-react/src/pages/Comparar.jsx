import { Link, useSearchParams } from 'react-router-dom';
import { Bot } from 'lucide-react';
import AvisoServidor from '../components/AvisoServidor';
import BotonAgregar from '../components/BotonAgregar';
import Footer from '../components/Footer';
import ProductoImagen from '../components/ProductoImagen';
import useCatalogo from '../hooks/useCatalogo';
import { MAXIMO_COMPARAR } from '../hooks/useLista';
import useTituloPagina from '../hooks/useTituloPagina';
import { formatearPrecio } from '../lib/formato';
import { abrirSanti } from '../lib/santi';

function filasDe(productos, alDia) {
  const minimo = Math.min(...productos.map((p) => p.price));
  return [
    ['Precio', (p) => (
      <>
        <span className="text-xl font-black">{formatearPrecio(p.price)}</span>
        <span className={`block text-sm ${p.price === minimo ? 'font-bold text-emerald-400' : 'text-gray-400'}`}>
          {p.price === minimo ? 'El más económico' : `${formatearPrecio(p.price - minimo)} más`}
        </span>
      </>
    )],
    ['Descuento', (p) => (p.compare_price > p.price ? `Ahorras ${formatearPrecio(p.compare_price - p.price)}` : 'Sin descuento')],
    ['Categoría', (p) => p.category?.name ?? 'Sin categoría'],
    ['Stock', (p) => (alDia ? (p.stock > 0 ? `${p.stock} unidades` : 'Agotado') : 'Confirmando…')],
  ];
}

export default function Comparar() {
  useTituloPagina('Comparar productos');
  const [parametros] = useSearchParams();
  const { productos: catalogo, alDia, fallo } = useCatalogo();
  // La selección va en la dirección, así la comparación se puede compartir.
  const slugs = [...new Set((parametros.get('p') ?? '').split(','))].slice(0, MAXIMO_COMPARAR);
  const productos = slugs.map((slug) => catalogo.find((p) => p.slug === slug)).filter(Boolean);

  return (
    <>
      <div className="mx-auto min-h-[70vh] max-w-6xl px-4 pt-6 sm:px-6">
        <h1 className="mb-8 text-4xl font-black tracking-tighter sm:text-5xl">Comparar productos</h1>
        {fallo && <AvisoServidor className="mb-6" />}

        {productos.length < 2 ? (
          <div className="rounded-3xl border border-dashed border-white/15 px-6 py-20 text-center">
            <p className="mb-6 text-lg text-gray-300">Elige dos o tres productos con el botón de la balanza para verlos lado a lado.</p>
            <Link to="/#catalogo" className="inline-block rounded-2xl bg-white px-6 py-4 text-sm font-black text-black transition-colors hover:bg-blue-500 hover:text-white">
              Elegir productos
            </Link>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#0d0f14]/80">
              <table className="w-full table-fixed text-left" style={{ minWidth: `${5 + productos.length * 7.5}rem` }}>
                <thead>
                  <tr className="align-top">
                    <th className="w-20 sm:w-36"><span className="sr-only">Característica</span></th>
                    {productos.map((p) => (
                      <th key={p.slug} scope="col" className="p-3 sm:p-5">
                        <Link to={`/producto/${p.slug}`} className="group block">
                          <span className="relative flex h-28 items-center justify-center overflow-hidden rounded-2xl sm:h-40">
                            <ProductoImagen src={p.primary_image_url} nombre={p.name} categoria={p.category?.name} tamano="(min-width: 640px) 360px, 45vw" className="max-h-full max-w-full object-contain" />
                          </span>
                          <span className="mt-3 block text-sm font-bold group-hover:text-blue-400 sm:text-lg">{p.name}</span>
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filasDe(productos, alDia).map(([titulo, valor]) => (
                    <tr key={titulo} className="border-t border-white/10 align-top">
                      <th scope="row" className="p-2 pl-3 text-xs font-bold text-gray-400 sm:p-5 sm:text-sm">{titulo}</th>
                      {productos.map((p) => <td key={p.slug} className="p-3 text-sm sm:p-5 sm:text-base">{valor(p)}</td>)}
                    </tr>
                  ))}
                  <tr className="border-t border-white/10">
                    <td />
                    {productos.map((p) => <td key={p.slug} className="p-3 sm:p-5"><BotonAgregar producto={p} /></td>)}
                  </tr>
                </tbody>
              </table>
            </div>
            <button
              onClick={() => abrirSanti(`Compara ${productos.map((p) => p.name).join(' con ')}`)}
              className="mt-6 flex cursor-pointer items-center gap-3 rounded-2xl border border-urban-blue/50 px-6 py-4 text-sm font-black transition-colors hover:bg-urban-blue"
            >
              <Bot aria-hidden="true" className="h-5 w-5" /> Pedirle a Santi que los compare
            </button>
          </>
        )}
      </div>
      <Footer />
    </>
  );
}
