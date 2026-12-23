import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Send, X } from 'lucide-react';
import api from '../lib/api';
import { buscarEnFrase, productosNombrados } from '../lib/catalogo';
import { formatearPrecio } from '../lib/formato';
import ProductoImagen from './ProductoImagen';

const SALUDO = { role: 'bot', text: '¡Hola! Soy Santi, el asistente de iStore. Cuéntame qué buscas o cuánto quieres gastar.' };
const SUGERENCIAS = ['Audífonos para viajar', 'Un notebook para diseño', 'Un mouse por menos de 150 mil'];
const ESPERA_MAXIMA_MS = 30000;
const MENSAJES_DE_CONTEXTO = 10;

const vencer = (ms) => new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('Santi tardó demasiado.')), ms));

/** Respuesta sin IA: busca en la copia del catálogo y lo dice claramente. */
function responderSinIA(pregunta) {
  const productos = buscarEnFrase(pregunta);
  return {
    role: 'bot',
    sinIA: true,
    productos,
    text: productos.length > 0
      ? 'Ahora no puedo conectarme con la IA, pero busqué en el catálogo y encontré esto. Abre el producto para ver el stock al día.'
      : 'Ahora no puedo conectarme con la IA, pero sí puedo buscar en el catálogo. Dime un producto, una marca o un precio máximo.',
  };
}

function ProductoEnChat({ producto, alAbrir }) {
  return (
    <Link
      to={`/producto/${producto.slug}`}
      onClick={alAbrir}
      className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/40 p-2 pr-4 transition-colors hover:border-urban-blue"
    >
      <span className="flex h-14 w-16 shrink-0 items-center justify-center">
        <ProductoImagen src={producto.primary_image_url} nombre={producto.name} categoria={producto.category?.name} className="max-h-full max-w-full object-contain" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold text-white">{producto.name}</span>
        <span className="block text-sm text-gray-400">{formatearPrecio(producto.price)}</span>
      </span>
    </Link>
  );
}

export default function ChatAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([SALUDO]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  // La portada abre el chat con este evento.
  useEffect(() => {
    const abrir = () => setIsOpen(true);
    window.addEventListener('santi:abrir', abrir);
    return () => window.removeEventListener('santi:abrir', abrir);
  }, []);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, loading, isOpen]);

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

    let respuesta;
    try {
      const { reply, result_type: tipo } = await Promise.race([api.post('/chatbot', { message: pregunta, history }), vencer(ESPERA_MAXIMA_MS)]);
      respuesta = reply && tipo !== 'SAFE_RETRY'
        ? { role: 'bot', text: reply, conIA: true, productos: productosNombrados(reply) }
        : responderSinIA(pregunta);
    } catch {
      respuesta = responderSinIA(pregunta);
    }

    setMessages((previos) => [
      ...previos.slice(0, -1),
      { ...previos.at(-1), conIA: respuesta.conIA },
      respuesta,
    ]);
    setLoading(false);
  };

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
      className="fixed inset-x-3 bottom-3 z-[90] flex h-[75dvh] max-h-[600px] flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0d0f14] shadow-2xl sm:inset-x-auto sm:bottom-8 sm:right-8 sm:w-[400px]"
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
            {msg.productos?.map((p) => <ProductoEnChat key={p.id} producto={p} alAbrir={alAbrirProducto} />)}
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

      <form onSubmit={(e) => { e.preventDefault(); enviar(input); }} className="flex gap-2 border-t border-white/10 p-4">
        <input
          ref={inputRef}
          type="text"
          aria-label="Mensaje para Santi"
          placeholder="Escribe un mensaje..."
          maxLength={500}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="h-12 min-w-0 flex-1 rounded-full border border-white/10 bg-black/40 px-5 text-base text-white outline-none transition-colors focus:border-urban-blue sm:text-sm"
        />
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
