import { useEffect, useState } from 'react';
import useMedia from '../../hooks/useMedia';
import { TOMAS, VERTICAL } from '../portada/tomas';

const TITULO = 'Levanta el capó';

/** La foto de la portada y, al otro lado de la línea, el mapa de profundidad que le da movimiento. */
export default function Radiografia() {
  const vertical = useMedia(VERTICAL);
  const { razon, corte } = TOMAS[vertical ? 'vertical' : 'horizontal'];
  const base = `/calle/micro-${vertical ? 'v' : 'h'}`;
  const [chica, grande] = vertical ? [720, 1080] : [1280, 1920];
  const [lado, setLado] = useState(100);
  const [moviendo, setMoviendo] = useState(false);

  // Al llegar, la línea se corre sola: así se nota que se puede mover.
  useEffect(() => {
    const espera = setTimeout(() => setLado(51), 450);
    return () => clearTimeout(espera);
  }, []);

  const lamina = { '--razon': razon, '--corte': corte };
  const letrero = `destino letrero ${vertical ? 'left-[10%] top-[31.6%] h-[6.05%] w-[80%] text-[9.4cqw]' : 'left-[18.1%] top-[8.4%] h-[12.9%] w-[64.2%] text-[7.4cqw]'}`;
  // En una pantalla angosta y baja, los rótulos suben para que el botón de Santi no los tape.
  const rotulo = 'letrero absolute bottom-[6cqh] max-sm:[@media(max-height:37rem)]:bottom-[calc(6cqh+5rem)] px-[0.35em] pb-[0.14em] pt-[0.2em] text-[clamp(1.6rem,min(6.4cqw,10cqh),4.75rem)]';

  return (
    <header className="radiografia escena sobre-oscuro" data-moviendo={moviendo} style={{ '--lado': `${lado}%` }}>
      <div className="lamina" style={lamina}>
        <img src={`${base}-${grande}.webp`} srcSet={`${base}-${chica}.webp ${chica}w, ${base}-${grande}.webp ${grande}w`} sizes={vertical ? '100vw' : 'max(100vw, 140vh)'} alt="" fetchPriority="high" />
        <h1 className={letrero}>{TITULO}</h1>
      </div>
      <p aria-hidden="true" className={`${rotulo} left-[3cqw] -rotate-2 bg-cal text-asfalto`}>Por fuera</p>

      <div aria-hidden="true" className="rayos">
        <div className="lamina" style={lamina}>
          <img src={`${base}-fondo.webp`} alt="" />
          <p className={`${letrero} text-asfalto!`}>{TITULO}</p>
        </div>
        <p className={`${rotulo} right-[3cqw] rotate-2 bg-asfalto text-micro bajita:right-24`}>Por dentro</p>
      </div>

      <span aria-hidden="true" className="poste" />
      <input
        type="range"
        min="0"
        max="100"
        step="0.5"
        value={lado}
        aria-label="Mover la línea entre la foto y su mapa de profundidad"
        onChange={(evento) => setLado(Number(evento.target.value))}
        onPointerDown={() => setMoviendo(true)}
        onPointerUp={() => setMoviendo(false)}
        onPointerCancel={() => setMoviendo(false)}
      />
    </header>
  );
}
