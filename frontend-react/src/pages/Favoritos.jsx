import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import AvisoServidor from '../components/AvisoServidor';
import Footer from '../components/Footer';
import TarjetaProducto from '../components/TarjetaProducto';
import useCatalogo from '../hooks/useCatalogo';
import { useFavoritos } from '../hooks/useLista';
import useTituloPagina from '../hooks/useTituloPagina';

export default function Favoritos() {
  useTituloPagina('Favoritos');
  const { slugs } = useFavoritos();
  const { productos, fallo } = useCatalogo();
  const guardados = slugs.map((slug) => productos.find((p) => p.slug === slug)).filter(Boolean);

  return (
    <>
      <div className="mx-auto min-h-[70vh] max-w-7xl px-4 pt-6 sm:px-6 lg:px-10">
        <h1 className="text-4xl font-black tracking-tighter sm:text-5xl">Favoritos</h1>
        <p className="mb-8 mt-2 text-gray-400">Se guardan en este navegador, sin necesidad de una cuenta.</p>
        {fallo && <AvisoServidor className="mb-6" />}

        {guardados.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
            {guardados.map((p, i) => <TarjetaProducto key={p.slug} producto={p} orden={i} />)}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-white/15 px-6 py-20 text-center">
            <Heart aria-hidden="true" className="mx-auto mb-4 h-10 w-10 text-rose-400" />
            <p className="mb-6 text-lg text-gray-300">Toca el corazón de un producto para encontrarlo aquí después.</p>
            <Link to="/#catalogo" className="inline-block rounded-2xl bg-white px-6 py-4 text-sm font-black text-black transition-colors hover:bg-blue-500 hover:text-white">
              Buscar productos
            </Link>
          </div>
        )}
      </div>
      <Footer />
    </>
  );
}
