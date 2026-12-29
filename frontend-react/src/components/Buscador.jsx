import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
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

  // Escucha desde que la tienda aparece. Con useEffect, en un equipo lento podía tardar un segundo más.
  useLayoutEffect(() => {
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
  }, [abierto]);

  // Se cierra antes de ir a otra parte: mientras está abierto, el teclado no puede salir de aquí.
  const cerrar = () => dialogo.current.close();

  const alCerrarse = () => {
    setTexto('');
    setActivo(0);
    alCerrar();
  };

  const preguntar = () => {
    cerrar();
    abrirSanti(consulta);
  };

  // La última opción siempre es preguntarle a Santi.
  const elegir = (evento) => {
    evento.preventDefault();
    if (!consulta) return;
    if (activo < resultados.length) {
      cerrar();
      navegar(`/producto/${resultados[activo].slug}`);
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
      onClose={alCerrarse}
      onClick={(evento) => evento.target === dialogo.current && cerrar()}
      className="m-auto mt-[10dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-hidden rounded-[10px] bg-cemento p-0 text-asfalto backdrop:bg-asfalto/75"
    >
      <form onSubmit={elegir}>
        <label className="flex items-center gap-3 bg-micro px-5">
          <Search aria-hidden="true" className="size-6 shrink-0" strokeWidth={2.5} />
          <input
            type="text"
            aria-label="Buscar en toda la tienda"
            placeholder="Busca un producto o pregunta algo"
            value={texto}
            onChange={(evento) => { setTexto(evento.target.value); setActivo(0); }}
            onKeyDown={mover}
            className="h-18 w-full bg-transparent text-xl font-semibold outline-none placeholder:text-asfalto/70"
          />
        </label>
      </form>

      {/* Con las flechas el foco sigue en el campo, así que el lector de pantalla se entera por aquí de cuál está marcado. */}
      <p role="status" className="sr-only">{consulta && `${resultados[activo]?.name ?? 'Preguntarle a Santi'}, ${activo + 1} de ${resultados.length + 1}`}</p>
      <div className="space-y-2 p-3">
        {!consulta && <p className="px-3 py-8 text-center font-medium text-humo">Prueba con «teclado», «Sony» o «monitor hasta 700 mil».</p>}
        {resultados.map((p, i) => (
          <MiniProducto key={p.id} producto={p} onClick={cerrar} className={i === activo ? 'shadow-[inset_0_0_0_3px_var(--color-asfalto)]!' : ''} />
        ))}
        {consulta && (
          <button
            type="button"
            onClick={preguntar}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-chapa bg-turquesa p-2.5 text-left font-bold text-cal ${activo === resultados.length ? 'shadow-[inset_0_0_0_3px_var(--color-asfalto)]' : ''}`}
          >
            <img src="/calle/santi-atento-192.webp" alt="" className="size-12 shrink-0 rounded-full object-cover" />
            <span className="min-w-0 truncate">Preguntarle a Santi: «{consulta}»</span>
          </button>
        )}
      </div>
    </dialog>
  );
}
