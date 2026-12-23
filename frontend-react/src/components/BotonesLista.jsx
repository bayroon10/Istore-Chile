import { Heart, Scale } from 'lucide-react';
import { MAXIMO_COMPARAR, useComparados, useFavoritos } from '../hooks/useLista';

const BASE = 'flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur transition-colors disabled:cursor-not-allowed disabled:opacity-40';
const APAGADO = 'border-white/15 bg-black/50 text-gray-300 hover:border-white/50 hover:text-white';

/** Botones para guardar un producto en favoritos y para sumarlo al comparador. */
export default function BotonesLista({ producto, className = '' }) {
  const favoritos = useFavoritos();
  const comparados = useComparados();
  const favorito = favoritos.tiene(producto.slug);
  const comparado = comparados.tiene(producto.slug);
  const sinCupo = comparados.llena && !comparado;

  return (
    <div className={`flex gap-2 ${className}`}>
      <button
        type="button"
        aria-pressed={favorito}
        aria-label={`Guardar ${producto.name} en favoritos`}
        onClick={() => favoritos.alternar(producto.slug)}
        className={`${BASE} ${favorito ? 'border-rose-400/60 bg-rose-500/20 text-rose-400' : APAGADO}`}
      >
        <Heart aria-hidden="true" className="h-4 w-4" fill={favorito ? 'currentColor' : 'none'} />
      </button>
      <button
        type="button"
        aria-pressed={comparado}
        aria-label={`Comparar ${producto.name}`}
        title={sinCupo ? `Puedes comparar hasta ${MAXIMO_COMPARAR} productos` : undefined}
        disabled={sinCupo}
        onClick={() => comparados.alternar(producto.slug)}
        className={`${BASE} ${comparado ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-300' : APAGADO}`}
      >
        <Scale aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}
