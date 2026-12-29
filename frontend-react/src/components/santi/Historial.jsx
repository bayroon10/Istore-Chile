import { useState } from 'react';
import { MessageSquarePlus, Trash2 } from 'lucide-react';
import { borrar, borrarTodo } from '../../lib/santi/charla';
import { elegir, nueva, useSanti } from '../../lib/santi/estado';

const DIA_MS = 86_400_000;

/** Hoy, Ayer, Esta semana o Antes, según el calendario de quien mira. */
function momentoDe(fecha) {
  const dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(fecha).setHours(0, 0, 0, 0)) / DIA_MS);
  if (dias <= 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  return dias < 7 ? 'Esta semana' : 'Antes';
}

/** Conversaciones guardadas en este navegador. `alElegir` se llama al abrir una. */
export default function Historial({ alElegir }) {
  const { charlas, actual, avance } = useSanti();
  // Borrar pide un segundo toque en el mismo botón.
  const [porBorrar, setPorBorrar] = useState(null);
  const conMensajes = charlas.filter(({ mensajes }) => mensajes.length > 0);
  const grupos = Object.entries(Object.groupBy?.(conMensajes, ({ fecha }) => momentoDe(fecha)) ?? { Conversaciones: conMensajes });

  const abrir = (accion) => {
    accion();
    setPorBorrar(null);
    alElegir?.();
  };

  const confirmar = (id, accion) => {
    if (porBorrar === id) accion();
    setPorBorrar(porBorrar === id ? null : id);
  };

  return (
    <nav aria-label="Conversaciones" className="asfalto sobre-oscuro flex h-full flex-col p-3">
      <button onClick={() => abrir(nueva)} className="boton boton-micro w-full shrink-0 justify-start! px-4!">
        <MessageSquarePlus aria-hidden="true" className="size-5" strokeWidth={2.5} /> Conversación nueva
      </button>

      <div className="-mx-1 mt-4 min-h-0 flex-1 space-y-5 overflow-y-auto px-1">
        {conMensajes.length === 0 && <p className="px-3 font-medium leading-snug text-[#cfc9bb]">Aquí van a quedar tus conversaciones. Se guardan solo en este navegador.</p>}
        {grupos.map(([momento, lista]) => (
          <section key={momento} aria-label={momento}>
            <h3 className="px-3 pb-1 text-sm font-bold text-micro">{momento}</h3>
            <ul>
              {lista.map(({ id, titulo }) => (
                <li key={id} className={`group flex items-center rounded-chapa ${id === actual ? 'bg-cal/15' : 'hover:bg-cal/8'}`}>
                  <button onClick={() => abrir(() => elegir(id))} aria-current={id === actual || undefined} className="min-h-11 min-w-0 flex-1 cursor-pointer truncate rounded-chapa px-3 text-left font-semibold">
                    {avance?.charla === id && <span className="mr-2 inline-block size-2.5 rounded-full bg-micro motion-safe:animate-pulse" />}
                    {titulo}
                  </button>
                  <button
                    onClick={() => confirmar(id, () => borrar(id))}
                    onBlur={() => setPorBorrar(null)}
                    aria-label={porBorrar === id ? `Confirmar: borrar «${titulo}»` : `Borrar «${titulo}»`}
                    className={`flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-chapa px-3 text-sm font-bold transition-colors ${porBorrar === id ? 'bg-rojo text-cal' : 'text-[#cfc9bb] hover:text-cal focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0'}`}
                  >
                    {porBorrar === id ? 'Borrar' : <Trash2 aria-hidden="true" className="size-4.5" strokeWidth={2.25} />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {conMensajes.length > 1 && (
        <button onClick={() => confirmar('todo', borrarTodo)} onBlur={() => setPorBorrar(null)} className={`mt-3 min-h-11 shrink-0 cursor-pointer rounded-chapa px-3 text-left font-bold transition-colors ${porBorrar === 'todo' ? 'bg-rojo text-cal' : 'text-[#cfc9bb] hover:bg-cal/8 hover:text-cal'}`}>
          {porBorrar === 'todo' ? 'Toca otra vez para borrar todo' : 'Borrar todas'}
        </button>
      )}
    </nav>
  );
}
