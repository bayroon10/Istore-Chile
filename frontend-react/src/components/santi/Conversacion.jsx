import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import useVoz from '../../hooks/useVoz';
import { desplazar, menosMovimiento } from '../../lib/movimiento';
import { enviar, preguntarDeNuevo } from '../../lib/santi/charla';
import { mensajesDe, mirarChat, useSanti } from '../../lib/santi/estado';
import { prepararFoto } from '../../lib/santi/foto';
import { sugerencias } from '../../lib/santi/local';
import Bienvenida from './Bienvenida';
import Markdown from './Markdown';
import Turno from './Mensaje';
import Pasos from './Pasos';
import Redactor from './Redactor';

/** Junta cada pregunta con su respuesta. */
const enTurnos = (mensajes) => mensajes.reduce((turnos, mensaje) => {
  if (mensaje.de === 'santi' && turnos.at(-1) && !turnos.at(-1).respuesta) turnos.at(-1).respuesta = mensaje;
  else turnos.push({ id: mensaje.id, [mensaje.de === 'santi' ? 'respuesta' : 'pregunta']: mensaje });
  return turnos;
}, []);

/** La conversación completa: mensajes, respuesta en curso, ideas para seguir y la caja para escribir. */
export default function Conversacion({ amplia = false, viendo, alAbrirProducto, alAgregar }) {
  const santi = useSanti();
  const mensajes = mensajesDe(santi);
  const turnos = useMemo(() => enTurnos(mensajes), [mensajes]);
  const avance = santi.avance?.charla === santi.actual ? santi.avance : null;
  const ultimo = turnos.at(-1);
  const ideas = !santi.avance && ultimo?.respuesta ? sugerencias(ultimo.respuesta, ultimo.pregunta?.texto) : [];

  const caja = useRef(null);
  const fin = useRef(null);
  const yaMostrada = useRef(false);
  const [hayMasAbajo, setHayMasAbajo] = useState(false);
  const [foto, setFoto] = useState(null);
  const [avisoFoto, setAvisoFoto] = useState('');
  const [arrastrando, setArrastrando] = useState(false);
  const voz = useVoz();
  const [leyendo, setLeyendo] = useState(null);

  useEffect(() => mirarChat(), []);

  // La pregunta nueva sube hasta arriba y su respuesta se lee desde el inicio, sin que el texto se mueva.
  useLayoutEffect(() => {
    const pregunta = caja.current?.querySelector('.turno:last-of-type');
    if (!pregunta) return;
    const suave = yaMostrada.current && !menosMovimiento();
    caja.current.scrollTo({ top: pregunta.offsetTop - 16, behavior: suave ? 'smooth' : 'instant' });
    yaMostrada.current = true;
  }, [ultimo?.id]);

  useEffect(() => {
    const observador = new IntersectionObserver(([entrada]) => setHayMasAbajo(!entrada.isIntersecting), { root: caja.current, rootMargin: '0px 0px 48px 0px' });
    observador.observe(fin.current);
    return () => observador.disconnect();
  }, []);

  const preguntar = useCallback((texto) => {
    voz.callar();
    setLeyendo(null);
    setFoto(null);
    setAvisoFoto('');
    return enviar(texto, { foto, viendo });
    // `voz` se crea en cada render, pero sus funciones hacen siempre lo mismo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foto, viendo]);

  const elegirFoto = async (archivo) => {
    setAvisoFoto('');
    try {
      setFoto(await prepararFoto(archivo));
    } catch (error) {
      setAvisoFoto(error.message);
    }
  };

  const lectura = useMemo(() => ({
    disponible: voz.disponible,
    leyendo,
    alternar: ({ id, texto }) => {
      voz.callar();
      setLeyendo(leyendo === id ? null : id);
      if (leyendo !== id) voz.leer(texto, () => setLeyendo(null));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [leyendo]);

  const soltar = (evento) => {
    evento.preventDefault();
    setArrastrando(false);
    if (evento.dataTransfer.files[0]) elegirFoto(evento.dataTransfer.files[0]);
  };

  const ancho = amplia ? 'mx-auto w-full max-w-3xl' : '';
  return (
    <div
      onDragOver={(evento) => { if (evento.dataTransfer.types.includes('Files')) { evento.preventDefault(); setArrastrando(true); } }}
      onDragLeave={(evento) => !evento.currentTarget.contains(evento.relatedTarget) && setArrastrando(false)}
      onDrop={soltar}
      className="relative flex min-h-0 flex-1 flex-col bg-cemento"
    >
      <div ref={caja} className="charla relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-5">
        {turnos.length === 0 && <div className="py-5 sm:py-6"><Bienvenida viendo={viendo} amplia={amplia} alElegir={preguntar} /></div>}

        <div role="log" aria-label="Conversación" aria-busy={Boolean(avance)} className={`${ancho} ${turnos.length > 0 ? 'space-y-8 py-4' : ''}`}>
          {turnos.map(({ id, pregunta, respuesta }) => (
            <Turno key={id} pregunta={pregunta} respuesta={respuesta} ocupado={Boolean(santi.avance)} lectura={lectura} viendo={viendo} alAbrirProducto={alAbrirProducto} alAgregar={alAgregar}>
              {id === ultimo.id && avance && (
                <div className="space-y-4">
                  {avance.pasos.length > 0 && <Pasos enVivo pasos={avance.pasos.filter(Boolean)} />}
                  {avance.texto ? <Markdown enVivo texto={avance.texto} /> : <span className="calle-viva"><span className="sr-only">Santi está pensando</span></span>}
                </div>
              )}
              {pregunta && !respuesta && !(id === ultimo.id && avance) && (
                <p className="font-medium text-humo">
                  Esta pregunta quedó sin respuesta. <button onClick={() => preguntarDeNuevo(pregunta.id, { viendo })} className="cursor-pointer font-bold text-asfalto underline underline-offset-4">Preguntar otra vez</button>
                </p>
              )}
              {id === ultimo.id && ideas.length > 0 && (
                <ul aria-label="Para seguir" className="flex flex-col items-start gap-1.5">
                  {ideas.map((idea) => (
                    <li key={idea} className="max-w-full">
                      <button onClick={() => preguntar(idea)} className="min-h-11 cursor-pointer rounded-chapa px-3.5 py-2 text-left font-bold leading-snug shadow-[inset_0_0_0_2px_var(--color-asfalto)] transition-colors hover:bg-asfalto hover:text-micro">{idea}</button>
                    </li>
                  ))}
                </ul>
              )}
            </Turno>
          ))}
        </div>
        <div ref={fin} />
      </div>

      {hayMasAbajo && turnos.length > 0 && (
        // A la derecha, para no tapar el texto de «Agregar todo a la bolsa».
        <div className="pointer-events-none absolute inset-x-0 bottom-36 px-3 sm:px-4">
          <div className={`flex justify-end ${ancho}`}>
            <button onClick={() => caja.current.scrollTo({ top: caja.current.scrollHeight, behavior: desplazar() })} aria-label="Ir al final" className="pointer-events-auto flex size-11 cursor-pointer items-center justify-center rounded-full bg-asfalto text-micro ring-4 ring-cemento hover:bg-micro hover:text-asfalto">
              <ArrowDown aria-hidden="true" className="size-5" strokeWidth={2.75} />
            </button>
          </div>
        </div>
      )}

      <div className={santi.modoVoz ? '' : `px-3 pb-2 sm:px-4 ${amplia ? 'sm:pb-4' : ''}`}>
        <div className={santi.modoVoz ? '' : ancho}>
          <Redactor voz={voz} foto={foto} avisoFoto={avisoFoto} alElegirFoto={elegirFoto} alQuitarFoto={() => setFoto(null)} alEnviar={preguntar} ocupado={Boolean(santi.avance)} />
          {!santi.modoVoz && <p className="px-1 pt-1.5 text-center text-[0.8125rem] font-medium leading-snug text-humo">Puede equivocarse. No le escribas claves ni tarjetas.</p>}
        </div>
      </div>

      {arrastrando && <p className="pointer-events-none absolute inset-2 z-20 flex items-center justify-center rounded-[10px] border-4 border-dashed border-asfalto bg-micro text-center"><span className="letrero text-5xl">Suelta la foto</span></p>}
    </div>
  );
}
