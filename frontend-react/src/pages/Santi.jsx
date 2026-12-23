import { useMemo, useRef } from 'react';
import { MessagesSquare, ShoppingBasket, X } from 'lucide-react';
import Cabecera from '../components/santi/Cabecera';
import Conversacion from '../components/santi/Conversacion';
import Historial from '../components/santi/Historial';
import TuLista from '../components/santi/TuLista';
import useMedia from '../hooks/useMedia';
import useTituloPagina from '../hooks/useTituloPagina';
import { mensajesDe, useSanti } from '../lib/santi/estado';

const BOTON = 'flex h-11 cursor-pointer items-center gap-2 rounded-chapa bg-asfalto/70 px-3 font-bold transition-colors hover:bg-asfalto';

/** Panel lateral para pantallas chicas. */
function Cajon({ referencia, lado, nombre, children }) {
  return (
    <dialog
      ref={referencia}
      aria-label={nombre}
      onClick={(evento) => evento.target === evento.currentTarget && evento.currentTarget.close()}
      className={`cajon m-0 h-dvh max-h-none w-[min(22rem,88vw)] max-w-none p-0 backdrop:bg-asfalto/70 ${lado === 'derecha' ? 'ml-auto' : ''}`}
    >
      <div className={`relative h-full ${lado === 'derecha' ? '' : '[&_nav>button:first-child]:w-[calc(100%-3.25rem)]'}`}>
        {children}
        <button onClick={() => referencia.current.close()} aria-label="Cerrar" className={`absolute top-3 flex size-11 cursor-pointer items-center justify-center rounded-chapa ${lado === 'derecha' ? 'right-2 hover:bg-asfalto/10' : 'right-3 bg-asfalto text-cal'}`}><X aria-hidden="true" className="size-6" strokeWidth={2.5} /></button>
      </div>
    </dialog>
  );
}

/** Santi a pantalla completa: conversaciones guardadas, charla y los productos que van saliendo. */
export default function Santi() {
  useTituloPagina('Conversar con Santi');
  const santi = useSanti();
  const mensajes = mensajesDe(santi);
  const slugs = useMemo(() => [...new Set(mensajes.flatMap((m) => [...(m.productos ?? []), ...(m.tabla ?? []), ...(m.setup?.productos ?? [])]).reverse())], [mensajes]);
  const cabeHistorial = useMedia('(min-width: 64rem)');
  const cabeLista = useMedia('(min-width: 80rem)');
  const historial = useRef(null);
  const lista = useRef(null);

  return (
    <div className="flex h-[calc(100dvh-var(--barra))] overflow-hidden">
      {cabeHistorial && <div className="w-72 shrink-0"><Historial /></div>}

      <section aria-label="Chat con Santi" className="flex min-w-0 flex-1 flex-col">
        <Cabecera amplia>
          {!cabeHistorial && <button onClick={() => historial.current.showModal()} aria-label="Conversaciones" className={BOTON}><MessagesSquare aria-hidden="true" className="size-5" strokeWidth={2.5} /><span className="max-sm:hidden">Conversaciones</span></button>}
          {!cabeLista && slugs.length > 0 && <button onClick={() => lista.current.showModal()} className={`${BOTON} ml-1.5`}><ShoppingBasket aria-hidden="true" className="size-5" strokeWidth={2.5} /><span className="sr-only">Productos de esta conversación:</span> {slugs.length}</button>}
        </Cabecera>
        <Conversacion amplia />
      </section>

      {cabeLista && slugs.length > 0 && <div className="w-80 shrink-0 border-l-4 border-asfalto"><TuLista key={santi.actual} slugs={slugs} /></div>}

      {!cabeHistorial && <Cajon referencia={historial} nombre="Conversaciones"><Historial alElegir={() => historial.current.close()} /></Cajon>}
      {!cabeLista && slugs.length > 0 && <Cajon referencia={lista} lado="derecha" nombre="Productos"><TuLista key={santi.actual} slugs={slugs} alAbrir={() => lista.current.close()} /></Cajon>}
    </div>
  );
}
