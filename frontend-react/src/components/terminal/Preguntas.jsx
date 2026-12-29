const cuantas = ({ answered, not_found, failed }) => answered + not_found + failed;
const sumar = (temas, campo) => temas.reduce((suma, tema) => suma + tema[campo], 0);
const veces = (n) => `${n} ${n === 1 ? 'vez' : 'veces'}`;

/** De qué le hablaron a Santi en el mes y, en el afiche, lo que buscaron y la tienda no tiene. */
export default function Preguntas({ temas }) {
  const total = temas.reduce((suma, tema) => suma + cuantas(tema), 0);
  const mayor = Math.max(1, ...temas.map(cuantas));
  const sinRespuesta = sumar(temas, 'failed');
  const faltan = temas.filter(({ not_found: no }) => no > 0).sort((a, b) => b.not_found - a.not_found).slice(0, 4);

  return (
    <section aria-labelledby="preguntas" className="pared-alta sobre-oscuro px-4 py-14 text-cal sm:px-6 lg:px-12 lg:py-20">
      <h2 id="preguntas" className="letrero pintura text-[clamp(3.4rem,7vw,6.5rem)]">Le preguntan a Santi</h2>
      {total === 0 ? (
        <p className="mt-6 max-w-xl text-xl font-medium leading-snug">Nadie le ha preguntado nada en los últimos 30 días. Aquí vas a ver de qué le hablan, sin lo que escribió cada persona.</p>
      ) : (
        <div className="mt-6 grid items-start gap-x-16 gap-y-12 xl:grid-cols-[minmax(0,1fr)_25rem]">
          <div>
            <p className="max-w-2xl text-lg font-medium leading-snug">
              <b className="angosta text-3xl text-micro">{total}</b> {total === 1 ? 'pregunta' : 'preguntas'} en 30 días
              {sinRespuesta > 0 && `. En ${sinRespuesta} la IA no contestó y respondió el respaldo`}. Lo rayado es lo que buscó y no había. Se cuenta el tema, no lo que escribió cada persona.
            </p>
            <ol aria-label="Temas" className="mt-6 space-y-3.5">
              {temas.slice(0, 8).map((tema) => (
                <li key={tema.topic} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1.5 sm:grid-cols-[12rem_minmax(0,1fr)_2.5rem] sm:items-center">
                  <span className="text-lg font-bold leading-tight">{tema.topic}</span>
                  <span aria-hidden="true" className="barra-doble order-last col-span-2 sm:order-none sm:col-span-1" style={{ '--largo': cuantas(tema) / mayor, '--falta': tema.not_found / cuantas(tema) }}><span /></span>
                  <span className="angosta text-right text-2xl">{cuantas(tema)}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="afiche mx-auto w-full max-w-md rotate-1 xl:mx-0">
            <div className="px-7 pb-9 pt-8 text-asfalto">
              <h3 className="letrero text-center text-[4.6rem] leading-[0.85]!">{faltan.length > 0 ? 'Se busca' : 'No falta nada'}</h3>
              {faltan.length > 0 && (
                <ul aria-label="Lo que buscaron y no hay" className="mt-6 divide-y-2 divide-dashed divide-cemento-2 border-y-2 border-dashed border-cemento-2">
                  {faltan.map(({ topic, not_found: no }) => (
                    <li key={topic} className="flex items-baseline justify-between gap-4 py-2.5 text-xl font-bold leading-tight">{topic}<span className="shrink-0 font-medium">{veces(no)}</span></li>
                  ))}
                </ul>
              )}
              <p className="mt-5 font-medium leading-snug">{faltan.length > 0 ? 'Lo pidieron, Santi lo buscó en la tienda y no encontró nada así.' : 'Santi encontró algo en la tienda para todo lo que le pidieron.'}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
