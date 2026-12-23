import api from './api.js';
import { buscarEnFrase, normalizar, tiposEnFrase } from './catalogo.js';
import { ENVIOS } from './envios.js';
import { formatearPrecio } from './formato.js';

// Lo que Santi sabe responder sin la IA. Solo afirma datos del catálogo o de cómo funciona la tienda.

const SALUDO = /^(hola+|holi|buenas|buenos dias|buenas tardes|buenas noches|hey|alo|wena)( santi)?( como estas| que tal| como va)?$/;
const GRACIAS = /^(muchas )?(gracias|vale|ok|okay|genial|perfecto|bacan|chao|adios)( santi)?$/;

const TEMAS = [
  [/quien eres|que puedes hacer|como funcionas|ayuda$/, () => 'Soy Santi. Puedo buscar productos por tipo, marca o precio, comparar dos y decirte cuánto stock queda.'],
  [/envio|despacho|reparto|llega a|demora/, () => `En el checkout puedes elegir ${ENVIOS.map(({ metodo, costo }) => `${metodo} (${costo ? formatearPrecio(costo) : 'gratis'})`).join(' o ')}. Es una tienda de demostración, así que no se despacha nada de verdad.`],
  [/pago|pagar|tarjeta de (credito|debito)|cuotas|webpay|transferencia/, () => 'Se paga con tarjeta mediante Stripe, en modo de prueba: no se cobra dinero real. No uses una tarjeta verdadera.'],
  [/mi pedido|mis pedidos|seguimiento|mi compra|mis compras/, () => 'Puedes ver tus pedidos y su estado en Cuenta, después de iniciar sesión.'],
  [/garantia|devolucion|devolver|cambio|reembolso|boleta|factura/, () => 'No tengo información sobre eso. Es una tienda de demostración y no realiza ventas reales.'],
];

const limpiar = (texto) => normalizar(texto).replace(/[¿?¡!.,]/g, ' ').replace(/\s+/g, ' ').trim();

/** Respuesta inmediata para saludos y despedidas, que no necesitan la IA. */
export function responderAlInstante(pregunta) {
  const texto = limpiar(pregunta);
  if (SALUDO.test(texto)) return { text: '¡Hola! ¿Qué andas buscando? Puedes decirme un producto, una marca o cuánto quieres gastar.' };
  if (GRACIAS.test(texto)) return { text: '¡De nada! Si necesitas algo más, aquí estoy.' };
  return null;
}

function comparar(texto) {
  if (!/compar|\bvs\b|versus|diferencia|cual (es mejor|me conviene)/.test(texto)) return null;
  const productos = texto
    .replace(/compara(me|r|cion)?|diferencias?|entre|cual (es mejor|me conviene)/g, ' ')
    .split(/\bvs\b|\bversus\b|\bcon\b|\by\b|\bo\b|,/)
    .map((parte) => buscarEnFrase(parte, { maximo: 1 })[0])
    .filter((p, i, lista) => p && lista.indexOf(p) === i)
    .slice(0, 3);
  if (productos.length < 2) return null;

  const [barato, ...resto] = [...productos].sort((a, b) => a.price - b.price);
  const caro = resto.at(-1);
  const diferencia = caro.price - barato.price;
  return {
    productos,
    text: diferencia === 0
      ? `${barato.name} y ${caro.name} cuestan lo mismo: ${formatearPrecio(barato.price)}.`
      : `${barato.name} es el más económico, a ${formatearPrecio(barato.price)}. ${caro.name} cuesta ${formatearPrecio(diferencia)} más.`,
  };
}

async function consultarStock(texto) {
  if (!/stock|queda|disponible|hay unidades/.test(texto)) return null;
  const [producto] = buscarEnFrase(texto, { maximo: 1, tipos: [] });
  if (!producto) return null;
  try {
    const { data } = await api.get(`/products/${encodeURIComponent(producto.slug)}`);
    return {
      productos: [producto],
      text: data.stock > 0 ? `Sí, quedan ${data.stock} unidades de ${data.name}.` : `${data.name} está agotado por ahora.`,
    };
  } catch {
    return { productos: [producto], text: `No pude confirmar el stock de ${producto.name}. Abre el producto para verlo cuando el servidor responda.` };
  }
}

/**
 * Responde sin la IA. `anteriores` son las preguntas previas, de la más antigua a la más nueva:
 * permiten entender «¿y el más barato?» después de «busco un mouse».
 */
export async function responderSinIA(pregunta, anteriores = []) {
  const texto = limpiar(pregunta);
  const inmediata = responderAlInstante(pregunta) ?? comparar(texto) ?? await consultarStock(texto);
  if (inmediata) return inmediata;

  const tema = TEMAS.find(([patron]) => patron.test(texto));
  if (tema) return { text: tema[1]() };

  let productos = buscarEnFrase(pregunta);
  if (productos.length === 0 && /barat|economic|car[oa]|mejor|menos de|hasta|otro/.test(texto)) {
    const tipos = anteriores.map(tiposEnFrase).findLast((lista) => lista.length > 0);
    productos = buscarEnFrase(pregunta, { tipos: tipos ?? [] });
  }
  if (productos.length === 0) {
    return { text: 'No encontré algo así en el catálogo. Prueba con un tipo de producto («teclado»), una marca («Sony») o un precio («menos de 200 mil»).' };
  }
  return {
    productos,
    text: productos.length === 1 ? 'Esto es lo que encontré en el catálogo:' : `Encontré estas ${productos.length} opciones en el catálogo:`,
  };
}
