import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../hooks/useAuth';
import { CartContext } from '../hooks/useCart';
import api from '../lib/api';

const VACIA = { data: { items: [], total_items: 0, total_price: 0 } };

/** Pide la bolsa. Quien no ha entrado a una cuenta ni ha agregado nada la tiene vacía: no hace falta preguntar. */
const traerBolsa = async () => (api.getXsrfToken() === null && api.getSessionId() === null ? VACIA : api.get('/cart'));

export function CartProvider({ children }) {
  const { turno } = useAuth();
  const [cart, setCart] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [verCarrito, setVerCarrito] = useState(false);
  // Lo que se tocó para abrir la bolsa: al cerrarla, el teclado vuelve ahí.
  const seAbrioDesde = useRef(null);
  const pedidas = useRef(0);
  const mostrada = useRef(0);
  const cambios = useRef(null);

  const abrirCarrito = useCallback(() => {
    seAbrioDesde.current = document.activeElement;
    setVerCarrito(true);
  }, []);
  const cerrarCarrito = useCallback(() => setVerCarrito(false), []);

  // Cada respuesta trae la bolsa completa. Si llegan desordenadas, no se vuelve a mostrar una más antigua.
  const alLlegar = useCallback(() => {
    pedidas.current += 1;
    const numero = pedidas.current;
    return ({ data }) => {
      if (numero < mostrada.current) return;
      mostrada.current = numero;
      setCart(data);
    };
  }, []);

  const refreshCart = useCallback(async () => {
    // Si algo va en camino a la bolsa, preguntar ahora podría traer la de antes y taparlo.
    await cambios.current;
    return traerBolsa().then(alLlegar()).then(() => setFallo(false), () => setFallo(true));
  }, [alLlegar]);

  // Al abrir la tienda y cada vez que alguien entra a su cuenta o sale de ella.
  useEffect(() => { refreshCart(); }, [refreshCart, turno]);

  const cambiar = useCallback(async (peticion) => {
    cambios.current = Promise.allSettled([cambios.current, peticion]).then(() => null);
    try {
      await peticion.then(alLlegar());
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, [alLlegar]);

  // Va también el slug: si el producto sale de la copia del catálogo, su número puede ser de otra base de datos.
  const addItem = useCallback(({ id, slug }, quantity = 1) => cambiar(api.post('/cart/items', { product_id: id, product_slug: slug, quantity })), [cambiar]);
  const updateQuantity = useCallback((productId, quantity) => cambiar(api.put(`/cart/items/${productId}`, { quantity })), [cambiar]);
  const removeItem = useCallback((productId) => cambiar(api.delete(`/cart/items/${productId}`)), [cambiar]);

  const value = {
    items: cart?.items || [],
    totalItems: cart?.total_items || 0,
    totalPrice: cart?.total_price || 0,
    // No se pudo cargar: puede tener productos aunque no se vean.
    fallo: fallo && !cart?.items.length,

    // La ventana de la bolsa
    verCarrito,
    abrirCarrito,
    cerrarCarrito,
    seAbrioDesde,

    addItem,
    updateQuantity,
    removeItem,
    refreshCart,
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}
