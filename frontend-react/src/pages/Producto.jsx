import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AvisoServidor from '../components/AvisoServidor';
import Footer from '../components/Footer';
import SeFue from '../components/SeFue';
import Ficha from '../components/producto/Ficha';
import api from '../lib/api';
import { productoDeCopia } from '../lib/catalogo';

function Esqueleto() {
  return (
    <div role="status" aria-label="Cargando producto" className="muro [--corte:0.752] [--muro:#17756f] [--vereda:#a3978a]">
      <div className="muro-foto" />
      <div className="flex flex-col justify-center px-3 pb-8 max-md:-mt-14 md:px-6 md:py-10 lg:px-12 xl:px-20">
        <div className="afiche w-full max-w-[37rem]">
          <div className="space-y-5 p-8 motion-safe:animate-pulse">
            <div className="h-6 w-28 bg-cemento-2" />
            <div className="h-14 w-4/5 bg-cemento-2" />
            <div className="h-20 bg-cemento" />
            <div className="h-14 w-1/2 bg-cemento-2" />
            <div className="h-14 bg-cemento-2" />
          </div>
        </div>
      </div>
    </div>
  );
}

function CargarProducto({ slug }) {
  const [resultado, setResultado] = useState({ estado: 'cargando' });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    const probarDeNuevo = () => setIntento((n) => n + 1);

    api.get(`/products/${encodeURIComponent(slug)}`)
      .then(({ data }) => {
        // La API también devuelve productos desactivados, que el catálogo no muestra.
        if (vigente) setResultado(data.is_active === false ? { estado: 'inexistente' } : { estado: 'listo', producto: data });
      })
      .catch((error) => {
        if (!vigente) return;
        setResultado({ estado: error.status === 404 ? 'inexistente' : 'error' });
        window.addEventListener('online', probarDeNuevo);
      });

    return () => {
      vigente = false;
      window.removeEventListener('online', probarDeNuevo);
    };
  }, [slug, intento]);

  const reintentar = () => {
    setResultado({ estado: 'cargando' });
    setIntento((n) => n + 1);
  };

  // Mientras el servidor responde o si falla, la copia del catálogo permite ver el producto igual.
  const copia = productoDeCopia(slug);
  if (copia && (resultado.estado === 'cargando' || resultado.estado === 'error')) {
    return (
      <>
        {resultado.estado === 'error' && (
          <div className="flex flex-wrap items-center bg-cal">
            <AvisoServidor className="flex-1 basis-72" />
            <button onClick={reintentar} className="min-h-11 cursor-pointer px-4 font-bold underline decoration-micro decoration-[3px] underline-offset-4">Reintentar ahora</button>
          </div>
        )}
        <Ficha producto={copia} porConfirmar />
      </>
    );
  }

  switch (resultado.estado) {
    case 'cargando':
      return <Esqueleto />;
    case 'inexistente':
      return (
        <SeFue titulo="Producto no encontrado" texto="Se te pasó la micro: puede que ya no esté a la venta o que el enlace tenga un error.">
          <Link to="/#catalogo" className="boton boton-micro">Ver el catálogo</Link>
        </SeFue>
      );
    case 'error':
      return (
        <SeFue titulo="No pudimos cargar el producto" texto="Hubo un problema de conexión con la tienda. Inténtalo de nuevo en unos segundos.">
          <button onClick={reintentar} className="boton boton-micro">Reintentar</button>
        </SeFue>
      );
    default:
      // Mismo lugar que la copia: la ficha se completa donde está, sin armarse de nuevo ni mover a quien ya la leía.
      return <>{false}<Ficha producto={resultado.producto} /></>;
  }
}

export default function Producto() {
  const { slug } = useParams();

  return (
    <>
      {/* key: al cambiar de producto se parte de cero, sin mostrar el anterior. */}
      <CargarProducto key={slug} slug={slug} />
      <Footer />
    </>
  );
}
