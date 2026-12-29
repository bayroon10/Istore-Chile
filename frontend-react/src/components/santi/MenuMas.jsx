import { useEffect, useRef, useState } from 'react';
import { AtSign, ImagePlus, Layers, Plus, Tag } from 'lucide-react';

const ICONO = { 'aria-hidden': true, className: 'size-5 shrink-0', strokeWidth: 2.25 };

/** Lo que se puede hacer además de escribir. */
export default function MenuMas({ alSubirFoto, alMencionar, alArmar, alVerOfertas }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;
    caja.current.querySelector('[role="menuitem"]').focus();
    const afuera = (evento) => !caja.current.contains(evento.target) && setAbierto(false);
    document.addEventListener('pointerdown', afuera);
    return () => document.removeEventListener('pointerdown', afuera);
  }, [abierto]);

  const opciones = [
    ['Subir una foto', 'Tu escritorio, una pieza, un error', <ImagePlus {...ICONO} />, alSubirFoto],
    ['Nombrar un producto', 'También puedes escribir @', <AtSign {...ICONO} />, alMencionar],
    ['Armar un setup', 'Con tu uso y tu presupuesto', <Layers {...ICONO} />, alArmar],
    ['Ver las ofertas', 'Los mejores descuentos de hoy', <Tag {...ICONO} />, alVerOfertas],
  ];

  const mover = (evento) => {
    if (evento.key === 'Escape') {
      evento.stopPropagation();
      setAbierto(false);
      caja.current.querySelector('button').focus();
    }
    const paso = { ArrowDown: 1, ArrowUp: -1 }[evento.key];
    if (!paso || !abierto) return;
    evento.preventDefault();
    const items = [...caja.current.querySelectorAll('[role="menuitem"]')];
    items[(items.indexOf(document.activeElement) + paso + items.length) % items.length].focus();
  };

  return (
    <div ref={caja} onKeyDown={mover} className="relative">
      <button type="button" onClick={() => setAbierto(!abierto)} aria-label="Más opciones" aria-haspopup="menu" aria-expanded={abierto} className="flex size-11 cursor-pointer items-center justify-center rounded-chapa transition-colors hover:bg-asfalto/10 aria-expanded:bg-asfalto aria-expanded:text-micro">
        <Plus aria-hidden="true" className={`size-6 transition-transform ${abierto ? 'rotate-45' : ''}`} strokeWidth={2.5} />
      </button>
      {abierto && (
        <div role="menu" aria-label="Más opciones" className="sobre-oscuro absolute bottom-full left-0 z-10 mb-3 w-72 overflow-hidden rounded-[10px] bg-asfalto p-1.5 text-cal shadow-2xl">
          {opciones.map(([titulo, detalle, icono, accion]) => (
            <button
              key={titulo}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => { setAbierto(false); accion(); }}
              className="flex w-full cursor-pointer items-center gap-3.5 rounded-chapa px-3 py-2.5 text-left transition-colors hover:bg-micro hover:text-asfalto focus-visible:bg-micro focus-visible:text-asfalto focus-visible:outline-none"
            >
              {icono}
              <span>
                <span className="block font-bold leading-tight">{titulo}</span>
                <span className="block text-sm font-medium leading-snug opacity-80">{detalle}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
