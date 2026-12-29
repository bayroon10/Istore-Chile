import { useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import useMedia from '../hooks/useMedia';
import { productoDeCopia } from '../lib/catalogo';
import { formatearPrecio } from '../lib/formato';
import { desplazar, menosMovimiento } from '../lib/movimiento';
import { abrirSanti } from '../lib/santi';
import { tocarTimbre } from '../lib/sonidos';
import { CON_CIELO, TOMAS, VERTICAL } from './portada/tomas';

const TITULO = 'Tecnología con calle';

const RECORRIDOS = [
  ['laptops', 'Laptops', 'bg-azul text-cal -rotate-2'],
  ['componentes', 'Componentes', 'bg-micro text-asfalto rotate-1'],
  ['perifericos', 'Periféricos', 'bg-verde text-cal -rotate-1'],
  ['audio', 'Audio', 'bg-rosado text-cal rotate-2'],
];

// Lo que se espera la animación después de tocar «Súbete». Si no llega, se muestra la foto fija.
const PACIENCIA = 1500;
/** ¿La página sigue donde la tocaron? Si la persona siguió bajando por su cuenta, ya no hay que llevarla. */
const sigueEn = (lugar) => lugar !== null && Math.abs(window.scrollY - lugar) < 40;

const puedeMoverse = () => 'WebGL2RenderingContext' in window
  && !menosMovimiento()
  && !navigator.connection?.saveData;

/** Las dos medidas de una foto de la portada y el ancho con que se ve, para que el navegador baje solo la que necesita. */
function medidasDe(nombre, vertical) {
  const [chica, grande] = vertical ? [720, 1080] : [1280, 1920];
  const base = `/calle/${nombre}-${vertical ? 'v' : 'h'}`;
  return {
    src: `${base}-${grande}.webp`,
    srcSet: `${base}-${chica}.webp ${chica}w, ${base}-${grande}.webp ${grande}w`,
    sizes: vertical ? 'max(100vw, 57vh)' : 'max(100vw, 178vh)',
  };
}

function Foto({ nombre, vertical, prioridad = false }) {
  // Con `sync` la foto aparece junto con lo demás, sin dejar ver el fondo cuando React reemplaza la primera pantalla.
  return <img {...medidasDe(nombre, vertical)} alt="" {...(prioridad ? { fetchPriority: 'high', decoding: 'sync' } : { loading: 'lazy' })} />;
}

/** Lo que va sobre la foto de la micro por fuera: el título, las categorías y el botón de Santi. */
function Frente({ vertical, conCielo, alSubir, esperando }) {
  return (
    <>
      {conCielo && <h1 className="titulo-cielo letrero text-cal">{TITULO}</h1>}

      <div className="lamina" style={{ '--razon': vertical ? 9 / 16 : 16 / 9, '--corte': vertical ? 0.5 : 0.16 }}>
        {conCielo ? (
          <p aria-hidden="true" className="destino letrero left-[10%] top-[31.6%] h-[6.05%] w-[80%] text-[12cqw] normal-case!">iStore Chile</p>
        ) : (
          <h1 className={`destino letrero ${vertical ? 'left-[10%] top-[31.6%] h-[6.05%] w-[80%] text-[8.5cqw]' : 'left-[18.1%] top-[8.4%] h-[12.9%] w-[64.2%] text-[6.9cqw]'}`}>{TITULO}</h1>
        )}

        <nav aria-label="Categorías" className={`absolute flex flex-col items-start gap-[0.35em] ${vertical ? 'left-[max(8.5%,calc(var(--sobra)+0.6rem))] top-[42.6%] text-[5.6cqw]' : 'left-[17.4%] top-[40%] text-[2.7cqw]'}`}>
          {RECORRIDOS.map(([slug, nombre, estilo]) => (
            <Link key={slug} to={`/?categoria=${slug}#catalogo`} className={`recorrido ${estilo}`}>{nombre}</Link>
          ))}
        </nav>

        <button
          onClick={() => abrirSanti()}
          className={`absolute rotate-2 cursor-pointer bg-cal p-[0.7cqw] text-center leading-tight text-asfalto shadow-lg transition-transform hover:rotate-0 hover:scale-105 ${vertical ? 'right-[max(8%,calc(var(--sobra)+0.6rem))] top-[41.4%] w-[33%]' : 'left-[64%] top-[30.5%] w-[14.6%]'}`}
        >
          <span aria-hidden="true" className={`letrero block ${vertical ? 'text-[6.4cqw]' : 'text-[2.9cqw]'}`}>Se ofrece</span>
          <img src={`/calle/santi-atento-${vertical ? 400 : 800}.webp`} alt="" loading="lazy" className={`mt-[0.4cqw] w-full object-cover object-top ${vertical ? 'aspect-[3/2]' : 'aspect-[5/4]'}`} />
          <span className={`mt-[0.6cqw] block font-semibold ${vertical ? 'sr-only' : 'bajita:sr-only text-[max(0.7rem,1cqw)]'}`}>Quiltro experto en tecnología. Responde al nombre de Santi.</span>
          <span className={`angosta mt-[0.6cqw] block bg-asfalto py-[0.45em] text-cal ${vertical ? 'text-[max(0.72rem,3cqw)]' : 'text-[max(0.75rem,1.05cqw)]'}`}>Preguntarle a Santi</span>
        </button>

        <p aria-hidden="true" className={`patente absolute left-1/2 flex -translate-x-1/2 flex-col items-center rounded-[0.35cqw] bg-cal px-[0.8em] pb-[0.15em] pt-[0.2em] leading-none text-asfalto shadow-md ${vertical ? 'top-[70%] text-[3.6cqw]' : 'top-[90%] text-[1.7cqw]'}`}>
          <span className="angosta tracking-wider">IS·TO·RE</span>
          <span className="text-[0.38em] font-bold tracking-[0.3em]">CHILE</span>
        </p>
      </div>

      <div className="subida" data-lugar={conCielo ? 'calle' : vertical ? 'frente' : 'capo'}>
        <a href="#adentro" onClick={alSubir} className="boton boton-negro">
          Súbete <ArrowDown aria-hidden="true" className={`size-5 ${esperando ? 'animate-bounce' : ''}`} />
        </a>
        <a href="#catalogo" className="boton bg-cal text-asfalto hover:bg-fluor">Ver el catálogo</a>
      </div>
    </>
  );
}

/** La micro por dentro: cuatro productos con su precio y el timbre, que baja al catálogo. */
function Adentro({ toma, fijo }) {
  const [parada, setParada] = useState(false);

  const bajarse = () => {
    setParada(true);
    tocarTimbre();
    setTimeout(() => {
      document.getElementById('catalogo')?.scrollIntoView({ behavior: desplazar() });
      setParada(false);
    }, 900);
  };

  const puestos = toma.productos.map(({ slug, corto, x, y, ancla = 0.5 }, i) => {
    const producto = productoDeCopia(slug);
    return (
      <div key={slug} data-puesto={i} className="absolute left-0 top-0" style={fijo ? { left: `${x * 100}%`, top: `${y * 100}%` } : undefined}>
        <Link to={`/producto/${slug}`} style={{ '--turno': i, '--ancla': ancla }} className="precio-colgado block w-max rounded-[4px] bg-cal px-2.5 py-1.5 text-asfalto hover:bg-micro sm:px-3.5 sm:py-2">
          <span className="block text-xs font-semibold leading-tight sm:text-sm">
            <span className="min-[75rem]:hidden">{corto}</span>
            <span className="hidden min-[75rem]:inline">{producto.name}</span>
          </span>
          <span className="letrero block pt-1 text-xl sm:text-2xl min-[75rem]:text-3xl">{formatearPrecio(producto.price)}</span>
        </Link>
      </div>
    );
  });

  return (
    <>
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1/2 bg-linear-to-b from-asfalto/80 to-transparent" />
      <div className="absolute inset-x-0 top-[5cqh] px-4 text-center">
        <h2 className="letrero text-[min(17cqw,15cqh)] text-micro">Toma asiento</h2>
        <p role="status" className={`mt-2 text-base font-semibold sm:text-lg ${parada ? 'tablero' : ''}`}>
          {parada ? 'Parada solicitada' : 'Toca un producto para verlo de cerca.'}
        </p>
      </div>

      {fijo
        ? <div className="lamina" style={{ '--razon': toma.razon, '--corte': toma.corteAdentro }}>{puestos}</div>
        : puestos}

      <div className="absolute inset-x-0 bottom-[4cqh] flex justify-center max-sm:right-20">
        <button onClick={bajarse} className="timbre group">
          <span aria-hidden="true" className="timbre-boton" />
          <span className="text-left leading-tight">
            <span className="block text-lg font-extrabold">Toca el timbre</span>
            <span className="block text-sm font-medium">y bájate en el catálogo</span>
          </span>
        </button>
      </div>
    </>
  );
}

function Escenas({ vertical, conCielo }) {
  const raiz = useRef(null);
  const viaje = useRef(null);
  // Si tocan «Súbete» antes de que cargue la animación: dónde estaba la página, para subir apenas se pueda.
  const porSubir = useRef(null);
  const [esperando, setEsperando] = useState(false);
  const [viva, setViva] = useState(puedeMoverse);
  const [adentro, setAdentro] = useState(false);
  const toma = TOMAS[vertical ? 'vertical' : 'horizontal'];

  const subirAhora = (como) => {
    if (sigueEn(porSubir.current)) como();
    porSubir.current = null;
    setEsperando(false);
  };

  useEffect(() => {
    if (!viva) {
      subirAhora(() => document.getElementById('adentro').scrollIntoView({ behavior: desplazar() }));
      return undefined;
    }
    let vigente = true;
    // La animación se prepara cuando la página ya cargó, para que la primera foto aparezca rápido.
    const empezar = () => {
      import('./portada/viaje')
        .then(({ iniciarViaje }) => (vigente ? iniciarViaje(raiz.current, { alEntrar: setAdentro }) : null))
        .then((iniciado) => {
          if (!vigente) return iniciado?.terminar();
          viaje.current = iniciado;
          return subirAhora(iniciado.subir);
        })
        .catch(() => vigente && setViva(false));
    };
    const espera = setTimeout(empezar, 250);
    return () => {
      vigente = false;
      clearTimeout(espera);
      viaje.current?.terminar();
      viaje.current = null;
    };
  }, [viva]);

  useEffect(() => {
    if (!esperando) return undefined;
    const reloj = setTimeout(() => {
      if (sigueEn(porSubir.current)) setViva(false);
      else setEsperando(false);
    }, PACIENCIA);
    return () => clearTimeout(reloj);
  }, [esperando]);

  const subir = (evento) => {
    if (!viva) return;
    evento.preventDefault();
    if (viaje.current) return viaje.current.subir();
    porSubir.current = window.scrollY;
    setEsperando(true);
  };

  return (
    <section ref={raiz} aria-label="Bienvenida" className={`sobre-oscuro relative ${viva ? 'portada-viva' : ''}`}>
      <div className="escena">
        <div className="lamina" style={{ '--razon': toma.razon, '--corte': toma.corte }}>
          <Foto nombre="micro" vertical={vertical} prioridad />
        </div>
        {viva && <canvas aria-hidden="true" className="opacity-0 transition-opacity duration-300" />}
        <div data-capa="frente" className="capa absolute inset-0"><Frente vertical={vertical} conCielo={conCielo} alSubir={subir} esperando={esperando} /></div>
        {viva && (
          <div inert={!adentro} data-adentro={adentro} className="adentro absolute inset-0 text-cal"><Adentro toma={toma} /></div>
        )}
      </div>
      {!viva && (
        <div id="adentro" className="escena -scroll-mt-4 text-cal">
          <div className="lamina" style={{ '--razon': toma.razon, '--corte': toma.corteAdentro }}>
            <Foto nombre="adentro" vertical={vertical} />
          </div>
          <Adentro toma={toma} fijo />
        </div>
      )}
    </section>
  );
}

/** Portada: al bajar por la página, la cámara entra a la micro y aparecen los productos. */
export default function Portada() {
  const vertical = useMedia(VERTICAL);
  const conCielo = useMedia(CON_CIELO);
  return <Escenas key={vertical ? 'vertical' : 'horizontal'} vertical={vertical} conCielo={conCielo} />;
}

/**
 * La primera foto de la portada, sin movimiento. Va en el HTML, donde todavía no se sabe la forma de la pantalla:
 * por eso trae las tres y el CSS muestra la que calza. Solo se baja la foto de esa.
 */
export function PortadaQuieta() {
  return [['cielo', true, true], ['frente', true, false], ['acostada', false, false]].map(([forma, vertical, conCielo]) => {
    const toma = TOMAS[vertical ? 'vertical' : 'horizontal'];
    const { srcSet, sizes } = medidasDe('micro', vertical);
    return (
      <section key={forma} data-forma={forma} aria-label="Bienvenida" className="sobre-oscuro relative">
        {forma !== 'frente' && <link rel="preload" as="image" imageSrcSet={srcSet} imageSizes={sizes} media={vertical ? VERTICAL : `not all and ${VERTICAL}`} fetchPriority="high" />}
        <div className="escena">
          <div className="lamina" style={{ '--razon': toma.razon, '--corte': toma.corte }}><Foto nombre="micro" vertical={vertical} /></div>
          <div className="absolute inset-0"><Frente vertical={vertical} conCielo={conCielo} /></div>
        </div>
      </section>
    );
  });
}
