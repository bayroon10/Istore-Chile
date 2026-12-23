import { formatearNota } from '../lib/formato';
import { cuantasOpiniones } from '../lib/opiniones';
import Huellas from './Huellas';

/** El promedio de un producto que ya tiene opiniones: las patitas, el número y cuántas son. */
export default function Promedio({ producto, huellas = '' }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      <Huellas nota={producto.rating_avg} className={huellas} />
      <span><span aria-hidden="true">{formatearNota(producto.rating_avg)} </span>({cuantasOpiniones(producto.reviews_count)})</span>
    </span>
  );
}
