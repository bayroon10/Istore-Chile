import copia from '../data/catalogo.json' with { type: 'json' };
import { normalizar } from './catalogo.js';
import { formatearPrecio } from './formato.js';
import { tipoDeProducto } from './tiposProducto.js';

// Arma un conjunto de productos para un uso y un presupuesto, con los precios del catálogo.
// Las piezas van por prioridad: si el dinero no alcanza, se quitan desde el final.
const USOS = [
  { id: 'streaming', nombre: 'para streaming', patron: /stream|twitch|youtube|podcast|contenido/, piezas: ['microfono', 'camara', 'audifonos', 'botonera'] },
  { id: 'gamer', nombre: 'gamer', patron: /gamer|gaming|jugar|juegos/, piezas: ['mouse', 'teclado', 'audifonos', 'monitor'] },
  { id: 'musica', nombre: 'para hacer música', patron: /musica|grabar|produccion|estudio en casa|home studio/, piezas: ['interfaz', 'microfono', 'audifonos'] },
  { id: 'diseno', nombre: 'para diseñar', patron: /disen|dibuj|ilustra|editar/, piezas: ['tableta', 'mouse', 'monitor'] },
  { id: 'trabajo', nombre: 'para trabajar', patron: /oficina|trabaj|programar|home office|teletrabajo|estudiar|escritorio/, piezas: ['mouse', 'teclado', 'monitor', 'brazo'] },
  // La placa del catálogo es para Intel, así que el procesador también debe serlo.
  { id: 'pc', nombre: 'de PC por partes', patron: /\bpc\b|computador|torre/, piezas: ['cpu', 'placa', 'ram', 'ssd', 'fuente', 'disipador', 'gpu'], excluir: /ryzen/i, minimo: 6, nota: 'No incluye el gabinete, porque no hay en el catálogo.' },
];

const PIDE_SETUP = /set ?up|\barm(a|ame|ar|arme|emos)\b|\bkit\b|\bpack\b|\bcombo\b|equipar|todo lo necesario/;
const SEGUIMIENTO = /^(y )?(con|por|si tengo|tengo|hasta|mejor con|y si)\b/;

/** «1,5 millones», «800 mil», «un palo y medio» o «$1.200.000» → pesos, o null. */
export function montoEnFrase(frase) {
  // «4K» y «8K» son resoluciones, no miles de pesos.
  const texto = normalizar(frase).replace(/\b[248] ?k\b/g, ' ').replace(/medio (millon|palo)/, '0,5 $1').replace(/\bun (millon|palo)/, '1 $1');
  const calce = texto.match(/(\d[\d.]*(?:,\d+)?)\s*(mil\b|lucas?\b|k\b|millon(?:es)?\b|palos?\b)(\s+y medio)?/);
  if (calce) {
    const numero = Number(calce[1].replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')) + (calce[3] ? 0.5 : 0);
    return Math.round(numero * (/^(millon|palo)/.test(calce[2]) ? 1_000_000 : 1000));
  }
  const entero = texto.match(/\$?\s*(\d{1,3}(?:\.\d{3})+|\d{5,})/);
  return entero ? Number(entero[1].replace(/\./g, '')) : null;
}

const total = (productos) => productos.reduce((suma, p) => suma + p.price, 0);

/** La combinación, con un producto por pieza, que más aprovecha el tope. Sin tope, la más barata. */
function mejorCombinacion(opciones, tope) {
  let mejor = null;
  const probar = (i, elegidos, suma) => {
    if (suma > (tope ?? Infinity)) return;
    if (i === opciones.length) {
      if (!mejor || (tope ? suma > total(mejor) : suma < total(mejor))) mejor = elegidos;
      return;
    }
    opciones[i].forEach((p) => probar(i + 1, [...elegidos, p], suma + p.price));
  };
  probar(0, [], 0);
  return mejor;
}

function armar({ nombre, piezas, excluir, minimo = 2, nota }, tope) {
  const opciones = piezas
    .map((pieza) => copia.filter((p) => p.stock > 0 && !excluir?.test(p.name) && tipoDeProducto(p.name, p.category?.name) === pieza))
    .filter((lista) => lista.length > 0);

  for (let cuantas = opciones.length; cuantas >= minimo; cuantas -= 1) {
    const productos = mejorCombinacion(opciones.slice(0, cuantas), tope);
    if (productos) {
      const suma = total(productos);
      const partes = [`Te armé un setup ${nombre} con ${productos.length} productos por ${formatearPrecio(suma)}.`];
      if (tope) partes.push(tope === suma ? 'Usa justo tu presupuesto.' : `Te sobran ${formatearPrecio(tope - suma)}.`);
      else partes.push('Es la combinación más económica; dime tu presupuesto y la ajusto.');
      if (nota) partes.push(nota);
      return { text: partes.join(' '), setup: { productos, total: suma } };
    }
  }
  const basico = total(mejorCombinacion(opciones.slice(0, minimo), null));
  return { text: `Con ${formatearPrecio(tope)} no alcanza para un setup ${nombre}. Lo mínimo del catálogo parte en ${formatearPrecio(basico)}.` };
}

/** Setup para un uso ('gamer', 'pc'…) y un presupuesto. Trae `setup` solo si el dinero alcanza. */
export const armarSetup = (id, tope) => armar(USOS.find((uso) => uso.id === id), tope);

/** Respuesta con un setup armado, o null si la frase no pide uno. `anteriores` permite seguir con «¿y con 2 millones?». */
export function responderSetup(pregunta, anteriores = []) {
  const texto = normalizar(pregunta).replace(/[¿?¡!]/g, ' ').trim();
  const usoDe = (frase) => USOS.find(({ patron }) => patron.test(normalizar(frase)));
  const pide = (frase) => PIDE_SETUP.test(normalizar(frase));
  const tope = montoEnFrase(texto);

  if (pide(texto)) {
    const uso = usoDe(texto);
    return uso ? armar(uso, tope) : { text: '¡Te lo armo! ¿Para qué lo usarías?', opciones: ['Setup gamer con 1 millón', 'Setup para streaming con 800 mil', 'Setup para trabajar con 1 millón', 'Armar un PC con 3 millones'] };
  }
  const previo = anteriores.findLast((frase) => pide(frase) && usoDe(frase));
  return previo && tope && SEGUIMIENTO.test(texto) ? armar(usoDe(previo), tope) : null;
}
