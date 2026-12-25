import { Link, useSearchParams } from 'react-router-dom';
import AvisoServidor from '../components/AvisoServidor';
import BotonAgregar from '../components/BotonAgregar';
import Encabezado from '../components/Encabezado';
import Footer from '../components/Footer';
import Paradero from '../components/Paradero';
import ProductoImagen from '../components/ProductoImagen';
import Promedio from '../components/Promedio';
import fichas from '../data/fichas.json' with { type: 'json' };
import useCatalogo from '../hooks/useCatalogo';
import useEnLinea from '../hooks/useEnLinea';
import { MAXIMO_COMPARAR, useComparados } from '../hooks/useLista';
import useTituloPagina from '../hooks/useTituloPagina';
import { colorDeCategoria } from '../lib/categorias';
import { formatearPrecio, unidades } from '../lib/formato';
import { abrirSanti } from '../lib/santi';
import { USOS } from '../lib/usos';

const COLUMNAS = 'grid grid-cols-[repeat(var(--n),minmax(0,1fr))] lg:grid-cols-[15rem_repeat(var(--n),minmax(0,1fr))]';

function filasDe(productos, alDia, enLinea) {
  const minimo = Math.min(...productos.map((p) => p.price));
  const fichaDe = (p) => fichas[p.slug];
  const especificacion = (p, nombre) => fichaDe(p)?.specs.find(([n]) => n === nombre)?.[1];
  // Solo los datos que se pueden mirar lado a lado: los que tienen al menos dos productos.
  const nombres = [...new Set(productos.flatMap((p) => fichaDe(p)?.specs.map(([n]) => n) ?? []))];
  const comunes = nombres.filter((nombre) => productos.filter((p) => especificacion(p, nombre)).length > 1);

  return [
    ['Precio', (p) => (
      <>
        <span className="letrero block text-3xl sm:text-5xl">{formatearPrecio(p.price)}</span>
        <span className={`block text-sm sm:text-base ${p.price === minimo ? 'font-bold text-verde' : 'font-medium text-humo'}`}>
          {p.price === minimo ? 'El más económico' : `${formatearPrecio(p.price - minimo)} más`}
        </span>
      </>
    )],
    ['Descuento', (p) => (p.compare_price > p.price ? `Ahorras ${formatearPrecio(p.compare_price - p.price)}` : 'Sin descuento')],
    ['Stock', (p) => (alDia ? (p.stock > 0 ? unidades(p.stock) : 'Agotado') : enLinea ? 'Confirmando…' : 'Sin confirmar')],
    ...(productos.some((p) => p.reviews_count > 0) ? [['Opiniones', (p) => (p.reviews_count > 0 ? <Promedio producto={p} huellas="text-xl lg:text-2xl" /> : 'Todavía ninguna')]] : []),
    ['En una frase', (p) => fichaDe(p)?.frase ?? 'Sin información'],
    ...comunes.map((nombre) => [nombre, (p) => especificacion(p, nombre) ?? 'No informado']),
    ['Te sirve para', (p) => fichaDe(p)?.usos.map((uso) => USOS[uso]).join(', ') ?? 'Sin información'],
    ['Ojo', (p) => fichaDe(p)?.ojo ?? 'Sin información'],
  ];
}

export default function Comparar() {
  useTituloPagina('Comparar productos');
  const [parametros] = useSearchParams();
  const { productos: catalogo, alDia, fallo } = useCatalogo();
  const enLinea = useEnLinea();
  const { slugs: elegidos } = useComparados();
  // La selección va en la dirección, así la comparación se puede compartir. Sin ella, se usa lo elegido en este navegador.
  const slugs = [...new Set(parametros.get('p')?.split(',') ?? elegidos)].slice(0, MAXIMO_COMPARAR);
  const productos = slugs.map((slug) => catalogo.find((p) => p.slug === slug)).filter(Boolean);

  if (productos.length < 2) {
    return (
      <>
        <Paradero>
          <h1 className="letrero text-6xl sm:text-7xl">Comparar productos</h1>
          <p className="mt-4 text-xl font-medium leading-snug">Elige dos o tres productos con el botón de la balanza para verlos frente a frente.</p>
          <Link to="/#catalogo" className="boton boton-negro mt-6">Elegir productos</Link>
        </Paradero>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Encabezado titulo="Frente a frente">
        <button onClick={() => abrirSanti(`Compara ${productos.map((p) => p.name).join(' con ')}`)} className="flex cursor-pointer items-center gap-4 rounded-[10px] bg-cal p-2 pr-6 text-left text-asfalto transition-colors hover:bg-micro">
          <img src="/calle/santi-piensa-192.webp" alt="" width="192" height="192" className="size-16 rounded-chapa object-cover" />
          <span className="font-bold">Pedirle a Santi que los compare</span>
        </button>
      </Encabezado>
      {fallo && <AvisoServidor />}

      <div role="table" aria-label="Comparación de productos" style={{ '--n': productos.length }} className="bg-papel">
        <div role="row" className={`${COLUMNAS} bg-asfalto-2`}>
          <span role="columnheader" className="max-lg:sr-only"><span className="sr-only">Característica</span></span>
          {productos.map((p) => (
            <div key={p.slug} role="columnheader" className="sobre-oscuro text-cal">
              <Link to={`/producto/${p.slug}`} className="group block">
                <span className="relative flex aspect-[4/5] items-center justify-center overflow-hidden" style={{ backgroundColor: colorDeCategoria(p.category?.slug) }}>
                  <ProductoImagen src={p.primary_image_url} nombre={p.name} categoria={p.category?.name} mural={p.slug} prioridad tamano="(min-width: 1024px) 30vw, 50vw" className="max-h-[70%] max-w-[80%] object-contain" />
                </span>
                <span className="block p-3 font-bold leading-snug decoration-micro decoration-[3px] underline-offset-4 group-hover:underline sm:p-5 sm:text-xl">{p.name}</span>
              </Link>
            </div>
          ))}
        </div>

        {filasDe(productos, alDia, enLinea).map(([titulo, valor]) => (
          <div key={titulo} role="row" className={`${COLUMNAS} border-b-2 border-asfalto`}>
            <span role="rowheader" className="col-span-full bg-cemento px-3 py-1.5 text-sm font-bold sm:px-5 lg:col-span-1 lg:py-6 lg:pl-12 lg:text-base">{titulo}</span>
            {productos.map((p) => <div key={p.slug} role="cell" className="px-3 py-3 font-medium leading-snug sm:px-5 lg:py-6 lg:text-lg">{valor(p)}</div>)}
          </div>
        ))}

        <div role="row" className={COLUMNAS}>
          <span role="rowheader" className="col-span-full lg:col-span-1"><span className="sr-only">Comprar</span></span>
          {productos.map((p) => <div key={p.slug} role="cell" className="p-3 sm:p-5"><BotonAgregar producto={p} className="w-full px-2!" /></div>)}
        </div>
      </div>
      <Footer />
    </>
  );
}
