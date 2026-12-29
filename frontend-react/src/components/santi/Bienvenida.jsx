import { useId, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { iniciosPara } from '../../lib/santi/inicios';

/** Ideas para empezar a conversar, ordenadas por tema. */
export default function Bienvenida({ viendo, amplia, alElegir }) {
  const inicios = iniciosPara(viendo);
  const [abierto, setAbierto] = useState(0);
  const id = useId();

  const moverse = (evento) => {
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[evento.key];
    if (!paso) return;
    evento.preventDefault();
    const siguiente = (abierto + paso + inicios.length) % inicios.length;
    setAbierto(siguiente);
    evento.currentTarget.children[siguiente].focus();
  };

  return (
    <div className={amplia ? 'mx-auto w-full max-w-3xl' : ''}>
      <div role="tablist" aria-label="Temas" onKeyDown={moverse} className="sin-barra -mx-4 flex gap-1 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
        {inicios.map(([tema], i) => (
          <button
            key={tema}
            role="tab"
            id={`${id}-tema-${i}`}
            aria-selected={i === abierto}
            aria-controls={`${id}-ideas`}
            tabIndex={i === abierto ? 0 : -1}
            onClick={() => setAbierto(i)}
            className={`min-h-11 shrink-0 cursor-pointer rounded-chapa px-3.5 font-bold transition-colors ${i === abierto ? 'bg-asfalto text-micro' : 'hover:bg-asfalto/10'}`}
          >
            {tema}
          </button>
        ))}
      </div>
      <div id={`${id}-ideas`} role="tabpanel" aria-labelledby={`${id}-tema-${abierto}`} className="mt-3">
        <ul className={amplia ? 'grid gap-2 sm:grid-cols-2' : 'space-y-2'}>
          {inicios[abierto][1].map((idea) => (
            <li key={idea}>
              <button onClick={() => alElegir(idea)} className="group flex min-h-13 w-full cursor-pointer items-center justify-between gap-3 rounded-chapa bg-papel px-4 py-2.5 text-left font-bold leading-snug transition-colors hover:bg-micro">
                {idea}
                <ArrowRight aria-hidden="true" className="size-5 shrink-0 transition-transform group-hover:translate-x-1" strokeWidth={2.5} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
