import { diaCorto, hora } from '../formato.js';
import { proximaParada, seRetira } from '../seguimiento.js';

// «¿En qué va mi pedido?» sin la IA: Santi le pregunta a la tienda y lo cuenta con sus palabras.

const PREGUNTA_POR_EL_SUYO = /\b(mis?|el|la) (ultim[oa]s? )?(pedido|compra|orden|paquete)s?\b|\bseguimiento\b|\blo que compre\b|\bque (he comprado|compre)\b/;
// Lo que no se responde mirando en qué va, sino explicando cómo se hace.
const QUIERE_HACER = /\b(cancel|anul|devol|cambi|pag|hac|hag|repet|borr|elimin|minim)\w*|\bcomo (funciona|es)\b/;

export const preguntaPorSuPedido = (texto) => PREGUNTA_POR_EL_SUYO.test(texto) && !QUIERE_HACER.test(texto);

const momento = (fecha) => `el ${diaCorto(fecha)} a las ${hora(fecha)}`;
const desde = (fecha) => (fecha ? ` desde ${momento(fecha)}` : '');

/** Una frase con la etapa en que está, sin el número del pedido. */
function comoVa(pedido) {
  const { status, shipping, pay_until: plazo } = pedido;
  const retira = seRetira(pedido);
  switch (status) {
    case 'pending': return plazo && new Date(plazo) > new Date() ? `está sin pagar. Te lo guardamos hasta las ${hora(plazo)}` : 'está sin pagar';
    case 'paid': return `está pagado${desde(pedido.paid_at)}${pedido.next_stage_at ? '' : '. Lo que sigue es prepararlo'}`;
    case 'processing': return `se está preparando${desde(pedido.processing_at)}`;
    case 'shipped': return `${retira ? 'está listo para retirar' : `va en camino por ${shipping.method}`}${desde(pedido.shipped_at)}`;
    case 'delivered': return `${retira ? 'ya lo retiraste' : 'ya se entregó'}${pedido.delivered_at ? ` ${momento(pedido.delivered_at)}` : ''}`;
    default: return pedido.refunded_at ? `está cancelado y te devolvimos el pago ${momento(pedido.refunded_at)}` : 'está cancelado';
  }
}

const enlace = ['/mi-cuenta', 'Ver mis pedidos'];

/** Cuenta en qué van los últimos pedidos, del más nuevo al más antiguo. */
export function contarPedidos(pedidos) {
  if (pedidos.length === 0) return { texto: 'Todavía no tienes pedidos en esta cuenta. Cuando compres algo, aquí te cuento en qué va.' };
  const [ultimo, ...otros] = pedidos;
  const lista = otros.map((pedido) => `- **${pedido.order_number}** ${comoVa(pedido)}.`).join('\n');
  const proxima = proximaParada(ultimo);
  return {
    texto: `Tu último pedido, **${ultimo.order_number}**, ${comoVa(ultimo)}.${proxima ? ` ${proxima}.` : ''}${lista && `\n\nLos anteriores:\n\n${lista}`}\n\nEs una tienda de prueba, así que nada viaja de verdad.`,
    enlace,
  };
}
