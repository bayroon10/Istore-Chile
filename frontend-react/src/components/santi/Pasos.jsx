import { ChevronDown } from 'lucide-react';
import { describirPaso } from '../../lib/santi/pasos';

/** Las consultas que hizo Santi, como paradas de un recorrido. Al terminar se pliegan en una línea. */
export default function Pasos({ pasos, enVivo = false }) {
  const lista = (
    <ol className="ruta space-y-2.5 text-[0.9375rem]">
      {pasos.map((paso, i) => {
        const { titulo, detalle } = describirPaso(paso);
        return (
          <li key={i} className="leading-snug">
            <span className="font-semibold">{titulo}</span>
            {detalle && <span className="block text-sm font-medium text-humo">{detalle}</span>}
          </li>
        );
      })}
    </ol>
  );
  if (enVivo) return lista;
  return (
    <details className="group">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-chapa text-sm font-bold text-humo hover:text-asfalto [&::-webkit-details-marker]:hidden">
        Consultó la tienda {pasos.length > 1 ? `${pasos.length} veces` : 'una vez'}
        <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" strokeWidth={2.75} />
      </summary>
      <div className="pt-3">{lista}</div>
    </details>
  );
}
