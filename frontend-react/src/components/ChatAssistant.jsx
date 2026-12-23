import { useState, useRef, useEffect } from 'react';
import { Bot, Mic, Send, X } from 'lucide-react';
import api from '../lib/api';
import useDictado from '../hooks/useDictado';
import { productosNombrados } from '../lib/catalogo';
import { alAbrirSanti } from '../lib/santi';
import { responderAlInstante, responderSinIA } from '../lib/santiLocal';
import MiniProducto from './MiniProducto';

const SALUDO = { role: 'bot', text: '¡Hola! Soy Santi, el asistente de iStore. Cuéntame qué buscas o cuánto quieres gastar.' };
const SUGERENCIAS = ['Audífonos para viajar', 'Un mouse por menos de 150 mil', 'Compara la RTX 4090 con la 4070'];
const ESPERA_MAXIMA_MS = 20000;
// Si la IA falla, las preguntas siguientes se responden al tiro durante este rato.
const PAUSA_SIN_IA_MS = 60000;
const MENSAJES_DE_CONTEXTO = 10;

const vencer = (ms) => new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('Santi tardó demasiado.')), ms));

export default function ChatAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([SALUDO]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const sinIAHasta = useRef(0);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, loading, isOpen]);

  const responder = async (pregunta, history) => {
    if (Date.now() >= sinIAHasta.current) {
      try {
        const { reply, result_type: tipo } = await Promise.race([api.post('/chatbot', { message: pregunta, history }), vencer(ESPERA_MAXIMA_MS)]);
        if (reply && tipo !== 'SAFE_RETRY') return { text: reply, conIA: true, productos: productosNombrados(reply) };
      } catch {
        // Se responde sin la IA, igual que cuando el servidor pide reintentar.
      }
      sinIAHasta.current = Date.now() + PAUSA_SIN_IA_MS;
    }
    const anteriores = messages.filter(({ role }) => role === 'user').map(({ text }) => text);
    return { ...await responderSinIA(pregunta, anteriores), sinIA: true };
  };

  const enviar = async (texto) => {
    const pregunta = texto.trim();
    if (!pregunta || loading) return;

    // Solo viajan los intercambios que respondió la IA, sin el saludo ni las búsquedas locales.
    const history = messages
      .filter((mensaje) => mensaje.conIA)
      .slice(-MENSAJES_DE_CONTEXTO)
      .map(({ role, text }) => ({ role, text: text.slice(0, 2000) }));

    setMessages((previos) => [...previos, { role: 'user', text: pregunta }]);
    setInput('');
    setLoading(true);

    const respuesta = responderAlInstante(pregunta) ?? await responder(pregunta, history);

    setMessages((previos) => [
      ...previos.slice(0, -1),
      { ...previos.at(-1), conIA: respuesta.conIA },
      { role: 'bot', ...respuesta },
    ]);
    setLoading(false);
  };

  // Otras partes del sitio abren el chat, a veces con una pregunta lista.
  useEffect(() => alAbrirSanti((pregunta) => {
    setIsOpen(true);
    if (pregunta) enviar(pregunta);
  }));

  const dictado = useDictado((texto) => setInput(texto.slice(0, 500)));

  // En el celular el chat tapa la página, así que se cierra al abrir un producto.
  const alAbrirProducto = () => {
    if (window.matchMedia('(max-width: 640px)').matches) setIsOpen(false);
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        aria-label="Abrir asistente de compras Santi"
        className="fixed bottom-4 right-4 z-[90] flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-urban-blue text-white shadow-neon-blue transition-transform hover:scale-110 sm:bottom-8 sm:right-8"
      >
        <Bot aria-hidden="true" className="h-7 w-7" />
      </button>
    );
  }

  return (
    <section
      aria-label="Chat con Santi"
      onKeyDown={(e) => e.key === 'Escape' && setIsOpen(false)}
      className="fixed inset-x-3 bottom-3 z-[90] flex h-[75dvh] max-h-[600px] flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0d0f14]/95 backdrop-blur-xl shadow-2xl sm:inset-x-auto sm:bottom-8 sm:right-8 sm:w-[400px]"
    >
      <header className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-urban-blue"><Bot aria-hidden="true" className="h-5 w-5" /></span>
        <div className="flex-1">
          <h2 className="font-black leading-tight">Santi</h2>
          <p className="text-xs text-gray-400">Asistente con IA. Puede equivocarse.</p>
        </div>
        <button onClick={() => setIsOpen(false)} aria-label="Cerrar asistente de chat" className="cursor-pointer rounded-full p-2 text-gray-400 transition-colors hover:bg-white/10 hover:text-white">
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </header>

      <div ref={scrollRef} role="log" className="flex-1 space-y-4 overflow-y-auto p-5">
        {messages.map((msg, i) => (
          <div key={i} className={msg.role === 'user' ? 'ml-auto w-fit max-w-[85%]' : 'max-w-[92%] space-y-2'}>
            <p className={`w-fit whitespace-pre-line break-words rounded-2xl px-4 py-3 text-sm leading-relaxed ${msg.role === 'user' ? 'rounded-tr-sm bg-urban-blue text-white' : 'rounded-tl-sm bg-white/10 text-gray-100'}`}>
              {msg.text}
            </p>
            {msg.productos?.map((p) => <MiniProducto key={p.id} producto={p} onClick={alAbrirProducto} />)}
            {msg.sinIA && <p className="px-1 text-xs text-gray-400">Respuesta automática, sin IA</p>}
          </div>
        ))}

        {messages.length === 1 && (
          <div className="flex flex-col items-start gap-2">
            {SUGERENCIAS.map((sugerencia) => (
              <button key={sugerencia} onClick={() => enviar(sugerencia)} className="cursor-pointer rounded-full border border-urban-blue/50 px-4 py-2 text-left text-sm text-blue-300 transition-colors hover:bg-urban-blue hover:text-white">
                {sugerencia}
              </button>
            ))}
          </div>
        )}

        {loading && (
          <p role="status" className="flex w-fit items-center gap-1.5 rounded-2xl bg-white/10 px-4 py-4">
            <span className="sr-only">Santi está escribiendo</span>
            {[0, 150, 300].map((demora) => (
              <span key={demora} style={{ animationDelay: `${demora}ms` }} className="h-1.5 w-1.5 rounded-full bg-gray-300 motion-safe:animate-bounce" />
            ))}
          </p>
        )}
      </div>

      {dictado.error && <p role="alert" className="px-5 pb-2 text-xs text-amber-300">{dictado.error}</p>}

      <form onSubmit={(e) => { e.preventDefault(); enviar(input); }} className="flex gap-2 border-t border-white/10 p-4">
        <input
          ref={inputRef}
          type="text"
          aria-label="Mensaje para Santi"
          placeholder={dictado.escuchando ? 'Te escucho…' : 'Escribe un mensaje...'}
          maxLength={500}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="h-12 min-w-0 flex-1 rounded-full border border-white/10 bg-black/40 px-5 text-base text-white outline-none transition-colors focus:border-urban-blue sm:text-sm"
        />
        {dictado.disponible && (
          <button
            type="button"
            onClick={dictado.alternar}
            aria-pressed={dictado.escuchando}
            aria-label="Dictar mensaje"
            className={`flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${dictado.escuchando ? 'border-rose-400 bg-rose-500/20 text-rose-300 motion-safe:animate-pulse' : 'border-white/10 text-gray-300 hover:border-white/40'}`}
          >
            <Mic aria-hidden="true" className="h-5 w-5" />
          </button>
        )}
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Enviar mensaje"
          className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-urban-blue text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send aria-hidden="true" className="h-5 w-5" />
        </button>
      </form>
    </section>
  );
}
