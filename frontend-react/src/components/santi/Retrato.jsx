import { useState } from 'react';

/** La cara de Santi según lo que hace: atento, piensa, feliz, duerme o escucha. Los cambios se funden. */
export default function Retrato({ estado = 'atento', sizes = '160px', className = '' }) {
  // Cada foto se descarga la primera vez que hace falta y después se queda.
  const [vistos, setVistos] = useState([estado]);
  if (!vistos.includes(estado)) setVistos([...vistos, estado]);

  return vistos.map((visto) => (
    <img
      key={visto}
      src={`/calle/santi-${visto}-400.webp`}
      srcSet={`/calle/santi-${visto}-192.webp 192w, /calle/santi-${visto}-400.webp 400w, /calle/santi-${visto}-800.webp 800w`}
      sizes={sizes}
      alt=""
      className={`transition-opacity duration-300 ${visto === estado ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  ));
}
