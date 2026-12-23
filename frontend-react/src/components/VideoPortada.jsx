import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

const sinVideo = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;

/** Video de fondo de la portada. Se pide cuando la página ya cargó; con menos movimiento o ahorro de datos queda la foto fija. */
export default function VideoPortada() {
  const video = useRef(null);
  const [mostrar, setMostrar] = useState(false);
  const [enPausa, setEnPausa] = useState(false);

  useEffect(() => {
    if (sinVideo()) return undefined;
    const activar = () => setMostrar(true);
    if (document.readyState === 'complete') {
      const espera = setTimeout(activar, 300);
      return () => clearTimeout(espera);
    }
    window.addEventListener('load', activar, { once: true });
    return () => window.removeEventListener('load', activar);
  }, []);

  const alternar = () => (video.current.paused ? video.current.play().catch(() => {}) : video.current.pause());

  return (
    <>
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-72 bg-[url(/video/portada.webp)] bg-cover bg-[position:85%_50%] sm:h-96 lg:h-full">
        {mostrar && (
          <video
            ref={video}
            src="/video/portada.mp4"
            autoPlay
            muted
            loop
            playsInline
            onPlay={() => setEnPausa(false)}
            onPause={() => setEnPausa(true)}
            onError={() => setMostrar(false)}
            className="size-full object-cover object-[85%_50%]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#05060a] via-transparent to-transparent lg:via-[#05060a]/10" />
      </div>
      {mostrar && (
        <button
          onClick={alternar}
          aria-label={enPausa ? 'Reproducir el video de fondo' : 'Pausar el video de fondo'}
          className="absolute right-4 top-4 z-[1] flex size-9 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/50 text-gray-200 transition-colors hover:border-white/60 hover:text-white"
        >
          {enPausa ? <Play size={14} /> : <Pause size={14} />}
        </button>
      )}
    </>
  );
}
