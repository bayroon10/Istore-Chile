import copia from '../data/catalogo.json' with { type: 'json' };
import fichas from '../data/fichas.json' with { type: 'json' };
import { tiposEnFrase } from './catalogo.js';
import { formatearPrecio } from './formato.js';
import { montoEnFrase } from './montos.js';
import { limpiar } from './texto.js';
import { tipoDeProducto } from './tiposProducto.js';

// Arma un conjunto de productos para un uso y un presupuesto, con los precios del catálogo.
// Las piezas van por prioridad: si el dinero no alcanza, se quitan desde el final. La de `siAlcanza` solo entra si sobra.
const USOS = [
  { id: 'streaming', uso: 'streaming', nombre: 'para streaming', patron: /stream|twitch|youtube|podcast|contenido/, piezas: ['microfono', 'camara', 'audifonos', 'botonera'] },
  { id: 'gamer', uso: 'gamer', nombre: 'gamer', patron: /gamer|gaming|jugar|juegos/, piezas: ['mouse', 'teclado', 'audifonos', 'monitor'], siAlcanza: 'laptop' },
  { id: 'musica', uso: 'musica', nombre: 'para hacer música', patron: /musica|grabar|produccion|estudio en casa|home studio/, piezas: ['interfaz', 'microfono', 'audifonos'] },
  { id: 'diseno', uso: 'diseno', nombre: 'para diseñar', patron: /disen|dibuj|ilustra|editar/, piezas: ['tableta', 'mouse', 'monitor'], siAlcanza: 'laptop' },
  { id: 'trabajo', uso: 'oficina', nombre: 'para trabajar', patron: /oficina|trabaj|programar|home office|teletrabajo|estudiar|escritorio/, piezas: ['mouse', 'teclado', 'monitor', 'brazo'], siAlcanza: 'laptop' },
  // La placa del catálogo es para Intel, así que el procesador también debe serlo.
  { id: 'pc', nombre: 'de PC por partes', patron: /\bpc\b|computador|torre/, piezas: ['cpu', 'placa', 'ram', 'ssd', 'fuente', 'disipador', 'gpu'], excluir: /ryzen/i, minimo: 6, nota: 'No incluye el gabinete, porque no hay en el catálogo.' },
];

const PIDE_SETUP = /set ?up|\barm(a|ame|ar|arme|emos)\b|\bkit\b|\bpack\b|\bcombo\b|equipar|todo lo necesario/;
// «Quiero armar un PC, ¿qué procesador me conviene?» pide una sola pieza.
const PIDE_UNA_PIEZA = /\b(que|cual)\b.*\b(conviene|recomiendas?|sirve|compro|elijo|pongo|uso)\b/;
const SEGUIMIENTO = /^(y )?(con|por|si tengo|tengo|hasta|mejor con|y si)\b/;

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

function armar(pedido, tope) {
  const { nombre, piezas, siAlcanza, minimo = 2, nota } = pedido;
  const opciones = [...piezas, ...(tope && siAlcanza ? [siAlcanza] : [])].map((pieza) => opcionesDe(pieza, pedido)).filter(({ todos }) => todos.length > 0);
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
  const basico = total(probar(minimo, 'todos', null));
  return { text: `Con ${formatearPrecio(tope)} no alcanza para un setup ${nombre}. Lo mínimo del catálogo parte en ${formatearPrecio(basico)}.` };
}

/** Setup para un uso ('gamer', 'pc'…) y un presupuesto. Trae `setup` solo si el dinero alcanza. */
export const armarSetup = (id, tope) => armar(USOS.find((uso) => uso.id === id), tope);

/** Respuesta con un setup armado, o null si la frase no pide uno. `anteriores` permite seguir con «¿y con 2 millones?». */
export function responderSetup(pregunta, anteriores = []) {
  const texto = limpiar(pregunta);
  const usoDe = (frase) => USOS.find(({ patron }) => patron.test(limpiar(frase)));
  const pide = (frase) => PIDE_SETUP.test(limpiar(frase)) && !(PIDE_UNA_PIEZA.test(limpiar(frase)) && tiposEnFrase(frase).length > 0);
  const tope = montoEnFrase(pregunta);

  if (pide(pregunta)) {
    const uso = usoDe(pregunta);
    return uso ? armar(uso, tope) : { text: '¡Te lo armo! ¿Para qué lo usarías?', opciones: ['Setup gamer con 1 millón', 'Setup para streaming con 800 mil', 'Setup para trabajar con 1 millón', 'Armar un PC con 3 millones'] };
  }
  const previo = anteriores.findLast((frase) => pide(frase) && usoDe(frase));
  return previo && tope && SEGUIMIENTO.test(texto) ? armar(usoDe(previo), tope) : null;
}
