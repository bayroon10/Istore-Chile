import { useState } from 'react';
import { useCart } from '../contexts/CartContext';

/**
 * Agrega un conjunto completo a la bolsa, de a uno. Si algo falla a mitad de camino,
 * reintentar no vuelve a agregar lo que ya entró.
 */
export default function useAgregarVarios(productos, alAgregar) {
  const { addItem, abrirCarrito } = useCart();
  const [estado, setEstado] = useState('listo');
  const [error, setError] = useState('');
  const [pendientes, setPendientes] = useState(productos);

  const agregar = async () => {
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
    setPendientes(productos);
    setEstado('agregado');
    alAgregar?.();
    abrirCarrito();
  };

  return { estado, error, faltanAlgunos: pendientes.length < productos.length, agregar };
}
