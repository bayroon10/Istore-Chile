import { lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import useMedia from '../../hooks/useMedia';
import { alAbrirSanti } from '../../lib/santi';
import { useSanti } from '../../lib/santi/estado';
import CargaDiferida from '../CargaDiferida';

// El chat y todo lo que Santi sabe se descargan al abrirlo.
const Panel = lazy(() => import('./Panel'));

/** Botón flotante de Santi. Abre el chat y recibe las preguntas que llegan desde otras páginas. */
export default function Lanzador() {
  const { charlas, avance, sinLeer } = useSanti();
  // Con una barra al final es la misma página: /santi/ y /santi.
  const ruta = useLocation().pathname.replace(/\/$/, '');
  const [abierto, setAbierto] = useState(false);
  const enCelular = useMedia('(max-width: 39.99rem)');
  const boton = useRef(null);
  const enPagina = ruta === '/santi';
  const enTerminal = /^\/(admin|panel)/.test(ruta);
  const viendo = ruta.match(/^\/producto\/([a-z0-9-]+)$/)?.[1];

  useEffect(() => alAbrirSanti((pregunta) => {
    if (!enPagina) setAbierto(true);
    if (pregunta) import('../../lib/santi/charla').then(({ enviar }) => enviar(pregunta, { viendo }));
  }), [enPagina, viendo]);

  const cerrar = useCallback(() => {
    setAbierto(false);
    // Al cerrar, el teclado vuelve al botón que lo abrió.
    requestAnimationFrame(() => boton.current?.focus({ preventScroll: true }));
  }, []);

  // En el celular el chat tapa la página, así que se cierra al abrir un producto.
  const alAbrirProducto = useCallback(() => enCelular && setAbierto(false), [enCelular]);

  // Mientras tapa toda la pantalla, lo de atrás no se mueve ni recibe el teclado.
  useEffect(() => {
    if (!abierto || !enCelular || enPagina) return undefined;
    const atras = document.querySelectorAll('body > #root header:not(#santi *), main');
    atras.forEach((elemento) => { elemento.inert = true; });
    document.documentElement.style.overflow = 'hidden';
    return () => {
      atras.forEach((elemento) => { elemento.inert = false; });
      document.documentElement.style.overflow = '';
    };
  }, [abierto, enCelular, enPagina]);

  // En la administración taparía los botones de las tablas.
  if (enPagina || enTerminal) return null;

  if (abierto) {
    return (
      <section
        id="santi"
        aria-label="Chat con Santi"
        onKeyDown={(evento) => evento.key === 'Escape' && cerrar()}
        className="santi-panel fixed inset-x-0 top-0 z-[90] flex h-dvh flex-col overflow-hidden bg-cemento sm:inset-x-auto sm:top-auto sm:right-5 sm:bottom-[calc(1.25rem+var(--bajo,0px))] sm:h-[min(47rem,calc(100dvh-var(--barra)-2rem))] sm:w-[27.5rem] sm:rounded-[14px] sm:border-4 sm:border-asfalto bajita:bottom-0! bajita:h-dvh! bajita:rounded-none! bajita:border-y-0!"
      >
        <CargaDiferida alCerrar={cerrar}>
          <Panel viendo={viendo} alCerrar={cerrar} alAbrirProducto={alAbrirProducto} />
        </CargaDiferida>
      </section>
    );
  }

  return (
    <div className="fixed right-4 bottom-[calc(1rem+var(--bajo,0px))] z-[90] flex items-center gap-2 transition-[bottom] duration-300 ease-frenada sm:right-6 sm:bottom-[calc(1.5rem+var(--bajo,0px))] bajita:bottom-[calc(0.75rem+var(--bajo,0px))]">
      {charlas.length === 0 && !avance && <span aria-hidden="true" className="santi-saludo cartulina hidden -rotate-3 px-3.5 py-2 text-xl lg:block bajita:hidden">¿Te ayudo?</span>}
      <button
        ref={boton}
        onClick={() => setAbierto(true)}
        aria-label={sinLeer ? 'Abrir asistente de compras Santi, tiene una respuesta para ti' : 'Abrir asistente de compras Santi'}
        className="santi-boton group relative size-16 cursor-pointer rounded-full border-4 border-asfalto bg-micro p-1 transition-[scale] duration-200 hover:scale-108 sm:size-19 bajita:size-14"
      >
        <span className="relative block size-full overflow-hidden rounded-full bg-turquesa">
          {['atento', 'feliz', 'piensa'].map((cara) => (
            <img
              key={cara}
              src={`/calle/santi-${cara}-192.webp`}
              alt=""
              width="192"
              height="192"
              loading={cara === 'atento' ? 'eager' : 'lazy'}
              className={`absolute inset-0 size-full scale-125 object-cover object-[50%_20%] transition-opacity duration-200 ${{
                atento: 'opacity-100',
                feliz: sinLeer ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
                piensa: avance ? 'opacity-100' : 'opacity-0',
              }[cara]}`}
            />
          ))}
        </span>
        {sinLeer && <span className="absolute -right-1 -top-1 flex size-6 items-center justify-center rounded-full border-[3px] border-asfalto bg-rojo text-xs font-extrabold text-cal">1</span>}
      </button>
    </div>
  );
}
