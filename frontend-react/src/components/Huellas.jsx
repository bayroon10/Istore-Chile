import { formatearNota } from '../lib/formato';

/** Muestra una nota de 1 a 5 con patitas de perro. Con 4,5 la última se pinta hasta la mitad. */
export default function Huellas({ nota, className = '' }) {
  return <span role="img" aria-label={`Nota: ${formatearNota(nota)} de 5`} style={{ '--nota': nota }} className={`huellas ${className}`} />;
}
