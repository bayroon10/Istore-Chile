import { formatearNota } from '../lib/formato';

/** Una nota de 1 a 5 en patitas de perro. Si no es entera, la última se pinta hasta donde alcanza. */
export default function Huellas({ nota, className = '' }) {
  return <span role="img" aria-label={`Nota: ${formatearNota(nota)} de 5`} style={{ '--nota': nota }} className={`huellas ${className}`} />;
}
