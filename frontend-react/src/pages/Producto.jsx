import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../lib/api';
import { productoDeCopia, productosParecidos } from '../lib/catalogo';
import { formatearPrecio } from '../lib/formato';
import { fotoReferencial, tieneFotoPropia } from '../lib/fotos';
import { abrirSanti } from '../lib/santi';
import useTituloPagina from '../hooks/useTituloPagina';
import AvisoServidor from '../components/AvisoServidor';
import BotonAgregar from '../components/BotonAgregar';
import BotonesLista from '../components/BotonesLista';
import MiniProducto from '../components/MiniProducto';
import Footer from '../components/Footer';
import ProductoImagen from '../components/ProductoImagen';

const POCAS_UNIDADES = 5;

function Stock({ cantidad }) {
  if (cantidad <= 0) {
    return <p className="text-red-400 font-bold text-sm">Agotado</p>;
  }
  if (cantidad <= POCAS_UNIDADES) {
    return (
      <p className="text-amber-400 font-bold text-sm">
        {cantidad === 1 ? 'Queda 1 unidad' : `Quedan ${cantidad} unidades`}
      </p>
    );
  }
  return <p className="text-emerald-400 font-bold text-sm">En stock: {cantidad} unidades</p>;
}

function Esqueleto() {
  return (
    <div role="status" aria-label="Cargando producto" className="grid md:grid-cols-2 gap-8 lg:gap-16 animate-pulse">
      <div className="aspect-[4/3] md:aspect-square max-h-[560px] w-full rounded-[2.5rem] bg-white/5" />
      <div className="space-y-6 md:py-8">
        <div className="h-6 w-24 rounded-full bg-white/10" />
        <div className="h-12 w-4/5 rounded-2xl bg-white/10" />
        <div className="h-10 w-1/2 rounded-2xl bg-white/10" />
        <div className="h-24 w-full rounded-2xl bg-white/5" />
        <div className="h-14 w-full rounded-2xl bg-white/10" />
      </div>
    </div>
  );
}

function Aviso({ titulo, texto, children }) {
  useTituloPagina(titulo);
  return (
    <div className="glass-dark rounded-[2.5rem] text-center px-6 py-20 space-y-6">
      <h1 className="text-3xl md:text-4xl font-black tracking-tighter">{titulo}</h1>
      <p className="text-gray-400 max-w-md mx-auto">{texto}</p>
      {children}
    </div>
  );
}

function Ficha({ producto, porConfirmar = false }) {
  useTituloPagina(producto.name);
  const { name, description, price, compare_price: precioAnterior, stock, category } = producto;
  const descuento = precioAnterior > price ? Math.round((1 - price / precioAnterior) * 100) : 0;

  const parecidos = productosParecidos(producto);
  const referencial = !tieneFotoPropia(producto.primary_image_url) && fotoReferencial(name);

  return (
    <>
    <article className="grid md:grid-cols-2 gap-8 lg:gap-16 items-center">
      <div className="glass-dark relative rounded-[2.5rem] aspect-[4/3] md:aspect-square max-h-[560px] w-full p-8 md:p-10 flex items-center justify-center overflow-hidden">
        <ProductoImagen
          src={producto.primary_image_url}
          nombre={name}
          categoria={category?.name}
          tamano="(min-width: 768px) 560px, 100vw"
          prioridad
          className="max-h-full max-w-full object-contain"
        />
        <BotonesLista producto={producto} className="absolute right-5 top-5" />
        {referencial && (
          <Link to="/creditos" className="absolute bottom-4 left-4 rounded-full bg-black/70 px-3 py-1.5 text-xs font-bold text-gray-200 transition-colors hover:text-white">
            Imagen referencial
          </Link>
        )}
      </div>

      <div className="space-y-6">
        {category?.name && (
          <span className="inline-block text-[10px] font-black tracking-[0.25em] text-blue-400 px-3 py-1 rounded-full glass uppercase">
            {category.name}
          </span>
        )}
        <h1 className="text-4xl lg:text-5xl font-black tracking-tighter leading-tight break-words">{name}</h1>

        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="text-3xl font-black tracking-tighter">{formatearPrecio(price)}</span>
          {descuento > 0 && (
            <>
              <s className="text-lg text-gray-400">
                <span className="sr-only">Precio anterior: </span>
                {formatearPrecio(precioAnterior)}
              </s>
              <span className="text-xs font-black text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 rounded-full px-3 py-1">
                -{descuento}%
              </span>
            </>
          )}
        </div>

        {porConfirmar
          ? <p className="text-gray-400 font-bold text-sm">Confirmando el stock…</p>
          : <Stock cantidad={stock} />}

        <p className="text-gray-300 leading-relaxed whitespace-pre-line">
          {description?.trim() || 'Este producto todavía no tiene descripción.'}
        </p>

        <BotonAgregar producto={producto} className="max-w-md" />
        <button
          onClick={() => abrirSanti(`Cuéntame del ${name}`)}
          className="cursor-pointer text-sm font-bold text-blue-400 transition-colors hover:text-white"
        >
          ¿Dudas? Pregúntale a Santi →
        </button>
      </div>
    </article>

    {parecidos.length > 0 && (
      <section className="mt-16">
        <h2 className="mb-5 text-2xl font-black tracking-tight">También te puede interesar</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {parecidos.map((p) => <MiniProducto key={p.id} producto={p} />)}
        </div>
      </section>
    )}
    </>
  );
}

function CargarProducto({ slug }) {
  const [resultado, setResultado] = useState({ estado: 'cargando' });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;

    api.get(`/products/${encodeURIComponent(slug)}`)
      .then(({ data }) => {
        // La API también devuelve productos desactivados, que el catálogo no muestra.
        if (vigente) setResultado(data.is_active === false ? { estado: 'inexistente' } : { estado: 'listo', producto: data });
      })
      .catch((error) => {
        if (vigente) setResultado({ estado: error.status === 404 ? 'inexistente' : 'error' });
      });

    return () => {
      vigente = false;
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
          <div className="mb-6 space-y-3">
            <AvisoServidor />
            <button onClick={reintentar} className="text-sm font-bold text-blue-400 hover:text-white cursor-pointer">Reintentar ahora</button>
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
        <Aviso titulo="Producto no encontrado" texto="Puede que ya no esté a la venta o que el enlace tenga un error.">
          <Link to="/#catalogo" className="inline-block px-8 py-4 rounded-2xl bg-white text-black font-black text-sm hover:bg-blue-500 hover:text-white transition-all">
            Ver el catálogo
          </Link>
        </Aviso>
      );
    case 'error':
      return (
        <Aviso titulo="No pudimos cargar el producto" texto="Hubo un problema de conexión con la tienda. Inténtalo de nuevo en unos segundos.">
          <button onClick={reintentar} className="px-8 py-4 rounded-2xl bg-white text-black font-black text-sm hover:bg-blue-500 hover:text-white transition-all cursor-pointer">
            Reintentar
          </button>
        </Aviso>
      );
    default:
      return <Ficha producto={resultado.producto} />;
  }
}

export default function Producto() {
  const { slug } = useParams();

  return (
    <>
      <div className="max-w-7xl mx-auto px-6 lg:px-10 pt-4 md:pt-8 min-h-[70vh]">
        <Link to="/#catalogo" className="inline-block mb-8 text-sm font-bold text-gray-400 hover:text-white transition-colors">
          ← Volver al catálogo
        </Link>
        {/* key: al cambiar de producto se parte de cero, sin mostrar el anterior. */}
        <CargarProducto key={slug} slug={slug} />
      </div>
      <Footer />
    </>
  );
}
