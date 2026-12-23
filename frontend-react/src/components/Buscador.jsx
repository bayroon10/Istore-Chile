import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Search } from 'lucide-react';
import { buscarEnFrase, filtrarCopia } from '../lib/catalogo';
import { abrirSanti } from '../lib/santi';
import MiniProducto from './MiniProducto';

const MAXIMO = 5;

function buscar(texto) {
  const porNombre = filtrarCopia({ busqueda: texto });
  const porFrase = buscarEnFrase(texto, { maximo: MAXIMO });
  return [...new Set([...porNombre, ...porFrase])].slice(0, MAXIMO);
}

/** Buscador de todo el sitio. Se abre con Ctrl + K, o ⌘ + K en Mac. */
export default function Buscador({ abierto, alCerrar, alAbrir }) {
  const dialogo = useRef(null);
  const [texto, setTexto] = useState('');
  const [activo, setActivo] = useState(0);
  const navegar = useNavigate();
  const consulta = texto.trim();
  const resultados = consulta ? buscar(consulta) : [];

  useEffect(() => {
    const atajo = (evento) => {
      if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'k') {
        evento.preventDefault();
        alAbrir();
      }
    };
    window.addEventListener('keydown', atajo);
    return () => window.removeEventListener('keydown', atajo);
  }, [alAbrir]);

  useEffect(() => {
    if (abierto && !dialogo.current.open) dialogo.current.showModal();
    if (!abierto && dialogo.current.open) dialogo.current.close();
  }, [abierto]);

  const cerrar = () => {
    setTexto('');
    setActivo(0);
    alCerrar();
  };

  const preguntar = () => {
    abrirSanti(consulta);
    cerrar();
  };

  // La última opción siempre es preguntarle a Santi.
  const elegir = (evento) => {
    evento.preventDefault();
    if (!consulta) return;
    if (activo < resultados.length) {
      navegar(`/producto/${resultados[activo].slug}`);
      cerrar();
    } else {
      preguntar();
    }
  };

  const mover = (evento) => {
    const paso = { ArrowDown: 1, ArrowUp: -1 }[evento.key];
    if (!paso || !consulta) return;
    evento.preventDefault();
    const total = resultados.length + 1;
    setActivo((actual) => (actual + paso + total) % total);
  };

  return (
    <dialog
      ref={dialogo}
      aria-label="Buscar en la tienda"
      onClose={cerrar}
      onClick={(evento) => evento.target === dialogo.current && cerrar()}
      className="m-auto mt-[12dvh] w-[calc(100%-2rem)] max-w-xl rounded-3xl border border-white/15 bg-[#0d0f14] p-0 text-white shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <form onSubmit={elegir}>
        <label className="flex items-center gap-3 border-b border-white/10 px-5">
          <Search aria-hidden="true" className="h-5 w-5 shrink-0 text-gray-400" />
          <input
            type="text"
            aria-label="Buscar en toda la tienda"
            placeholder="Busca un producto o pregunta algo"
            value={texto}
            onChange={(evento) => { setTexto(evento.target.value); setActivo(0); }}
            onKeyDown={mover}
            className="h-16 w-full bg-transparent text-base outline-none placeholder:text-gray-500"
          />
        </label>
      </form>

      <div className="space-y-2 p-3">
        {!consulta && <p className="px-3 py-6 text-center text-sm text-gray-400">Prueba con «teclado», «Sony» o «monitor hasta 700 mil».</p>}
        {resultados.map((p, i) => (
          <MiniProducto key={p.id} producto={p} onClick={cerrar} className={i === activo ? 'border-urban-blue bg-urban-blue/15' : ''} />
        ))}
        {consulta && (
          <button
            type="button"
            onClick={preguntar}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-4 text-left text-sm font-bold transition-colors hover:border-urban-blue ${activo === resultados.length ? 'border-urban-blue bg-urban-blue/15' : 'border-white/10'}`}
          >
            <Bot aria-hidden="true" className="h-5 w-5 shrink-0 text-blue-400" />
            <span className="min-w-0 truncate">Preguntarle a Santi: «{consulta}»</span>
          </button>
        )}
      </div>
    </dialog>
  );
}
