import { memo, useState } from 'react';
import { ArrowRight, Check, Copy, Pencil, RotateCw, Square, Volume2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { productosDeCopia } from '../../lib/catalogo';
import { preguntarDeNuevo } from '../../lib/santi/charla';
import SetupArmado from '../SetupArmado';
import Markdown from './Markdown';
import Pasos from './Pasos';
import ProductosEnCharla from './ProductosEnCharla';
import Propuesta from './Propuesta';
import TablaComparar from './TablaComparar';

const ICONO = { 'aria-hidden': true, className: 'size-[1.125rem]', strokeWidth: 2.25 };
const ACCION = 'flex size-10 cursor-pointer items-center justify-center rounded-chapa text-humo transition-colors hover:bg-asfalto/10 hover:text-asfalto';

function Pregunta({ mensaje, ocupado, viendo }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(mensaje.texto);

  const guardar = (evento) => {
    evento.preventDefault();
    if (!texto.trim()) return;
    setEditando(false);
    preguntarDeNuevo(mensaje.id, { texto, viendo });
  };

  if (editando) {
    return (
      <form onSubmit={guardar} className="rounded-[10px] bg-micro p-2.5">
        <textarea
          autoFocus
          aria-label="Corregir la pregunta"
          rows={3}
          value={texto}
          onChange={(evento) => setTexto(evento.target.value)}
          onKeyDown={(evento) => {
            if (evento.key === 'Enter' && !evento.shiftKey) guardar(evento);
            if (evento.key === 'Escape') { evento.stopPropagation(); setEditando(false); }
          }}
          className="w-full resize-none rounded-chapa bg-cal px-3 py-2.5 font-medium outline-none"
        />
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" onClick={() => setEditando(false)} className="boton min-h-10! px-3! py-1.5! hover:bg-asfalto/10">Cancelar</button>
          <button className="boton boton-negro min-h-10! px-3! py-1.5!">Preguntar</button>
        </div>
      </form>
    );
  }

  return (
    <div className="group flex items-end justify-end gap-1">
      {!ocupado && mensaje.texto && (
        <button onClick={() => { setTexto(mensaje.texto); setEditando(true); }} aria-label="Corregir la pregunta" title="Corregir" className={`${ACCION} shrink-0 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100`}>
          <Pencil {...ICONO} />
        </button>
      )}
      <div className="max-w-[86%] overflow-hidden rounded-[10px] rounded-br-none bg-micro">
        {mensaje.foto && <img src={mensaje.foto} alt="La foto que enviaste" className="max-h-52 w-full object-cover" />}
        {mensaje.texto && <p className="whitespace-pre-wrap break-words px-3.5 py-2.5 font-semibold leading-snug">{mensaje.texto}</p>}
      </div>
    </div>
  );
}

function Respuesta({ mensaje, pregunta, lectura, viendo, alAbrirProducto, alAgregar, puedeRepetir }) {
  const [copiada, setCopiada] = useState(false);
  const { texto, pasos, productos, tabla, setup, enlace, fuente, borrador, local, detenida } = mensaje;
  const stock = Object.fromEntries((pasos ?? []).flatMap((paso) => paso.productos ?? []).map((p) => [p.slug, p.stock]));
  const leyendo = lectura.leyendo === mensaje.id;

  const copiar = async () => {
    await navigator.clipboard.writeText(texto.replace(/\*\*/g, ''));
    setCopiada(true);
    setTimeout(() => setCopiada(false), 1500);
  };

  return (
    <div className="space-y-3.5">
      {pasos?.length > 0 && <Pasos pasos={pasos} />}
      {texto && <Markdown texto={texto} />}
      {productos?.length > 0 && <ProductosEnCharla slugs={productos} stock={stock} alAbrir={alAbrirProducto} />}
      {tabla?.length > 1 && <TablaComparar slugs={tabla} stock={stock} alAbrir={alAbrirProducto} />}
      {setup && <SetupArmado setup={{ productos: productosDeCopia(setup.productos), total: setup.total }} alAbrirProducto={alAbrirProducto} alAgregar={alAgregar} />}
      {borrador?.items && <Propuesta borrador={borrador} alAgregar={alAgregar} />}
      {enlace && <Link to={enlace[0]} onClick={alAbrirProducto} className="boton boton-negro">{enlace[1]} <ArrowRight aria-hidden="true" className="size-[1.125rem]" /></Link>}

      <div className="flex flex-wrap items-center gap-x-1 text-sm font-medium text-humo">
        {texto && (
          <span className="-ml-2.5 flex">
            <button onClick={copiar} aria-label="Copiar respuesta" title="Copiar" className={ACCION}>{copiada ? <Check {...ICONO} /> : <Copy {...ICONO} />}</button>
            {lectura.disponible && (
              <button onClick={() => lectura.alternar(mensaje)} aria-label={leyendo ? 'Dejar de leer' : 'Leer en voz alta'} title={leyendo ? 'Dejar de leer' : 'Leer en voz alta'} className={ACCION}>
                {leyendo ? <Square {...ICONO} fill="currentColor" /> : <Volume2 {...ICONO} />}
              </button>
            )}
            {puedeRepetir && (
              <button onClick={() => preguntarDeNuevo(pregunta.id, { viendo })} aria-label="Pedir otra respuesta" title="Otra respuesta" className={ACCION}><RotateCw {...ICONO} /></button>
            )}
          </span>
        )}
        {detenida && <p>Detuviste la respuesta</p>}
        {local && <p>Respuesta automática, sin IA</p>}
        {fuente && <p>Fuente: <a href={fuente.url} target="_blank" rel="noreferrer" className="font-bold text-asfalto underline underline-offset-2">{fuente.nombre}</a></p>}
      </div>
    </div>
  );
}

/** Una pregunta con su respuesta. */
export default memo(function Turno({ pregunta, respuesta, children, ocupado, ...resto }) {
  return (
    <div className="turno space-y-5">
      {pregunta && <Pregunta mensaje={pregunta} ocupado={ocupado} viendo={resto.viendo} />}
      {respuesta && <Respuesta mensaje={respuesta} pregunta={pregunta} puedeRepetir={!ocupado && Boolean(pregunta)} {...resto} />}
      {children}
    </div>
  );
});
