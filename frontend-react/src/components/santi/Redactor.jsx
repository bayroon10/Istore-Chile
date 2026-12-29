import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, AudioLines, Mic, Square, X } from 'lucide-react';
import useHablar from '../../hooks/useHablar';
import { filtrarCopia } from '../../lib/catalogo';
import { formatearPrecio } from '../../lib/formato';
import { detener } from '../../lib/santi/charla';
import MenuMas from './MenuMas';

const BOTON = 'flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-chapa transition-colors';
const MENCION = /(^|\s)@([^@\n]{0,30})$/;
// En el celular, enfocar abriría el teclado encima de la conversación.
const enfocar = (area) => window.matchMedia('(hover: hover)').matches && area.current?.focus();

/** Donde se le escribe a Santi. También recibe fotos, menciones con @, dictado y conversación por voz. */
export default function Redactor({ voz, foto, avisoFoto, alElegirFoto, alQuitarFoto, alEnviar, ocupado }) {
  const [texto, setTexto] = useState('');
  const [cursor, setCursor] = useState(0);
  const [marcado, setMarcado] = useState(0);
  const [descartada, setDescartada] = useState(null);
  const area = useRef(null);
  const archivo = useRef(null);
  const hablar = useHablar({
    voz,
    alDictar: (dicho) => setTexto((antes) => [antes.trim(), dicho].filter(Boolean).join(' ')),
    alPreguntar: alEnviar,
  });
  const { dictado } = hablar;

  // Crece con lo escrito, hasta un tope que pone el estilo.
  useLayoutEffect(() => {
    if (!area.current) return;
    area.current.style.height = 'auto';
    area.current.style.height = `${area.current.scrollHeight}px`;
  }, [texto, hablar.modoVoz]);

  useEffect(() => { enfocar(area); }, []);
  // El botón con que se preguntó se apaga o desaparece. Sin esto se pierde el foco y Escape no cierra el chat.
  useEffect(() => { if (ocupado) enfocar(area); }, [ocupado]);

  const buscada = texto.slice(0, cursor).match(MENCION)?.[2];
  const menciones = buscada === undefined || buscada === descartada ? [] : filtrarCopia({ busqueda: buscada }).slice(0, 5);

  const escribir = (nuevo) => {
    setTexto(nuevo);
    setCursor(nuevo.length);
    area.current?.focus();
  };

  const mencionar = (producto) => {
    const antes = texto.slice(0, cursor).replace(MENCION, `$1${producto.name} `);
    setTexto(antes + texto.slice(cursor));
    setCursor(antes.length);
    setMarcado(0);
    area.current.focus();
  };

  const enviar = () => {
    if (ocupado || (!texto.trim() && !foto)) return;
    dictado.detener();
    alEnviar(texto);
    setTexto('');
    setCursor(0);
  };

  const alTeclear = (evento) => {
    if (menciones.length > 0) {
      const paso = { ArrowDown: 1, ArrowUp: -1 }[evento.key];
      if (paso) {
        evento.preventDefault();
        setMarcado((marcado + paso + menciones.length) % menciones.length);
        return;
      }
      if (evento.key === 'Enter' || evento.key === 'Tab') {
        evento.preventDefault();
        mencionar(menciones[marcado] ?? menciones[0]);
        return;
      }
      if (evento.key === 'Escape') {
        evento.stopPropagation();
        setDescartada(buscada);
        return;
      }
    }
    if (evento.key === 'Enter' && !evento.shiftKey && !evento.nativeEvent.isComposing) {
      evento.preventDefault();
      enviar();
    }
  };

  const alPegar = (evento) => {
    const imagen = [...evento.clipboardData.files].find(({ type }) => type.startsWith('image/'));
    if (!imagen) return;
    evento.preventDefault();
    alElegirFoto(imagen);
  };

  if (hablar.modoVoz) {
    return (
      <div className="solera flex shrink-0 items-center gap-4 px-4 py-4">
        <button
          onClick={hablar.tocar}
          aria-label={dictado.escuchando ? 'Dejar de escuchar' : 'Hablarle a Santi'}
          className={`timbre-boton size-18! cursor-pointer text-cal ${dictado.escuchando ? 'escuchando' : ''}`}
        >
          <Mic aria-hidden="true" className="mx-auto size-7" strokeWidth={2.5} />
        </button>
        <div className="min-w-0 flex-1">
          <p role="status" className="letrero text-3xl normal-case!">{hablar.estado}</p>
          {dictado.error && <p role="alert" className="mt-1 text-sm font-bold leading-snug">{dictado.error}</p>}
        </div>
        <button onClick={hablar.terminar} className="boton boton-negro shrink-0">Terminar</button>
      </div>
    );
  }

  return (
    <form onSubmit={(evento) => { evento.preventDefault(); enviar(); }} className="shrink-0">
      {(avisoFoto || dictado.error) && <p role="alert" className="mb-2 px-1 text-sm font-bold leading-snug text-rojo">{avisoFoto || dictado.error}</p>}

      <div className="relative rounded-[10px] bg-papel shadow-[inset_0_0_0_2px_var(--color-asfalto)] focus-within:shadow-[inset_0_0_0_3px_var(--color-asfalto)]">
        {menciones.length > 0 && (
          <ul id="santi-menciones" role="listbox" aria-label="Productos" className="sobre-oscuro absolute inset-x-0 bottom-full z-10 mb-2 overflow-hidden rounded-[10px] bg-asfalto p-1.5 text-cal shadow-2xl">
            {menciones.map((p, i) => (
              <li
                key={p.slug}
                id={`santi-mencion-${i}`}
                role="option"
                aria-selected={i === marcado}
                onPointerDown={(evento) => { evento.preventDefault(); mencionar(p); }}
                className={`flex cursor-pointer items-baseline justify-between gap-3 rounded-chapa px-3 py-2.5 font-bold leading-tight ${i === marcado ? 'bg-micro text-asfalto' : 'hover:bg-cal/10'}`}
              >
                {p.name}
                <span className="shrink-0 text-sm font-semibold">{formatearPrecio(p.price)}</span>
              </li>
            ))}
          </ul>
        )}

        {foto && (
          <div className="px-3 pt-3">
            <span className="relative inline-block">
              <img src={foto.miniatura} alt="Foto lista para enviar" className="h-20 rounded-chapa object-cover" />
              <button type="button" onClick={alQuitarFoto} aria-label="Quitar la foto" className="absolute -right-2 -top-2 flex size-7 cursor-pointer items-center justify-center rounded-full bg-asfalto text-cal hover:bg-rojo"><X aria-hidden="true" className="size-4" strokeWidth={3} /></button>
            </span>
          </div>
        )}

        <textarea
          ref={area}
          rows={1}
          aria-label="Mensaje para Santi"
          placeholder={dictado.escuchando ? 'Te escucho…' : 'Escribe un mensaje...'}
          maxLength={4000}
          enterKeyHint="send"
          aria-controls={menciones.length > 0 ? 'santi-menciones' : undefined}
          aria-autocomplete="list"
          aria-activedescendant={menciones.length > 0 ? `santi-mencion-${marcado}` : undefined}
          value={texto}
          onChange={(evento) => { setTexto(evento.target.value); setCursor(evento.target.selectionStart); setMarcado(0); setDescartada(null); }}
          onSelect={(evento) => setCursor(evento.target.selectionStart)}
          onKeyDown={alTeclear}
          onPaste={alPegar}
          className="block max-h-40 w-full resize-none bg-transparent px-4 pb-1 pt-3.5 text-base font-medium leading-snug outline-none placeholder:text-humo"
        />

        <div className="flex items-center gap-0.5 p-1.5 pt-0">
          <MenuMas
            alSubirFoto={() => archivo.current.click()}
            alMencionar={() => escribir(`${texto}${texto && !texto.endsWith(' ') ? ' ' : ''}@`)}
            alArmar={() => escribir('Ármame un setup para ')}
            alVerOfertas={() => alEnviar('¿Qué hay en oferta?')}
          />
          {dictado.disponible && (
            <button type="button" onClick={dictado.alternar} aria-pressed={dictado.escuchando} aria-label="Dictar mensaje" title="Dictar" className={`${BOTON} ${dictado.escuchando ? 'escuchando bg-rojo text-cal' : 'hover:bg-asfalto/10'}`}>
              <Mic aria-hidden="true" className="size-5" strokeWidth={2.25} />
            </button>
          )}
          {hablar.puedeConversar && (
            <button type="button" onClick={hablar.empezar} className={`${BOTON} w-auto! gap-1.5 px-3 font-bold hover:bg-asfalto/10`}>
              <AudioLines aria-hidden="true" className="size-5" strokeWidth={2.25} /> Hablar
            </button>
          )}
          {ocupado ? (
            <button type="button" onClick={() => { detener(); enfocar(area); }} aria-label="Detener respuesta" title="Detener" className={`${BOTON} ml-auto bg-asfalto text-micro hover:bg-rojo hover:text-cal`}>
              <Square aria-hidden="true" className="size-4" fill="currentColor" />
            </button>
          ) : (
            <button type="submit" disabled={!texto.trim() && !foto} aria-label="Enviar mensaje" className={`${BOTON} ml-auto bg-micro hover:bg-asfalto hover:text-micro disabled:cursor-not-allowed disabled:bg-cemento disabled:text-humo`}>
              <ArrowUp aria-hidden="true" className="size-6" strokeWidth={2.75} />
            </button>
          )}
        </div>
        <input ref={archivo} type="file" accept="image/*" hidden aria-label="Foto para Santi" onChange={(evento) => { if (evento.target.files[0]) alElegirFoto(evento.target.files[0]); evento.target.value = ''; }} />
      </div>
    </form>
  );
}
