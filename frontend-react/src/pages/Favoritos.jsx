import { Link } from 'react-router-dom';
import AvisoServidor from '../components/AvisoServidor';
import Encabezado from '../components/Encabezado';
import Footer from '../components/Footer';
import Paradero from '../components/Paradero';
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
      {guardados.length > 0 ? (
        <>
          <Encabezado titulo="Favoritos"><p>Se guardan en este navegador, sin necesidad de una cuenta.</p></Encabezado>
          {fallo && <AvisoServidor />}
          <h2 className="sr-only">Productos guardados</h2>
          <div className="grid min-h-[40vh] grid-cols-2 bg-asfalto-2 lg:grid-cols-3 xl:grid-cols-4">
            {guardados.map((p, i) => <TarjetaProducto key={p.slug} producto={p} orden={i} />)}
          </div>
        </>
      ) : (
        <Paradero>
          <h1 className="letrero text-6xl sm:text-7xl">Favoritos</h1>
          <p className="mt-4 text-xl font-medium leading-snug">Toca el corazón de un producto para encontrarlo aquí después. Santi te los cuida.</p>
          <Link to="/#catalogo" className="boton boton-negro mt-6">Buscar productos</Link>
        </Paradero>
      )}
      <Footer />
    </>
  );
}
