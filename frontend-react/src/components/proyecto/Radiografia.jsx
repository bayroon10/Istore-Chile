import { useEffect, useState } from 'react';
import useMedia from '../../hooks/useMedia';
import pintor from '../portada/pintor.js?raw';
import { TOMAS, VERTICAL } from '../portada/tomas';
import viaje from '../portada/viaje.js?raw';

const TITULO = 'Levanta el capó';

// El código que mueve la portada, de corrido para que llene cada línea.
const CODIGO = `${pintor} ${viaje}`.replace(/\s+/g, ' ');

/** La foto de la portada y, al otro lado de la línea, la misma foto escrita con el código que la mueve. */
export default function Radiografia() {
  const vertical = useMedia(VERTICAL);
  const { razon, corte } = TOMAS[vertical ? 'vertical' : 'horizontal'];
  const base = `/calle/micro-${vertical ? 'v' : 'h'}`;
  const [chica, grande] = vertical ? [720, 1080] : [1280, 1920];
  const imagen = {
    src: `${base}-${grande}.webp`,
    srcSet: `${base}-${chica}.webp ${chica}w, ${base}-${grande}.webp ${grande}w`,
    sizes: vertical ? '100vw' : 'max(100vw, 140vh)',
    alt: '',
  };
  const [foto, setFoto] = useState('');
  const [lado, setLado] = useState(100);
  const [moviendo, setMoviendo] = useState(false);

  // Al llegar, la línea se corre sola: así se nota que se puede mover.
  useEffect(() => {
    const espera = setTimeout(() => setLado(51), 450);
    return () => clearTimeout(espera);
  }, []);

  const lamina = { '--razon': razon, '--corte': corte };
  // Cada pieza recibe el lugar de la línea por su cuenta: con una variable en el encabezado, moverla recalculaba todo el código.
  const corrida = `${lado}%`;
  const letrero = `destino letrero ${vertical ? 'left-[10%] top-[31.6%] h-[6.05%] w-[80%] text-[9.4cqw]' : 'left-[18.1%] top-[8.4%] h-[12.9%] w-[64.2%] text-[7.4cqw]'}`;
  // En una pantalla angosta y baja, los rótulos suben para que el botón de Santi no los tape.
  const rotulo = 'letrero absolute bottom-[6cqh] max-sm:[@media(max-height:37rem)]:bottom-[calc(6cqh+5rem)] px-[0.35em] pb-[0.14em] pt-[0.2em] text-[clamp(1.6rem,min(6.4cqw,10cqh),4.75rem)]';

  return (
    <header className="radiografia escena sobre-oscuro" data-moviendo={moviendo}>
      <div className="lamina" style={lamina}>
        <img {...imagen} fetchPriority="high" onLoad={(evento) => setFoto(evento.target.currentSrc)} />
        <h1 className={letrero}>{TITULO}</h1>
      </div>
      <p aria-hidden="true" className={`${rotulo} left-[3cqw] -rotate-2 bg-cal text-asfalto`}>Por fuera</p>

      <div aria-hidden="true" className="rayos" style={{ clipPath: `inset(0 0 0 ${corrida})` }}>
        <div className="lamina" style={lamina}>
          <img {...imagen} />
          <p className="codigo" data-codigo={CODIGO} style={{ '--foto': foto && `url("${foto}")`, fontSize: vertical ? '2.18cqw' : '0.95cqw' }} />
          <p className={`${letrero} rounded-[2cqw] bg-asfalto`}>{TITULO}</p>
        </div>
        <p className={`${rotulo} right-[3cqw] rotate-2 bg-micro text-asfalto bajita:right-24`}>Por dentro</p>
      </div>

      <span aria-hidden="true" className="poste" style={{ left: corrida }} />
      <input
        type="range"
        min="0"
        max="100"
        step="0.5"
        value={lado}
        aria-label="Mover la línea entre la foto y el código"
        onChange={(evento) => setLado(Number(evento.target.value))}
        onPointerDown={() => setMoviendo(true)}
        onPointerUp={() => setMoviendo(false)}
        onPointerCancel={() => setMoviendo(false)}
      />
    </header>
  );
}
