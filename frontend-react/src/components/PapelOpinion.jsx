import { formatearFecha } from '../lib/formato';
import Huellas from './Huellas';

/** El papel con lo que alguien opinó de un producto, como se ve pegado en el muro. */
export default function PapelOpinion({ opinion }) {
  return (
    <div className="nota">
      <p className="flex h-7 items-center"><Huellas nota={opinion.rating} className="text-2xl" /></p>
      {opinion.comment && <p className="whitespace-pre-line break-words text-lg font-medium leading-7">{opinion.comment}</p>}
      <p className="text-right leading-7">
        <b>{opinion.author ?? 'Sin nombre'}</b>, <time dateTime={opinion.created_at} className="inline-block font-medium">{formatearFecha(opinion.created_at)}</time>
      </p>
    </div>
  );
}
