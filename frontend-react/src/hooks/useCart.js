import { createContext, useContext } from 'react';

export const CartContext = createContext(null);

/** La bolsa de compras y las funciones para cambiarla. */
export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart debe usarse dentro de un CartProvider');
  }
  return context;
}
