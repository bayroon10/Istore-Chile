import { hora } from './formato.js';

// Etapas de un pedido pagado, con el campo en que viene su fecha. Los pendientes y los cancelados no las tienen.
const ETAPAS = [
  ['paid', 'Pagado', 'paid_at'],
  ['processing', 'Preparando', 'processing_at'],
  ['shipped', 'En camino', 'shipped_at'],
  ['delivered', 'Entregado', 'delivered_at'],
];

// Lo que se retira en la tienda no viaja.
const AL_RETIRAR = { shipped: 'Listo para retirar', delivered: 'Retirado' };

export const seRetira = ({ shipping }) => shipping?.method === 'Retiro';

/** Por qué etapas pasó un pedido, cuándo, y en cuál está. Vacío si no está pagado. */
export function etapasDe(pedido) {
  const actual = ETAPAS.findIndex(([estado]) => estado === pedido.status);
  if (actual < 0) return [];
  return ETAPAS.map(([estado, nombre, campo], i) => ({
    estado,
    nombre: (seRetira(pedido) && AL_RETIRAR[estado]) || nombre,
    pasada: i <= actual,
    actual: i === actual,
    fecha: i <= actual ? pedido[campo] ?? null : null,
  }));
}

/** «Próxima parada: Preparando, a las 12:02», o null si el pedido no avanza solo. */
export function proximaParada(pedido) {
  const siguiente = etapasDe(pedido).find(({ pasada }) => !pasada);
  return siguiente && pedido.next_stage_at ? `Próxima parada: ${siguiente.nombre}, a las ${hora(pedido.next_stage_at)}` : null;
}

/** «Envío por Starken a Calle 1, Valdivia» */
export const adondeVa = (pedido) => (seRetira(pedido) ? 'Retiro en la tienda' : `Envío por ${pedido.shipping.method} a ${pedido.shipping.street}, ${pedido.shipping.city}`);
