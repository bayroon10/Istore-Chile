import { ArrowRight } from 'lucide-react';
import { abrirSanti } from '../../lib/santi';
import { preguntasDeProducto } from '../../lib/santi/inicios';

/** Tres preguntas sobre el producto que se está mirando. */
export default function DudasSanti({ producto, parecido }) {
  return (
    <section aria-labelledby="titulo-dudas" className="pared sobre-oscuro relative isolate overflow-hidden text-cal [--muro:#2a746d]">
      <img
        src="/calle/santi-piensa-800.webp"
        alt=""
        loading="lazy"
        className="absolute bottom-0 right-0 -z-10 h-full w-auto max-w-none object-cover mask-[linear-gradient(to_right,transparent,#000_45%)] max-lg:hidden"
      />
      <div className="mx-auto flex max-w-[110rem] flex-col items-start px-4 py-14 sm:px-6 lg:px-12 lg:py-20">
        <img src="/calle/santi-piensa-192.webp" alt="" width="192" height="192" loading="lazy" className="mb-5 size-28 rounded-full object-cover lg:hidden" />
        <h2 id="titulo-dudas" className="letrero text-[clamp(3rem,7vw,6rem)]">¿Te quedó una duda?</h2>
        <p className="mt-4 max-w-xl text-lg font-medium leading-snug">Santi ya sabe qué producto estás mirando.</p>
        <ul className="mt-7 flex w-full max-w-3xl flex-col items-start gap-2">
          {preguntasDeProducto(producto, parecido).map((pregunta) => (
            <li key={pregunta} className="max-w-full">
              <button onClick={() => abrirSanti(pregunta)} className="group flex cursor-pointer items-center gap-3 rounded-chapa bg-cal px-4 py-3.5 text-left font-bold leading-snug text-asfalto transition-colors hover:bg-micro sm:text-lg">
                {pregunta}
                <ArrowRight aria-hidden="true" className="size-5 shrink-0 transition-transform group-hover:translate-x-1" strokeWidth={2.5} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
