import { seRetira } from './seguimiento.js';

/** Todas las páginas de una lista del servidor, que entrega hasta 100 elementos por vez. */
export async function traerTodo(api, ruta) {
  const pagina = (numero) => api.get(`${ruta}?per_page=100&page=${numero}`);
  const primera = await pagina(1);
  const faltan = (primera.meta?.last_page ?? 1) - 1;
  const resto = await Promise.all(Array.from({ length: faltan }, (_, i) => pagina(i + 2)));
  return [primera, ...resto].flatMap(({ data }) => data ?? []);
}

// Estados de un pedido: nombre, texto del tablero y estado que sigue.
export const ESTADOS = {
  pending: { nombre: 'Pendiente', tablero: 'Sin pagar', siguiente: 'paid', accion: 'Marcar pagado' },
  paid: { nombre: 'Pagado', tablero: 'Por preparar', siguiente: 'processing', accion: 'Empezar a preparar' },
  processing: { nombre: 'En preparación', tablero: 'Preparando', siguiente: 'shipped', accion: 'Despachar' },
  shipped: { nombre: 'Enviado', tablero: 'En camino', siguiente: 'delivered', accion: 'Marcar entregado' },
  delivered: { nombre: 'Entregado', tablero: 'Entregado' },
  cancelled: { nombre: 'Cancelado', tablero: 'Cancelado' },
};

const POR_RETIRAR = {
  processing: { ...ESTADOS.processing, accion: 'Dejar listo para retirar' },
  shipped: { nombre: 'Listo para retirar', tablero: 'Por retirar', siguiente: 'delivered', accion: 'Marcar retirado' },
  delivered: { nombre: 'Retirado', tablero: 'Retirado' },
};

/** El estado de un pedido, con otras palabras si se retira en la tienda. */
export const estadoDe = (pedido, estado = pedido.status) => (seRetira(pedido) && POR_RETIRAR[estado]) || ESTADOS[estado];

export const POCO_STOCK = 5;

/** «hace 3 h», «ayer» o «hace 4 días». */
export function haceCuanto(fecha) {
  const horas = (Date.now() - new Date(fecha)) / 3_600_000;
  if (horas < 1) return `hace ${Math.max(1, Math.round(horas * 60))} min`;
  if (horas < 24) return `hace ${Math.floor(horas)} h`;
  return horas < 48 ? 'ayer' : `hace ${Math.floor(horas / 24)} días`;
}
