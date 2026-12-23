import useAgregarVarios from '../../hooks/useAgregarVarios';
import { productosNombrados } from '../../lib/catalogo';
import { formatearPrecio } from '../../lib/formato';

/** Propuesta de pedido que Santi dejó en la cuenta de quien inició sesión. No cobra ni reserva nada. */
export default function Propuesta({ borrador, alAgregar }) {
  const productos = borrador.items.flatMap(({ name, quantity }) => Array(quantity).fill(productosNombrados(name, 1)[0]).filter(Boolean));
  const { estado, error, agregar } = useAgregarVarios(productos, alAgregar);

  return (
    <div className="boleto px-4 py-6">
      <p className="font-extrabold">Propuesta {borrador.order_number}</p>
      <ul className="mt-2 space-y-1">
        {borrador.items.map(({ name, quantity, subtotal_clp: subtotal }) => (
          <li key={name} className="flex justify-between gap-3 text-[0.9375rem] leading-snug">
            <span className="font-medium">{quantity} × {name}</span>
            <span className="font-bold">{formatearPrecio(subtotal)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex items-baseline justify-between border-t-2 border-dashed border-asfalto pt-3">
        <span className="font-bold">Total</span>
        <span className="letrero text-3xl">{formatearPrecio(borrador.subtotal_clp)}</span>
      </p>
      {productos.length > 0 && (
        <button onClick={agregar} disabled={estado === 'agregando'} className="boton boton-negro mt-3 w-full">
          {{ listo: 'Llevar a la bolsa', agregando: 'Agregando…', agregado: '✓ Está en tu bolsa' }[estado]}
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-rojo">{error}</p>}
      <p className="mt-2 text-sm text-humo">Es solo una propuesta: no cobra ni reserva stock.</p>
    </div>
  );
}
