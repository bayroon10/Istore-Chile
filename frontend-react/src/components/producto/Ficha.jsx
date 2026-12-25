import { useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import fichas from '../../data/fichas.json' with { type: 'json' };
import muros from '../../data/muros.json' with { type: 'json' };
import useEnLinea from '../../hooks/useEnLinea';
import useTituloPagina from '../../hooks/useTituloPagina';
import { productosParecidos } from '../../lib/catalogo';
import { colorDeCategoria } from '../../lib/categorias';
import { formatearPrecio, unidades } from '../../lib/formato';
import { fotoReferencial, tieneFotoPropia } from '../../lib/fotos';
import { abrirSanti } from '../../lib/santi';
import { USOS } from '../../lib/usos';
import BotonAgregar from '../BotonAgregar';
import BotonesLista from '../BotonesLista';
import ProductoImagen from '../ProductoImagen';
import Promedio from '../Promedio';
import TarjetaProducto from '../TarjetaProducto';
import BarraCompra from './BarraCompra';
import Combina from './Combina';
import DudasSanti from './DudasSanti';
import MuroOpiniones from './MuroOpiniones';

const POCAS_UNIDADES = 5;
// Descripción de relleno de los datos de ejemplo. No se muestra.
const RELLENO = /^Equipamiento de alto rendimiento\./;
// Los modelos como NH-D15 no se cortan en el guion.
const sinCortarModelos = (nombre) => nombre.split(/(\S+-\S*\d\S*)/).map((parte, i) => (i % 2 ? <span key={parte} className="whitespace-nowrap">{parte}</span> : parte));
const ACCION = 'min-h-11 cursor-pointer font-bold underline decoration-micro decoration-[3px] underline-offset-4 hover:decoration-asfalto';
const COLORES_DE_USO = ['bg-azul text-cal', 'bg-micro text-asfalto', 'bg-verde text-cal', 'bg-rosado text-cal', 'bg-rojo text-cal'];

function Stock({ cantidad, porConfirmar }) {
  const enLinea = useEnLinea();
  if (porConfirmar) return <p className="font-semibold text-humo">{enLinea ? 'Confirmando el stock…' : 'El stock se confirma cuando vuelva internet'}</p>;
  let [texto, punto] = [`En stock: ${unidades(cantidad)}`, 'bg-verde'];
  if (cantidad <= POCAS_UNIDADES) [texto, punto] = [`${cantidad === 1 ? 'Queda' : 'Quedan'} ${unidades(cantidad)}`, 'bg-[#d97706]'];
  if (cantidad <= 0) [texto, punto] = ['Agotado por ahora', 'bg-rojo'];
  return <p className="flex items-center gap-2 font-semibold"><span className={`size-3 rounded-full ${punto}`} />{texto}</p>;
}

/** Abre el menú de compartir del dispositivo. Si no tiene, copia el enlace. */
function BotonCompartir({ nombre }) {
  const [copiado, setCopiado] = useState(false);

  const compartir = async () => {
    const enlace = { title: nombre, url: window.location.origin + window.location.pathname };
    try {
      if (navigator.canShare?.(enlace)) return await navigator.share(enlace);
    } catch (error) {
      if (error.name === 'AbortError') return; // Cerró el menú sin elegir nada.
    }
    await navigator.clipboard.writeText(enlace.url);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  return (
    <>
      <button onClick={compartir} className={ACCION}>{copiado ? 'Enlace copiado' : 'Compartir'}</button>
      <span role="status" className="sr-only">{copiado && 'Enlace copiado'}</span>
    </>
  );
}

/** Nombre, precio, stock y botones de compra. */
function Afiche({ producto, ficha, porConfirmar, conFotoReferencial, botonComprar }) {
  const { name, price, compare_price: precioAnterior, stock, category } = producto;
  const descuento = precioAnterior > price ? Math.round((1 - price / precioAnterior) * 100) : 0;

  return (
    <div className="afiche w-full max-w-[37rem]">
      <article className="px-5 pb-6 pt-4 sm:px-8 sm:pb-8 sm:pt-6">
        <div className="flex items-center justify-between gap-3">
          <Link to={category?.slug ? `/?categoria=${category.slug}#catalogo` : '/#catalogo'} className="muy-angosta -ml-1 flex min-h-11 items-center gap-1.5 px-1 text-xl uppercase hover:underline hover:decoration-micro hover:decoration-4 hover:underline-offset-4">
            <ArrowLeft aria-hidden="true" className="size-5" strokeWidth={3} />
            {category?.name ?? 'Catálogo'}
          </Link>
          <BotonesLista producto={producto} />
        </div>

        <h1 className="letrero mt-3 break-words text-[clamp(2.5rem,3.7vw,4.25rem)]">{sinCortarModelos(name)}</h1>
        {ficha && <p className="mt-3 text-lg font-medium leading-snug">{ficha.frase}</p>}
        {ficha && (
          <ul className="mt-5 grid grid-cols-3 gap-3 border-y-2 border-asfalto py-3.5">
            {ficha.claves.map(([valor, texto]) => (
              <li key={valor + texto} className="leading-tight">
                <span className="muy-angosta block text-[1.6rem] sm:text-3xl">{valor}</span>
                <span className="text-sm font-medium text-humo">{texto}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="letrero text-[3.4rem] sm:text-6xl">{formatearPrecio(price)}</p>
          {descuento > 0 && (
            <>
              <s className="text-lg font-medium text-humo"><span className="sr-only">Precio anterior: </span>{formatearPrecio(precioAnterior)}</s>
              <span className="cartulina -rotate-3 px-3 py-1 text-3xl">-{descuento}%</span>
            </>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-5">
          <Stock cantidad={stock} porConfirmar={porConfirmar} />
          {producto.reviews_count > 0 && (
            <Link to="#opiniones" className="flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-4 hover:text-azul">
              <Promedio producto={producto} huellas="text-lg" />
            </Link>
          )}
        </div>

        <div ref={botonComprar} className="mt-5">
          <BotonAgregar producto={producto} className="min-h-14! w-full text-lg!" />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[0.9375rem]">
          <div className="flex gap-6">
            <button onClick={() => abrirSanti(`Cuéntame del ${name}`)} className={ACCION}>Preguntarle a Santi</button>
            <BotonCompartir nombre={name} />
          </div>
          {conFotoReferencial && <Link to="/creditos" className="text-sm font-medium text-humo underline underline-offset-4 hover:text-asfalto">Imagen referencial hecha con IA</Link>}
        </div>
      </article>
    </div>
  );
}

const referencialDe = (producto) => (tieneFotoPropia(producto.primary_image_url) ? null : fotoReferencial(producto.name));

/** El color del muro, el de la vereda y dónde se juntan, según la foto. */
const muroDe = (producto) => muros[referencialDe(producto)?.archivo] ?? [colorDeCategoria(producto.category?.slug), '#a3978a', 0.752];

/** La foto en su muro y el afiche con el precio. */
export function PrimeraVista({ producto, porConfirmar, botonComprar }) {
  const [muro, vereda, corte] = muroDe(producto);
  return (
    <section aria-label={producto.name} className="muro" style={{ '--muro': muro, '--vereda': vereda, '--corte': corte }}>
      <div className="muro-foto foto-viajera">
        <ProductoImagen
          src={producto.primary_image_url}
          nombre={producto.name}
          categoria={producto.category?.name}
          mural={producto.slug}
          tamano="(min-width: 1024px) 46vw, (min-width: 768px) 56vw, 100vw"
          prioridad
          className="max-h-[72%] max-w-[82%] object-contain"
        />
      </div>
      <div className="relative flex flex-col justify-center px-3 pb-8 max-md:-mt-14 md:px-6 md:py-10 lg:px-12 xl:px-20">
        <Afiche producto={producto} ficha={fichas[producto.slug]} porConfirmar={porConfirmar} conFotoReferencial={Boolean(referencialDe(producto))} botonComprar={botonComprar} />
      </div>
    </section>
  );
}

/** Página completa de un producto. Lo que no está en su ficha simplemente no se muestra. */
export default function Ficha({ producto, porConfirmar = false }) {
  useTituloPagina(producto.name);
  const botonComprar = useRef(null);
  const ficha = fichas[producto.slug];
  const [muro] = muroDe(producto);
  const parecidos = productosParecidos(producto);

  const propia = producto.description?.trim();
  const descripcion = propia && !RELLENO.test(propia) ? propia : ficha?.texto;

  return (
    <>
      <PrimeraVista producto={producto} porConfirmar={porConfirmar} botonComprar={botonComprar} />
      <BarraCompra producto={producto} original={botonComprar} />

      <section aria-labelledby="titulo-firme" className="mx-auto grid max-w-[110rem] items-start gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.5fr_1fr] lg:gap-20 lg:px-12 lg:py-24">
        <div>
          <h2 id="titulo-firme" className="letrero text-[clamp(3.4rem,8vw,6.5rem)]">La firme</h2>
          <p className="mt-5 max-w-[46rem] whitespace-pre-line text-[1.375rem] font-medium leading-snug sm:text-[1.75rem]">
            {descripcion ?? 'Este producto todavía no tiene descripción.'}
          </p>
          {ficha && (
            <>
              <h3 className="mt-9 text-lg font-bold">Te sirve para</h3>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {ficha.usos.map((uso, i) => <li key={uso} className={`recorrido text-[1.6rem] sm:text-3xl ${COLORES_DE_USO[i % COLORES_DE_USO.length]}`}>{USOS[uso]}</li>)}
              </ul>
            </>
          )}
        </div>
        {ficha && (
          <aside className="barrera p-3 lg:mt-6 lg:rotate-1">
            <div className="bg-micro px-5 py-6 sm:px-7">
              <h3 className="letrero text-6xl">Ojo</h3>
              <p className="mt-3 text-xl font-semibold leading-snug">{ficha.ojo}</p>
            </div>
          </aside>
        )}
      </section>

      {ficha && (
        <section aria-labelledby="titulo-tecnica" className="bg-papel">
          <div className="mx-auto grid max-w-[110rem] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-20 lg:px-12 lg:py-24">
            <h2 id="titulo-tecnica" className="letrero text-[clamp(3rem,6vw,5rem)]">Ficha técnica</h2>
            <div>
              <dl className="border-b-2 border-asfalto">
                {ficha.specs.map(([nombre, valor]) => (
                  <div key={nombre} className="grid gap-x-6 gap-y-0.5 border-t-2 border-asfalto py-3.5 sm:grid-cols-[13rem_1fr]">
                    <dt className="font-semibold text-humo">{nombre}</dt>
                    <dd className="text-lg font-bold leading-snug">{valor}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-sm font-medium text-humo">Datos según lo que publica el fabricante. Pueden cambiar con la versión.</p>
            </div>
          </div>
        </section>
      )}

      <MuroOpiniones producto={producto} porConfirmar={porConfirmar} muro={muro} />
      <Combina producto={producto} combina={ficha?.combina} evita={ficha?.evita} />
      <DudasSanti producto={producto} parecido={parecidos[0]} />

      {parecidos.length > 0 && (
        <section aria-labelledby="titulo-parecidos" className="sobre-oscuro bg-asfalto text-cal">
          <h2 id="titulo-parecidos" className="letrero mx-auto max-w-[110rem] px-4 pb-6 pt-14 text-[clamp(2.6rem,6vw,5rem)] sm:px-6 lg:px-12">También te puede interesar</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4">
            {parecidos.map((p, i) => <TarjetaProducto key={p.id} producto={p} orden={i} simple />)}
          </div>
        </section>
      )}
    </>
  );
}
