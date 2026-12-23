import { useState } from 'react';
import { useCart } from '../contexts/CartContext';
import { formatearPrecio } from '../lib/formato';
import MiniProducto from './MiniProducto';

/** Conjunto que propone Santi, con un botón para llevarlo completo. */
export default function SetupArmado({ setup, alAbrirProducto, alAgregar }) {
  const { addItem, abrirCarrito } = useCart();
  const [estado, setEstado] = useState('listo');
  const [error, setError] = useState('');
  // Si algo falla a mitad de camino, reintentar no vuelve a agregar lo que ya entró.
  const [pendientes, setPendientes] = useState(setup.productos);

  const agregarTodo = async () => {
    setEstado('agregando');
    setError('');
    let faltan = pendientes;
    while (faltan.length > 0) {
      const resultado = await addItem(faltan[0].id);
      if (!resultado.success) {
        setPendientes(faltan);
        setError(`No pude agregar ${faltan[0].name}: ${resultado.error}`);
        setEstado('listo');
        return;
      }
      faltan = faltan.slice(1);
    }
    setPendientes(setup.productos);
    setEstado('agregado');
    alAgregar?.();
    abrirCarrito();
  };

  return (
    <div className="space-y-2 rounded-2xl border border-urban-blue/40 bg-urban-blue/10 p-3">
      {setup.productos.map((p) => <MiniProducto key={p.id} producto={p} onClick={alAbrirProducto} />)}
      <p className="flex items-baseline justify-between px-1 pt-1 text-sm">
        <span className="text-gray-300">Total</span>
        <span className="text-lg font-black">{formatearPrecio(setup.total)}</span>
      </p>
      <button
        onClick={agregarTodo}
        disabled={estado === 'agregando'}
        className="w-full cursor-pointer rounded-xl bg-white py-3 text-sm font-black text-black transition-colors hover:bg-blue-500 hover:text-white disabled:cursor-wait disabled:opacity-60"
      >
        {{ listo: pendientes.length < setup.productos.length ? 'Agregar los que faltan' : 'Agregar todo a la bolsa', agregando: 'Agregando…', agregado: '✓ Agregado. Agregar otra vez' }[estado]}
      </button>
      {error && <p role="alert" className="px-1 text-xs text-amber-300">{error}</p>}
      <p className="px-1 text-xs text-gray-400">Calculado con los precios del catálogo. La bolsa confirma el valor y el stock.</p>
    </div>
  );
}
