import { useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { abrirSanti } from '../../lib/santi';

const EJEMPLOS = [
  '¿Qué notebook me sirve para programar y editar video?',
  'Tengo 900 mil para armar un escritorio',
  '¿Qué es mejor para la micro, audífonos o buds?',
];

/** La esquina de Santi: una caja grande para preguntarle, con el quiltro esperando al lado. */
export default function PreguntaSanti() {
  const [texto, setTexto] = useState('');

  const preguntar = (evento) => {
    evento.preventDefault();
    if (!texto.trim()) return;
    abrirSanti(texto.trim());
    setTexto('');
  };

  return (
    <section aria-labelledby="titulo-santi" className="sobre-oscuro relative isolate flex flex-col overflow-hidden bg-[#1b5f5b] text-cal lg:min-h-[min(92svh,60rem)] lg:justify-center">
      <img
        src="/calle/santi-laptop-1920.webp"
        srcSet="/calle/santi-laptop-1100.webp 1100w, /calle/santi-laptop-1920.webp 1920w"
        sizes="(min-width: 1024px) 100vw, 240vw"
        alt="Santi, un quiltro café y blanco de collar amarillo, sentado en la vereda junto a un notebook"
        loading="lazy"
        className="-z-10 w-full object-cover max-lg:order-last max-lg:-mt-14 max-lg:h-[26rem] max-lg:mask-[linear-gradient(to_bottom,transparent,#000_38%)] max-lg:object-[78%_100%] max-sm:h-[21rem] lg:absolute lg:inset-0 lg:h-full lg:object-[100%_70%]"
      />
      <div aria-hidden="true" className="absolute inset-y-0 left-0 -z-10 w-[66%] bg-linear-to-r from-[#0f4643]/80 from-30% to-transparent max-lg:hidden" />

      <div className="px-4 py-14 sm:px-6 lg:max-w-[52rem] lg:px-12">
        <h2 id="titulo-santi" className="letrero text-[clamp(3.6rem,13vw,8.5rem)]">Pregúntale al quiltro</h2>
        <p className="mt-5 max-w-xl text-lg font-medium leading-snug sm:text-xl">
          Santi conoce cada producto de la cuadra. Compara, arma setups con tu presupuesto y explica sin enredos. También puedes conversarle de otra cosa.
        </p>

        <form onSubmit={preguntar} className="mt-8 flex max-w-2xl items-end gap-2 rounded-[10px] bg-cal p-2 text-asfalto focus-within:outline-4 focus-within:outline-offset-2 focus-within:outline-micro">
          <textarea
            rows={2}
            aria-label="Tu pregunta"
            placeholder="¿Qué necesitas resolver?"
            maxLength={500}
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            onKeyDown={(evento) => evento.key === 'Enter' && !evento.shiftKey && preguntar(evento)}
            className="min-w-0 flex-1 resize-none bg-transparent px-3 py-2 text-lg font-medium outline-none placeholder:text-humo sm:text-xl"
          />
          <button aria-label="Preguntar" className="boton boton-micro size-14 shrink-0 p-0! hover:bg-asfalto! hover:text-cal">
            <ArrowUp aria-hidden="true" className="size-7" strokeWidth={2.75} />
          </button>
        </form>

        <ul className="mt-4 flex max-w-2xl flex-col items-start gap-2">
          {EJEMPLOS.map((ejemplo) => (
            <li key={ejemplo}>
              <button onClick={() => abrirSanti(ejemplo)} className="cursor-pointer rounded-chapa bg-asfalto/70 px-3.5 py-2.5 text-left text-[0.9375rem] font-semibold leading-snug transition-colors hover:bg-asfalto">{ejemplo}</button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
