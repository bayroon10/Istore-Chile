import copia from '../data/catalogo.json' with { type: 'json' };
import { tipoDeProducto } from './tiposProducto.js';

// Copia del catálogo que viaja con el sitio. Se muestra mientras responde el servidor, que puede
// tardar cerca de un minuto en despertar. Se actualiza con `npm run catalogo`.

export const normalizar = (texto = '') => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Alterna las categorías: el más nuevo de cada una, después el segundo de cada una, y así. */
export function intercalar(lista) {
  const grupos = {};
  lista.forEach((p) => (grupos[p.category?.slug] ??= []).push(p));
  const columnas = Object.values(grupos);
  const filas = Math.max(0, ...columnas.map((grupo) => grupo.length));
  return Array.from({ length: filas }, (_, i) => columnas.map((grupo) => grupo[i])).flat().filter(Boolean);
}

/** Corre cada fila de cuatro un puesto, para que los muros del mismo color no queden en columna. */
export const alternarMuros = (lista) => lista.map((_, i) => {
  const fila = Math.floor(i / 4) * 4;
  const largo = Math.min(4, lista.length - fila);
  return lista[fila + ((i - fila + fila / 4) % largo)];
});

/** Productos de la copia que calzan con los filtros de la tienda. */
export function filtrarCopia({ busqueda = '', categoria = 'Todas', orden = '', ofertas = false } = {}) {
  const texto = normalizar(busqueda.trim());
  const lista = copia.filter((p) => (
    (categoria === 'Todas' || p.category?.slug === categoria)
    && (!ofertas || p.compare_price > p.price)
    && normalizar(p.name).includes(texto)
  ));
  if (orden === 'price_asc') lista.sort((a, b) => a.price - b.price);
  if (orden === 'price_desc') lista.sort((a, b) => b.price - a.price);
  return orden === 'variado' ? intercalar(lista) : lista;
}

export const productoDeCopia = (slug) => copia.find((p) => p.slug === slug) ?? null;

/** Los productos de la copia con estos slugs, en el mismo orden. */
export const productosDeCopia = (slugs) => slugs.map(productoDeCopia).filter(Boolean);

/** Otros productos del mismo tipo y, si faltan, de la misma categoría, con precio parecido. */
export function productosParecidos(producto, maximo = 4) {
  const tipo = tipoDeProducto(producto.name, producto.category?.name);
  const distancia = (p) => Math.abs(p.price - producto.price);
  const mismoTipo = (p) => tipoDeProducto(p.name, p.category?.name) === tipo;
  return copia
    .filter((p) => p.slug !== producto.slug && p.category?.slug === producto.category?.slug)
    .sort((a, b) => mismoTipo(b) - mismoTipo(a) || distancia(a) - distancia(b))
    .slice(0, maximo);
}

/** Productos que un texto nombra completos, en el orden en que aparecen. */
export function productosNombrados(texto, maximo = 3) {
  const limpio = normalizar(texto);
  return copia
    .map((p) => ({ p, posicion: limpio.indexOf(normalizar(p.name)) }))
    .filter(({ posicion }) => posicion >= 0)
    .sort((a, b) => a.posicion - b.posicion)
    .slice(0, maximo)
    .map(({ p }) => p);
}

// Cómo pide la gente cada tipo de producto. El texto llega sin tildes y en minúsculas.
const PEDIDOS = [
  [/audifono|auricular|headset/, ['audifonos', 'buds']],
  [/\bbuds\b|in-? ?ear/, ['buds']],
  [/microfono/, ['microfono', 'inalambrico']],
  [/notebook|laptop|portatil|computador|macbook/, ['laptop']],
  [/monitor|pantalla/, ['monitor', 'curvo']],
  [/teclado/, ['teclado']],
  [/mouse|raton/, ['mouse']],
  [/camara|webcam/, ['camara']],
  [/tarjeta (de video|grafica)|grafica|\bgpu\b/, ['gpu']],
  [/procesador|\bcpu\b/, ['cpu']],
  [/memoria|\bram\b/, ['ram']],
  [/\bssd\b|disco|almacenamiento/, ['ssd']],
  [/fuente/, ['fuente']],
  [/placa/, ['placa']],
  [/disipador|\bcooler\b/, ['disipador']],
  [/interfaz de audio|tarjeta de sonido/, ['interfaz']],
  [/tableta/, ['tableta']],
  [/brazo|soporte (para|de) (monitor|pantalla)/, ['brazo']],
  [/botonera/, ['botonera']],
];

const PALABRAS_COMUNES = new Set(['para', 'tienen', 'tienes', 'stock', 'quiero', 'busco', 'necesito', 'algo', 'menos', 'hasta', 'barato', 'cuanto', 'cuesta', 'precio', 'mas', 'pro', 'ultra', 'los', 'las', 'del', 'una', 'uno', 'que', 'con', 'por', 'hay', 'gen', 'plus', 'tech', 'usb', 'core', 'mil', 'laptop', 'notebook', 'monitor', 'mouse', 'keyboard', 'caro', 'mejor', 'economico', 'comprar', 'recomiendas', 'recomienda']);

/** "menos de 500 mil", "hasta $300.000" o "bajo 1,5 millones" → precio máximo en pesos. */
export function precioMaximo(texto) {
  const calce = texto.match(/(?:menos de|hasta|bajo|maximo|max)\s*\$?\s*(\d[\d.]*(?:,\d+)?)\s*(mil\b|lucas?\b|k\b|millon(?:es)?\b|palos?\b)?/);
  if (!calce) return Infinity;
  const numero = Number(calce[1].replace(/\./g, '').replace(',', '.'));
  if (/^(millon|palo)/.test(calce[2] ?? '')) return numero * 1_000_000;
  return calce[2] ? numero * 1000 : numero;
}

/** Tipos de producto que menciona una frase: "un mouse" → ['mouse']. */
export const tiposEnFrase = (frase) => PEDIDOS.filter(([patron]) => patron.test(normalizar(frase))).flatMap(([, tipos]) => tipos);

/** Busca en la copia lo que pide una frase. Es el respaldo de Santi cuando la IA no responde. */
export function buscarEnFrase(frase, { maximo = 3, tipos = tiposEnFrase(frase) } = {}) {
  const texto = normalizar(frase);
  const palabras = texto.split(/[^a-z0-9-]+/).filter((palabra) => palabra.length > 2 && !PALABRAS_COMUNES.has(palabra));
  const tope = precioMaximo(texto);
  const sentido = /mas car[oa]|mejor|tope de linea|premium/.test(texto) ? -1 : 1;

  return copia
    .map((p) => {
      const nombre = normalizar(p.name).split(/[^a-z0-9-]+/);
      const coincidencias = palabras.filter((palabra) => nombre.includes(palabra)).length;
      return { p, puntos: coincidencias * 2 + (tipos.includes(tipoDeProducto(p.name, p.category?.name)) ? 1 : 0) };
    })
    .filter(({ p, puntos }) => p.price <= tope && (puntos > 0 || (tope < Infinity && tipos.length === 0 && palabras.every((palabra) => /^\d/.test(palabra)))))
    .sort((a, b) => b.puntos - a.puntos || (a.p.price - b.p.price) * sentido)
    .slice(0, maximo)
    .map(({ p }) => p);
}
