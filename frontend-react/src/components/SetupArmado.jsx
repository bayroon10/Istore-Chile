import useAgregarVarios from '../hooks/useAgregarVarios';
import { formatearPrecio } from '../lib/formato';
import MiniProducto from './MiniProducto';

/** Conjunto que propone Santi, con un botón para llevarlo completo. */
export default function SetupArmado({ setup, alAbrirProducto, alAgregar }) {
  const { estado, error, faltanAlgunos, agregar } = useAgregarVarios(setup.productos, alAgregar);

  return (
    <div className="boleto px-4 py-6">
      <div className="space-y-2">
        {setup.productos.map((p) => <MiniProducto key={p.id} producto={p} onClick={alAbrirProducto} />)}
      </div>
      <p className="mt-3 flex items-baseline justify-between border-t-2 border-dashed border-asfalto pt-3">
        <span className="font-bold">Total</span>
        <span className="letrero text-3xl">{formatearPrecio(setup.total)}</span>
      </p>
      <button onClick={agregar} disabled={estado === 'agregando'} className="boton boton-negro mt-3 w-full">
        {{ listo: faltanAlgunos ? 'Agregar los que faltan' : 'Agregar todo a la bolsa', agregando: 'Agregando…', agregado: '✓ Agregado. Agregar otra vez' }[estado]}
      </button>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-rojo">{error}</p>}
      <p className="mt-2 text-xs text-humo">Calculado con los precios del catálogo. La bolsa confirma el valor y el stock.</p>
    </div>
  );
}
