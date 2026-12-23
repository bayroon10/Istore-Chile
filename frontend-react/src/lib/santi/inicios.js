import fichas from '../../data/fichas.json' with { type: 'json' };
import { productoDeCopia, productosParecidos } from '../catalogo.js';
import { USOS } from '../usos.js';

/** Tres preguntas sobre un producto, elegidas para que la respuesta aporte algo que la página no dice. */
export function preguntasDeProducto(producto, parecido = productosParecidos(producto, 1)[0]) {
  const ficha = fichas[producto.slug];
  const usoAjeno = Object.keys(USOS).find((uso) => !ficha?.usos.includes(uso));
  return [
    parecido && `¿Qué cambia entre ${producto.name} y ${parecido.name}?`,
    `¿Qué más necesito para usar ${producto.name}?`,
    ficha && `¿${producto.name} me sirve para ${USOS[usoAjeno].toLowerCase()}?`,
  ].filter(Boolean);
}

/** Ideas para partir, por tema. Todas tienen respuesta aunque la IA no esté disponible. */
export const INICIOS = [
  ['Comprar', ['Audífonos para viajar', 'Compara la RTX 4090 con la 4070', '¿Qué hay en oferta?', 'Un notebook liviano para la universidad']],
  ['Armar', ['Ármame un setup gamer con 1 millón', 'Armar un PC con 3 millones', 'Setup para trabajar con 1 millón', 'Quiero grabar un podcast']],
  ['Aprender', ['¿Qué cambia entre RAM y SSD?', '¿Qué es mejor, OLED o IPS?', '¿Cuánta memoria RAM necesito?', '¿Para qué sirve una VPN?']],
  ['Lo que sea', ['Cuéntame un chiste', '¿Quién fue Gabriela Mistral?', '¿Cuánto es el 15 % de 299.990?', '¿Cuántos días faltan para el 18?']],
];

/** Con un producto abierto, lo primero es hablar de él. */
export function iniciosPara(slug) {
  const producto = productoDeCopia(slug);
  return producto ? [['Este producto', preguntasDeProducto(producto)], ...INICIOS] : INICIOS;
}
