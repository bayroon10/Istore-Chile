import { useEffect, useState } from 'react';
import { RotateCw } from 'lucide-react';
import useMedia from '../../hooks/useMedia';
import { reintentarIA } from '../../lib/santi/charla';
import { mensajesDe, useSanti } from '../../lib/santi/estado';
import { describirPaso } from '../../lib/santi/pasos';
import Retrato from './Retrato';

/** Elige la foto y el texto de Santi según lo que está haciendo. */
function useAnimo() {
  const { avance, sinIA, modoVoz } = useSanti();
  const [contento, setContento] = useState(false);
  const [respondia, setRespondia] = useState(false);

  // Al terminar de responder queda contento un momento.
  if (respondia !== Boolean(avance)) {
    setRespondia(Boolean(avance));
    if (respondia) setContento(true);
  }
  useEffect(() => {
    if (!contento) return undefined;
    const reloj = setTimeout(() => setContento(false), 3500);
    return () => clearTimeout(reloj);
  }, [contento]);

  if (avance) {
    const paso = avance.pasos.findLast((p) => p && !p.listo);
    return { cara: 'piensa', texto: paso ? `${describirPaso(paso).titulo}…` : avance.texto ? 'Escribiendo…' : 'Pensando…' };
  }
  if (modoVoz) return { cara: 'escucha', texto: 'Conversemos en voz alta' };
  if (contento) return { cara: 'feliz', texto: sinIA ? 'Sin IA por ahora' : '¿Qué más necesitas?' };
  if (sinIA) return { cara: 'duerme', texto: 'Sin IA por ahora' };
  return { cara: 'atento', texto: 'Pregúntame lo que quieras' };
}

/** Cabecera del chat. Parte grande y se achica cuando empieza la conversación, o si la pantalla no da para las dos cosas. */
export default function Cabecera({ children, amplia = false, viendo }) {
  const estado = useSanti();
  const { cara, texto } = useAnimo();
  const cabe = useMedia('(min-width: 22rem) and (min-height: 30rem)');
  const grande = cabe && mensajesDe(estado).length === 0;
  const Titulo = amplia ? 'h1' : 'h2';

  return (
    <header className={`pared sobre-oscuro relative isolate flex shrink-0 overflow-hidden text-cal transition-[height] duration-500 ease-frenada [--muro:#2a746d] ${grande ? (amplia ? 'h-[min(27rem,44svh)]' : 'h-[min(15rem,34svh)]') : 'h-22'}`}>
      <div className={`absolute inset-y-0 left-0 -z-10 transition-[width] duration-500 ease-frenada mask-[linear-gradient(to_right,#000_62%,transparent)] ${grande ? (amplia ? 'w-[min(29rem,58%)]' : 'w-[58%]') : 'w-36'}`}>
        <Retrato estado={cara} sizes={grande ? '420px' : '160px'} className={`absolute inset-0 size-full object-cover ${grande ? 'object-[50%_35%]' : 'object-[50%_24%]'}`} />
      </div>

      <div className={`flex min-w-0 flex-1 flex-col ${grande ? `justify-end pb-5 pr-4 ${amplia ? 'pl-[min(28rem,52%)] sm:pb-8' : 'pl-[51%]'}` : 'justify-center pl-32'}`}>
        <Titulo className={`letrero ${grande ? (amplia ? 'text-[clamp(4rem,11vw,9rem)]' : 'text-[4.5rem]') : 'text-4xl'}`}>Santi</Titulo>
        <div className={`flex items-baseline gap-3 font-semibold leading-snug ${grande ? `mt-1.5 max-w-md ${amplia ? 'text-lg sm:text-xl' : 'text-[0.9375rem]'}` : 'text-[0.9375rem]'}`}>
          <p role="status" className={grande ? '' : 'truncate'}>
            {grande && !estado.sinIA && cara === 'atento' ? 'El quiltro que sabe de tecnología. Pregúntame lo que quieras.' : texto}
          </p>
          {estado.sinIA && !estado.avance && !grande && (
            <button onClick={() => reintentarIA(viendo)} className="flex shrink-0 cursor-pointer items-center gap-1.5 font-bold underline decoration-2 underline-offset-4 hover:text-micro">
              <RotateCw aria-hidden="true" className="size-3.5" strokeWidth={3} /> Reintentar
            </button>
          )}
        </div>
      </div>

      <div className="absolute right-1.5 top-1.5 flex items-center">{children}</div>
    </header>
  );
}
