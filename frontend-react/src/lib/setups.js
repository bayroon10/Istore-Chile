import copia from '../data/catalogo.json' with { type: 'json' };
import fichas from '../data/fichas.json' with { type: 'json' };
import { formatearPrecio } from './formato.js';
import { familiaDe, tipoDeProducto } from './tiposProducto.js';

// Arma un conjunto de productos para un uso y un presupuesto, con los precios del catálogo.

// La placa del catálogo es para Intel, así que el procesador también debe serlo.
export const PC = { nombre: 'de PC por partes', piezas: ['cpu', 'placa', 'ram', 'ssd', 'fuente', 'disipador', 'gpu'], excluir: /ryzen/i, minimo: 6, nota: 'No incluye el gabinete, porque no hay en el catálogo.' };
// Para jugar no puede faltar la tarjeta de video.
const PC_GAMER = { ...PC, uso: 'gamer', nombre: 'de PC gamer por partes', minimo: 7 };
const ARMAR_PC = String.raw`\barm\w* (?:(?:un|el|mi|tu|otro|buen) )*(?:pc|computador|torre)\b`;

// Las piezas van por prioridad: si el dinero no alcanza, se quitan desde el final. La de `siAlcanza` solo entra si sobra.
export const USOS = [
  { ...PC_GAMER, id: 'pc-gamer', patron: new RegExp(`${ARMAR_PC}.*(gamer|gaming|jugar|juegos)`) },
  { ...PC, id: 'pc-armado', patron: new RegExp(ARMAR_PC) },
  { id: 'streaming', uso: 'streaming', nombre: 'para streaming', patron: /stream|twitch|youtube|podcast|contenido/, piezas: ['microfono', 'camara', 'audifonos', 'botonera'] },
  { id: 'gamer', uso: 'gamer', nombre: 'gamer', patron: /gamer|gaming|jugar|juegos/, piezas: ['mouse', 'teclado', 'audifonos', 'monitor'], siAlcanza: 'laptop' },
  { id: 'musica', uso: 'musica', nombre: 'para hacer música', patron: /musica|grabar|produccion|estudio en casa|home studio/, piezas: ['interfaz', 'microfono', 'audifonos'] },
  { id: 'diseno', uso: 'diseno', nombre: 'para diseñar', patron: /disen|dibuj|ilustra|editar/, piezas: ['tableta', 'mouse', 'monitor'], siAlcanza: 'laptop' },
  { id: 'trabajo', uso: 'oficina', nombre: 'para trabajar', patron: /oficina|trabaj|programar|home office|teletrabajo|estudiar|escritorio/, piezas: ['mouse', 'teclado', 'monitor', 'brazo'], siAlcanza: 'laptop' },
  { ...PC, id: 'pc', patron: /\bpc\b|computador|torre/ },
];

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
function opcionesDe(pieza, { uso, excluir, elegidos = [] }) {
  const pedidos = elegidos.filter((p) => familiaDe(p) === pieza);
  if (pedidos.length > 0) return { todos: pedidos, propios: pedidos };
  const todos = copia.filter((p) => p.stock > 0 && !excluir?.test(p.name) && tipoDeProducto(p.name, p.category?.name) === pieza);
  const propios = todos.filter((p) => fichas[p.slug]?.usos.includes(uso));
  return { todos, propios: propios.length > 0 ? propios : todos };
}

/** Por qué un producto que pidió la persona no puede ir. Undefined si puede. */
function porQueNoVa(p, necesarias, pedido, elegidos) {
  if (p.stock < 1) return `No puse **${p.name}**: está agotado.`;
  // Choca con una pieza que no puede faltar, como un Ryzen con la única placa, o con otra de las que pidió.
  const choque = necesarias.filter((pieza) => pieza !== familiaDe(p)).map((pieza) => opcionesDe(pieza, pedido).todos)
    .find((todos) => todos.length > 0 && todos.every((otro) => seLlevanMal(p, otro)))?.[0] ?? elegidos.find((otro) => seLlevanMal(p, otro));
  if (!choque) return undefined;
  const motivo = (uno, otro) => fichas[uno.slug]?.evita?.find(([slug]) => slug === otro.slug)?.[1];
  const [primera, ...resto] = motivo(p, choque) ?? motivo(choque, p);
  return `No puse **${p.name}** con **${choque.name}**: ${primera.toLowerCase()}${resto.join('')}`;
}

/**
 * Arma el setup. `sin` son las piezas que sobran y `nombrados`, los productos que pidió la persona: «un PC con la 4090».
 * Devuelve null si falta stock de una pieza necesaria.
 */
export function armar(pedido, tope, { sin = [], nombrados = [] } = {}) {
  // «Un setup gamer con la 4090» habla del computador.
  const esDePC = nombrados.some((p) => PC.piezas.includes(familiaDe(p)) && !pedido.piezas.includes(familiaDe(p)));
  const base = !esDePC ? pedido : pedido.uso === 'gamer' ? PC_GAMER : PC;
  const { nombre, siAlcanza, nota } = base;
  const necesarias = base.piezas.slice(0, base.minimo ?? 0).filter((pieza) => !sin.includes(pieza));

  const elegidos = [];
  const avisos = [];
  for (const p of nombrados) {
    const aviso = porQueNoVa(p, necesarias, base, elegidos);
    if (aviso) avisos.push(aviso); else elegidos.push(p);
  }
  if (nota) avisos.push(nota);

  // Lo que pidió va primero, para que no sea lo que se quita si falta plata.
  const pedidas = [...new Set(elegidos.map(familiaDe))];
  const chocan = (pieza) => elegidos.length > 0 && !necesarias.includes(pieza) && !pedidas.includes(pieza)
    && opcionesDe(pieza, base).todos.every((otro) => elegidos.some((p) => seLlevanMal(p, otro)));
  const piezas = [...new Set([...pedidas, ...base.piezas])].filter((pieza) => !sin.includes(pieza) && !chocan(pieza));
  const minimo = Math.max(2, pedidas.length, pedidas.includes('gpu') ? piezas.length : necesarias.length);

  const conTodo = tope && siAlcanza && !sin.includes(siAlcanza) && !piezas.includes(siAlcanza) ? [...piezas, siAlcanza] : piezas;
  const opciones = conTodo.map((pieza) => opcionesDe(pieza, { ...base, elegidos })).filter(({ todos }) => todos.length > 0);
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
      return { text: [...partes, ...avisos].join(' '), setup: { productos, total: suma } };
    }
  }
  const basico = probar(minimo, 'todos', null);
  const con = elegidos.length > 0 ? ` con ${elegidos.map((p) => `**${p.name}**`).join(' y ')}` : '';
  return {
    text: [`Con ${formatearPrecio(tope)} no alcanza para un setup ${nombre}${con}. Lo mínimo del catálogo parte en ${formatearPrecio(total(basico))}.`, ...avisos].join(' '),
    minimo: { productos: basico, total: total(basico) },
  };
}

/** Setup para un uso ('gamer', 'pc'…) y un presupuesto. Trae `setup` solo si el dinero alcanza; si no, `minimo`. */
export const armarSetup = (id, tope) => armar(USOS.find((uso) => uso.id === id), tope) ?? { text: 'Ahora no queda stock para armarlo completo.' };
