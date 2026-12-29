import { tiposEnFrase } from '../catalogo.js';
import { enCifras, montoEnFrase } from '../montos.js';
import { armar, PC, USOS } from '../setups.js';
import { limpiar } from '../texto.js';
import { familiaDe } from '../tiposProducto.js';
import { nombrados } from './entender.js';

// Lo que dice la gente para pedir un setup y para irlo cambiando.

const PIDE_SETUP = /set ?up|\barm(a|as|ame|an|ar|arme|emos|amos|enme)\b|\bkit\b|\bpack\b|\bcombo\b|equipar|todo lo necesario/;
// Sin un uso, «¿el setup de la foto es real?» o «un pack de limpieza» no piden que se arme uno.
const LO_QUIERE = /\b(arm\w+|equipar|quiero|necesito|busco|dame|haz(me)?|recomiend\w*|ayud\w*|gustaria)\b|^(un |una )?(set ?up|kit|pack|combo)( completo)?$/;
// «¿Ustedes arman computadores?» o «¿es difícil armar un PC?» son preguntas, salvo que digan con cuánta plata.
const SOBRE_ARMAR = /\b(ustedes|uds|cobran|dificil|facil|herramientas?|vale la pena|demora\w*|aprend\w+)\b|\bcomo (se |puedo )?arm|^(y )?arman\b/;
export const preguntaPorArmado = (texto) => SOBRE_ARMAR.test(texto) && /\barm\w* .*\b(pc|computador|equipo|torre)/.test(texto) && !/notebook|laptop/.test(texto);
// «Voy a armar un PC, ¿sirve la 4070 con el i9?»
const SI_SIRVE = /\b(sirven?|compatibles?|funcionan?|entran?|caben?|aguantan?)\b/;
// «Quiero armar un PC, ¿qué procesador me conviene?» pide una sola pieza.
const PIDE_UNA_PIEZA = /\b(que|cual)\b.*\b(conviene|recomiendas?|sirve|compro|elijo|pongo|uso)\b/;
const usoDe = (frase) => USOS.find(({ patron }) => patron.test(limpiar(frase)));

/** ¿La frase pide armar un conjunto de cosas? */
function pideSetup(frase) {
  const texto = limpiar(frase);
  if (!PIDE_SETUP.test(texto) || !(usoDe(frase) || LO_QUIERE.test(texto))) return false;
  if (SOBRE_ARMAR.test(texto) && !montoEnFrase(frase)) return false;
  return !(SI_SIRVE.test(texto) && nombrados(frase).length > 0) && !(PIDE_UNA_PIEZA.test(texto) && tiposEnFrase(frase).length > 0);
}

// «Ármame un setup gamer, ya tengo monitor»: esa pieza no va.
const LO_QUE_SOBRA = /\b(?:sin|ya tengo|tengo (?:el|la|mi|un|una|unos)|no (?:quiero|necesito)|menos (?:el|la|los)|saca(?:le|r)?|quita(?:le|r)?)\b(.*?)(?= pero\b| con\b|$)/;
const SOLO_QUITA = /^(?:(?:y|pero|mejor|ya|ok) )*(?:sin|tengo|no (?:quiero|necesito)|saca(?:le|r)?|quita(?:le|r)?)\b(?!.*\b(?:que|cual|cuanto|busco)\b)/;
function loQueSobra(frase) {
  const parte = limpiar(frase).match(LO_QUE_SOBRA)?.[1] ?? '';
  return [...tiposEnFrase(parte), ...nombrados(parte).map(familiaDe)];
}

// «¿Y con la 4090?», «ponle el Das Keyboard» o «cambia la 4070 por la 4090».
const SOLO_PONE = /^(?:(?:y|pero|ya|ok) )*(?:con|mejor|pon(?:le|er|me)?|agrega(?:le|r)?|suma(?:le|r)?|cambia(?:le|la|lo|r)?|usa)\b(?!.*\b(?:o|que|cual|puedo|sirve|funciona|anda|corre|conviene|bolsa|carr(?:o|ito))\b)/;
const loQuePide = (frase) => nombrados(limpiar(frase).replace(LO_QUE_SOBRA, ' ').replace(/^.*\bcambia.* por /, ''), 7);

/** ¿La frase pide un setup, o le pone o le quita algo al que se venía armando? */
export function hablaDelSetup(frase) {
  const texto = limpiar(frase);
  return pideSetup(frase) || (SOLO_QUITA.test(texto) && loQueSobra(frase).length > 0) || (SOLO_PONE.test(texto) && loQuePide(frase).length > 0);
}

const CON_MONTO = /^(y )?(con|por|si tengo|tengo|hasta|mejor con|y si)\b/;
const SOLO_MONTO = /^(?:(?:y|con|por|unos|como|maximo|mi|presupuesto|es|de|son|seria|serian|muy|caro|mas|menos|no|nomas|pesos) ?)*$/;
const PARA = /^(?:(?:y|no|mejor|uno|una|un|algo|es|seria|para|de|hacer|la|el|mi) )+/;

/** Lo que una frase corta le cambia a un setup: para qué es («gamer», «¿y para trabajar?»), cuánto gastar, qué sobra o qué poner. */
function cambio(frase) {
  const texto = limpiar(enCifras(frase));
  const sinMonto = texto.replace(/\$? ?(?:\d{1,3}(?:\.\d{3})+|\d{5,})/, '').replace(/\s+/g, ' ').trim();
  const para = sinMonto.replace(PARA, '').replace(/ (con|por|hasta|de)$/, '');
  const uso = para.split(' ').length <= 3 ? USOS.find(({ patron }) => para.search(patron) === 0) : undefined;
  const [sin, pide] = hablaDelSetup(frase) ? [loQueSobra(frase), loQuePide(frase)] : [[], []];
  const hablaDeMonto = uso || sin.length > 0 || pide.length > 0 || CON_MONTO.test(texto) || SOLO_MONTO.test(sinMonto);
  return { uso, tope: hablaDeMonto ? montoEnFrase(frase) : null, sin, pide };
}

/** Lo último que se dijo manda: «¿y con la 4090?» saca la tarjeta que se había pedido antes. */
function juntar(antes, { uso, tope, sin, pide }) {
  const cambian = [...sin, ...pide.map(familiaDe)];
  return {
    uso: uso ?? antes.uso,
    tope: tope ?? antes.tope,
    sin: [...antes.sin.filter((pieza) => !cambian.includes(pieza)), ...sin],
    pide: [...antes.pide.filter((p) => !cambian.includes(familiaDe(p))), ...pide],
  };
}

/**
 * Respuesta con un setup armado, o null si la frase no habla de uno. `anteriores` permite seguir con «¿y con 2 millones?»,
 * «sin el monitor» o «gamer», cuando Santi pregunta para qué es.
 */
export function responderSetup(pregunta, anteriores = []) {
  const desde = pideSetup(pregunta) ? anteriores.length : anteriores.findLastIndex(pideSetup);
  if (desde < 0) return null;
  const [pedido, ...despues] = [...anteriores.slice(desde), pregunta];
  const partida = { uso: usoDe(pedido), tope: montoEnFrase(pedido), sin: loQueSobra(pedido), pide: loQuePide(pedido) };
  const antes = despues.slice(0, -1).map(cambio).reduce(juntar, partida);
  const nuevo = despues.length > 0 ? cambio(pregunta) : null;
  if (nuevo && (!nuevo.uso || nuevo.uso === antes.uso) && !nuevo.tope && nuevo.sin.length === 0 && nuevo.pide.length === 0) return null;

  const { uso, tope, sin, pide } = nuevo ? juntar(antes, nuevo) : antes;
  // «Ármame algo con la 4090» no dice para qué, pero esa pieza va en un computador.
  const cual = uso ?? (pide.some((p) => PC.piezas.includes(familiaDe(p))) ? PC : undefined);
  if (cual) return armar(cual, tope, { sin, nombrados: pide });
  return { text: '¡Te lo armo! ¿Para qué lo usarías?', opciones: ['Setup gamer con 1 millón', 'Setup para streaming con 800 mil', 'Setup para trabajar con 1 millón', 'Armar un PC con 3 millones'] };
}
