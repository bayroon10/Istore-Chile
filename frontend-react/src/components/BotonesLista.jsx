import { Heart, Scale } from 'lucide-react';
import { MAXIMO_COMPARAR, useComparados, useFavoritos } from '../hooks/useLista';

const BASE = 'flex size-11 cursor-pointer items-center justify-center rounded-full transition-[background-color,color,scale] active:scale-90 disabled:cursor-not-allowed disabled:opacity-50';
const APAGADO = 'bg-asfalto-3 text-cal hover:bg-humo';

/** Botones para guardar un producto en favoritos y para sumarlo al comparador. */
export default function BotonesLista({ producto, className = '' }) {
  const favoritos = useFavoritos();
  const comparados = useComparados();
  const favorito = favoritos.tiene(producto.slug);
  const comparado = comparados.tiene(producto.slug);
  const sinCupo = comparados.llena && !comparado;

  return (
    <div className={`flex gap-1.5 ${className}`}>
      <button
        type="button"
        aria-pressed={favorito}
        aria-label={`Guardar ${producto.name} en favoritos`}
        onClick={() => favoritos.alternar(producto.slug)}
        className={`${BASE} ${favorito ? 'bg-cal text-[#d4213d]' : APAGADO}`}
      >
        <Heart aria-hidden="true" className="size-5" fill={favorito ? 'currentColor' : 'none'} />
      </button>
      <button
        type="button"
        aria-pressed={comparado}
        aria-label={`Comparar ${producto.name}`}
        title={sinCupo ? `Puedes comparar hasta ${MAXIMO_COMPARAR} productos` : undefined}
        disabled={sinCupo}
        onClick={() => comparados.alternar(producto.slug)}
        className={`${BASE} ${comparado ? 'bg-micro text-asfalto' : APAGADO}`}
      >
        <Scale aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}
