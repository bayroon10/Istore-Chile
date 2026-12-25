import { productoDeCopia } from '../catalogo.js';
import { formatearPrecio } from '../formato.js';

const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Cuenta en palabras una consulta que Santi hizo en la tienda: qué buscó y qué encontró. */
export function describirPaso({ accion, query, category, max_price: tope, product_identifier: producto, productos, listo }) {
  if (accion === 'check_stock') {
    const nombre = productoDeCopia(producto)?.name ?? 'un producto';
    const stock = productos?.[0]?.stock;
    return { titulo: `${listo ? 'Revisó' : 'Revisando'} el stock de ${nombre}`, detalle: stock === undefined ? '' : stock > 0 ? `quedan ${stock}` : 'agotado' };
  }
  if (accion === 'create_draft_order') return { titulo: listo ? 'Preparó una propuesta de pedido' : 'Preparando la propuesta', detalle: '' };
  if (accion === 'get_my_orders') return { titulo: listo ? 'Revisó tus pedidos' : 'Revisando tus pedidos', detalle: '' };
  const que = [query && `«${query}»`, category && `en ${category}`, tope && `hasta ${formatearPrecio(tope)}`].filter(Boolean).join(' ') || 'en toda la tienda';
  return { titulo: `${listo ? 'Buscó' : 'Buscando'} ${que}`, detalle: productos ? (productos.length > 0 ? cuantos(productos.length, 'producto', 'productos') : 'sin resultados') : '' };
}
