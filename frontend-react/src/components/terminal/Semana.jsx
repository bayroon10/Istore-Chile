import { formatearPrecio } from '../../lib/formato';

// El servidor manda los días sin tilde.
const TILDES = { Mie: 'Mié', Sab: 'Sáb' };

/** La micro de lado, con el frente hacia la derecha. */
function MicroDeLado() {
  return (
    <svg viewBox="0 0 92 42" className="h-9 w-auto sm:h-11">
      <path d="M3 9q0-6 6-6h66q7 0 9 6l4 13v11H3z" fill="#ffb800" />
      <path d="M8 9h11v11H8zM22 9h11v11H22zM36 9h11v11H36zM50 9h11v11H50zM65 9h11.500l3.500 11H65z" fill="#15130f" />
      <path d="M3 24h85v2.500H3z" fill="#15130f" />
      <path d="M85 27.500h3v3h-3z" fill="#fffaf0" />
      <g fill="#15130f" stroke="#e4e6e4" strokeWidth="1.500"><circle cx="20" cy="34" r="6" /><circle cx="70" cy="34" r="6" /></g>
    </svg>
  );
}

/** Lo vendido cada día de la semana. La micro llega más lejos mientras más se vendió. */
export default function Semana({ dias, nivel = 2 }) {
  const Titulo = `h${nivel}`;
  const tope = Math.max(1, ...dias.map(({ ingresos }) => ingresos));
  const total = dias.reduce((suma, { ingresos }) => suma + ingresos, 0);

  return (
    <section aria-labelledby="semana" className="asfalto sobre-oscuro px-4 py-14 sm:px-6 lg:px-12 lg:py-20">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <Titulo id="semana" className="letrero pintura text-[clamp(3.4rem,7vw,6.5rem)]">La semana</Titulo>
        <p className="pb-1 text-lg font-medium sm:text-right"><b className="angosta block text-3xl text-micro">{formatearPrecio(total)}</b> vendidos en siete días</p>
      </div>
      <ol className="mt-8">
        {dias.map(({ dia, fecha, ingresos }, i) => (
          <li key={fecha} data-parada={ingresos === 0} style={{ '--avance': ingresos / tope, '--orden': i }} className="carril">
            <span className="w-14 shrink-0 leading-none sm:w-20"><b className="muy-angosta block text-2xl sm:text-3xl">{TILDES[dia] ?? dia}</b><span className="text-sm font-medium">{fecha}</span></span>
            <span aria-hidden="true" className="pista"><span><MicroDeLado /></span></span>
            <span className={`w-24 shrink-0 text-right sm:w-28 ${ingresos ? 'angosta text-lg sm:text-xl' : 'text-sm font-medium text-[#cfc9bb]'}`}>{ingresos ? formatearPrecio(ingresos) : 'Sin ventas'}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
