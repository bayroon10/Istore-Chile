import copia from '../data/catalogo.json' with { type: 'json' };
import fichas from '../data/fichas.json' with { type: 'json' };
import { tiposEnFrase } from './catalogo.js';
import { formatearPrecio } from './formato.js';
import { enCifras, montoEnFrase } from './montos.js';
import { limpiar } from './texto.js';
import { tipoDeProducto } from './tiposProducto.js';

// La placa del catálogo es para Intel, así que el procesador también debe serlo.
const PC = { nombre: 'de PC por partes', piezas: ['cpu', 'placa', 'ram', 'ssd', 'fuente', 'disipador', 'gpu'], excluir: /ryzen/i, minimo: 6, nota: 'No incluye el gabinete, porque no hay en el catálogo.' };
const ARMAR_PC = String.raw`\barm\w* (?:(?:un|el|mi|tu|otro|buen) )*(?:pc|computador|torre)\b`;

// Arma un conjunto de productos para un uso y un presupuesto, con los precios del catálogo.
// Las piezas van por prioridad: si el dinero no alcanza, se quitan desde el final. La de `siAlcanza` solo entra si sobra.
const USOS = [
  // «Ármame un PC gamer» pide el computador, y para jugar no puede faltar la tarjeta de video.
  { ...PC, id: 'pc-gamer', uso: 'gamer', nombre: 'de PC gamer por partes', patron: new RegExp(`${ARMAR_PC}.*(gamer|gaming|jugar|juegos)`), minimo: 7 },
  { ...PC, id: 'pc-armado', patron: new RegExp(ARMAR_PC) },
  { id: 'streaming', uso: 'streaming', nombre: 'para streaming', patron: /stream|twitch|youtube|podcast|contenido/, piezas: ['microfono', 'camara', 'audifonos', 'botonera'] },
  { id: 'gamer', uso: 'gamer', nombre: 'gamer', patron: /gamer|gaming|jugar|juegos/, piezas: ['mouse', 'teclado', 'audifonos', 'monitor'], siAlcanza: 'laptop' },
  { id: 'musica', uso: 'musica', nombre: 'para hacer música', patron: /musica|grabar|produccion|estudio en casa|home studio/, piezas: ['interfaz', 'microfono', 'audifonos'] },
  { id: 'diseno', uso: 'diseno', nombre: 'para diseñar', patron: /disen|dibuj|ilustra|editar/, piezas: ['tableta', 'mouse', 'monitor'], siAlcanza: 'laptop' },
  { id: 'trabajo', uso: 'oficina', nombre: 'para trabajar', patron: /oficina|trabaj|programar|home office|teletrabajo|estudiar|escritorio/, piezas: ['mouse', 'teclado', 'monitor', 'brazo'], siAlcanza: 'laptop' },
  { ...PC, id: 'pc', patron: /\bpc\b|computador|torre/ },
];

const PIDE_SETUP = /set ?up|\barm(a|as|ame|an|ar|arme|emos|amos|enme)\b|\bkit\b|\bpack\b|\bcombo\b|equipar|todo lo necesario/;
// Sin un uso, «¿el setup de la foto es real?» o «un pack de limpieza» no piden que se arme uno.
const LO_QUIERE = /\b(arm\w+|equipar|quiero|necesito|busco|dame|haz(me)?|recomiend\w*|ayud\w*|gustaria)\b|^(un |una )?(set ?up|kit|pack|combo)( completo)?$/;
// «Quiero armar un PC, ¿qué procesador me conviene?» pide una sola pieza.
const PIDE_UNA_PIEZA = /\b(que|cual)\b.*\b(conviene|recomiendas?|sirve|compro|elijo|pongo|uso)\b/;
const usoDe = (frase) => USOS.find(({ patron }) => patron.test(limpiar(frase)));

/** ¿La frase pide armar un conjunto de cosas? */
function pideSetup(frase) {
  const texto = limpiar(frase);
  return PIDE_SETUP.test(texto) && Boolean(usoDe(frase) || LO_QUIERE.test(texto)) && !(PIDE_UNA_PIEZA.test(texto) && tiposEnFrase(frase).length > 0);
}

// «Ármame un setup gamer, ya tengo monitor»: esa pieza no va.
const LO_QUE_SOBRA = /\b(?:sin|ya tengo|tengo (?:el|la|mi|un|una|unos)|no (?:quiero|necesito)|menos (?:el|la|los)|saca(?:le|r)?|quita(?:le|r)?)\b(.*?)(?= pero\b| con\b|$)/;
const loQueSobra = (frase) => tiposEnFrase(limpiar(frase).match(LO_QUE_SOBRA)?.[1] ?? '');
const SOLO_QUITA = /^(?:(?:y|pero|mejor|ya|ok) )*(?:sin|tengo|no (?:quiero|necesito)|saca(?:le|r)?|quita(?:le|r)?)\b(?!.*\b(?:que|cual|cuanto|busco)\b)/;

/** ¿La frase pide un setup o le quita algo al que se venía armando? */
export const hablaDelSetup = (frase) => pideSetup(frase) || (SOLO_QUITA.test(limpiar(frase)) && loQueSobra(frase).length > 0);

const CON_MONTO = /^(y )?(con|por|si tengo|tengo|hasta|mejor con|y si)\b/;
const SOLO_MONTO = /^(?:(?:y|con|por|unos|como|maximo|mi|presupuesto|es|de|son|seria|serian|muy|caro|mas|menos|no|nomas|pesos) ?)*$/;
const PARA = /^(?:(?:y|no|mejor|uno|una|un|algo|es|seria|para|de|hacer|la|el|mi) )+/;

/** Lo que una frase corta le cambia a un setup: para qué es («gamer», «¿y para trabajar?»), cuánto gastar o qué sobra. */
function cambio(frase) {
  const texto = limpiar(enCifras(frase));
  const sinMonto = texto.replace(/\$? ?(?:\d{1,3}(?:\.\d{3})+|\d{5,})/, '').replace(/\s+/g, ' ').trim();
  const para = sinMonto.replace(PARA, '').replace(/ (con|por|hasta|de)$/, '');
  const uso = para.split(' ').length <= 3 ? USOS.find(({ patron }) => para.search(patron) === 0) : undefined;
  const sin = hablaDelSetup(frase) ? loQueSobra(frase) : [];
  const hablaDeMonto = uso || sin.length > 0 || CON_MONTO.test(texto) || SOLO_MONTO.test(sinMonto);
  return { uso, sin, tope: hablaDeMonto ? montoEnFrase(frase) : null };
}

const total = (productos) => productos.reduce((suma, p) => suma + p.price, 0);
const evita = (uno, otro) => fichas[uno.slug]?.evita?.some(([slug]) => slug === otro.slug) ?? false;
const seLlevanMal = (uno, otro) => evita(uno, otro) || evita(otro, uno);

/** La combinación, con un producto por pieza y sin dos que se lleven mal, que más aprovecha el tope. Sin tope, la más barata. */
function mejorCombinacion(opciones, tope) {
  let mejor = null;
  const probar = (i, elegidos, suma) => {
    if (suma > (tope ?? Infinity)) return;
    if (i === opciones.length) {
      if (!mejor || (tope ? suma > total(mejor) : suma < total(mejor))) mejor = elegidos;
      return;
    }
    opciones[i]
      .filter((p) => !elegidos.some((otro) => seLlevanMal(p, otro)))
      .forEach((p) => probar(i + 1, [...elegidos, p], suma + p.price));
  };
  probar(0, [], 0);
  return mejor;
}

/** Los productos que pueden ir en una pieza: `propios`, los pensados para ese uso, y `todos` los de ese tipo. */
function opcionesDe(pieza, { uso, excluir }) {
  const todos = copia.filter((p) => p.stock > 0 && !excluir?.test(p.name) && tipoDeProducto(p.name, p.category?.name) === pieza);
  const propios = todos.filter((p) => fichas[p.slug]?.usos.includes(uso));
  return { todos, propios: propios.length > 0 ? propios : todos };
}

function armar(pedido, tope, sin = []) {
  const { nombre, siAlcanza, nota } = pedido;
  const piezas = pedido.piezas.filter((pieza) => !sin.includes(pieza));
  const minimo = Math.max(2, (pedido.minimo ?? 2) - (pedido.piezas.length - piezas.length));
  const conTodo = tope && siAlcanza && !sin.includes(siAlcanza) ? [...piezas, siAlcanza] : piezas;
  const opciones = conTodo.map((pieza) => opcionesDe(pieza, pedido)).filter(({ todos }) => todos.length > 0);
  // Sin stock de una pieza que no puede faltar, o quitando casi todas, no hay setup.
  if (opciones.length < minimo) return null;
  const probar = (cuantas, cuales, limite) => mejorCombinacion(opciones.slice(0, cuantas).map((opcion) => opcion[cuales]), limite);

  for (let cuantas = opciones.length; cuantas >= minimo; cuantas -= 1) {
    // Primero con lo pensado para ese uso. Antes de quitar una pieza, se prueba con una más económica del mismo tipo.
    const productos = probar(cuantas, 'propios', tope) ?? probar(cuantas, 'todos', tope);
    if (productos) {
      const suma = total(productos);
      const partes = [`Te armé un setup ${nombre} con ${productos.length} productos por ${formatearPrecio(suma)}.`];
      if (tope) partes.push(tope === suma ? 'Usa justo tu presupuesto.' : `Te sobran ${formatearPrecio(tope - suma)}.`);
      else partes.push('Es la combinación más económica; dime tu presupuesto y la ajusto.');
      if (nota) partes.push(nota);
      return { text: partes.join(' '), setup: { productos, total: suma } };
    }
  }
  const basico = probar(minimo, 'todos', null);
  return {
    text: `Con ${formatearPrecio(tope)} no alcanza para un setup ${nombre}. Lo mínimo del catálogo parte en ${formatearPrecio(total(basico))}.${nota ? ` ${nota}` : ''}`,
    minimo: { productos: basico, total: total(basico) },
  };
}

/** Setup para un uso ('gamer', 'pc'…) y un presupuesto. Trae `setup` solo si el dinero alcanza; si no, `minimo`. */
export const armarSetup = (id, tope) => armar(USOS.find((uso) => uso.id === id), tope) ?? { text: 'Ahora no queda stock para armarlo completo.' };

/**
 * Respuesta con un setup armado, o null si la frase no habla de uno. `anteriores` permite seguir con «¿y con 2 millones?»,
 * «sin el monitor» o «gamer», cuando Santi pregunta para qué es.
 */
export function responderSetup(pregunta, anteriores = []) {
  const desde = pideSetup(pregunta) ? anteriores.length : anteriores.findLastIndex(pideSetup);
  if (desde < 0) return null;
  const [pedido, ...despues] = [...anteriores.slice(desde), pregunta];
  const dichos = [{ uso: usoDe(pedido), tope: montoEnFrase(pedido), sin: loQueSobra(pedido) }, ...despues.map(cambio)];
  const ultimo = (que, lista = dichos) => lista.findLast((dicho) => dicho[que])?.[que];

  if (despues.length > 0) {
    const nuevo = dichos.at(-1);
    const otroUso = nuevo.uso && nuevo.uso !== ultimo('uso', dichos.slice(0, -1));
    if (!otroUso && !nuevo.tope && nuevo.sin.length === 0) return null;
  }
  const uso = ultimo('uso');
  if (uso) return armar(uso, ultimo('tope'), dichos.flatMap(({ sin }) => sin));
  return { text: '¡Te lo armo! ¿Para qué lo usarías?', opciones: ['Setup gamer con 1 millón', 'Setup para streaming con 800 mil', 'Setup para trabajar con 1 millón', 'Armar un PC con 3 millones'] };
}
