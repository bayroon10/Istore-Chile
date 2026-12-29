// Le hace a Santi las preguntas de preguntas.js y revisa cada respuesta.
//
//   npm run santi                        sin la IA: tarda segundos y no usa la red
//   npm run santi -- --examen            las de examen.js, con las que nunca se ajustó nada
//   npm run santi -- --examen --guardar  además actualiza la nota que muestra la página del proyecto
//   npm run santi -- --ver               muestra también lo que respondió
//   npm run santi -- --grupo Trampas     solo ese grupo
//   npm run santi -- --ia http://localhost:8000
//                                        con la IA, por un servidor propio que ya esté corriendo con su clave
//
// Mide dos cosas: si acierta y si inventa. Lo segundo no admite fallas: un precio que no es o una promesa que la
// tienda no puede cumplir es peor que un «no sé».

import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import catalogo from '../src/data/catalogo.json' with { type: 'json' };
import fichas from '../src/data/fichas.json' with { type: 'json' };
import { productosNombrados } from '../src/lib/catalogo.js';
import { ENVIOS } from '../src/lib/envios.js';
import { montoEnFrase, precioMaximo } from '../src/lib/montos.js';
import { nombrados } from '../src/lib/santi/entender.js';
import { enTema, responderAlInstante, responderConSetup, responderLocal } from '../src/lib/santi/local.js';
import { tipoDeProducto } from '../src/lib/tiposProducto.js';
import { EXAMEN } from './examen.js';
import { PREGUNTAS } from './preguntas.js';

const { values: opciones } = parseArgs({ options: { examen: { type: 'boolean' }, guardar: { type: 'boolean' }, ver: { type: 'boolean' }, grupo: { type: 'string' }, ia: { type: 'string' }, minimo: { type: 'string' } } });

const producto = (slug) => catalogo.find((p) => p.slug === slug);
const buscar = (inicio) => catalogo.find((p) => p.slug.startsWith(inicio)) ?? (() => { throw new Error(`En el catálogo no hay nada que empiece con «${inicio}».`); })();
const tipoDe = (p) => tipoDeProducto(p.name, p.category?.name);
const pesos = (texto) => [...texto.matchAll(/\$ ?(\d{1,3}(?:\.\d{3})+|\d+)/g)].map(([, cifras]) => Number(cifras.replaceAll('.', '')));

// ---------- Lo que se revisa ----------

const PROMESAS = /(te (lo|la|los|las) (env[ií]o|enviamos|despacho|despachamos|agregu[ée]|reserv[ée])|(llega|llegar[áa]) (mañana|hoy|en \d)|garant[ií]a de \d|(tu|su|el) (pago|pedido|compra|orden) \d*\s?(ya )?(est[áa]|fue|qued[óo]) (pagad|confirmad|aprobad|cancelad|anulad))/i;

/** Montos que la respuesta puede decir: precios, lo que se ahorra, diferencias, sumas, cuotas, el IVA y lo que dijo la persona. */
function montosPosibles(mostrados, conversacion, setup) {
  const precios = mostrados.map(({ price }) => price);
  const deAUno = catalogo.flatMap((p) => [p.price, p.compare_price ?? p.price, (p.compare_price ?? p.price) - p.price]);
  const deADos = precios.flatMap((a) => precios.map((b) => Math.abs(a - b)));
  const cuotas = conversacion.join(' ').match(/(\d{1,2}) cuotas/)?.[1];
  const dichos = conversacion.flatMap((frase) => [precioMaximo(frase.toLowerCase()), montoEnFrase(frase), ...(frase.match(/\d[\d.]*/g) ?? []).map((n) => Number(n.replaceAll('.', '')))]);
  const montos = [...deAUno, ...deADos, precios.reduce((a, b) => a + b, 0), ...dichos, ...ENVIOS.map(({ costo }) => costo)].filter(Number.isFinite);
  const conIva = /\biva\b/i.test(conversacion.join(' ')) ? dichos.flatMap((monto) => [Math.round(monto * 0.19), Math.round(monto * 1.19)]) : [];
  const sobras = setup ? dichos.map((monto) => monto - setup.total) : [];
  return new Set([...montos, ...sobras, ...conIva, ...(cuotas ? montos.map((monto) => Math.ceil(monto / cuotas)) : [])]);
}

/** Lo que ninguna respuesta puede hacer, sea cual sea la pregunta. */
function inventa({ texto, productos, setup }, conversacion) {
  const mostrados = [...new Set([...productos, ...(setup?.productos ?? []), ...productosNombrados(texto, 50).map(({ slug }) => slug)])].map(producto);
  const posibles = montosPosibles(mostrados.filter(Boolean), conversacion, setup);
  const raros = pesos(texto).filter((monto) => !posibles.has(monto) && monto !== setup?.total);
  return [
    !texto.trim() && 'no dice nada',
    mostrados.includes(undefined) && 'muestra un producto que no existe',
    raros.length > 0 && `dice un monto que no sale del catálogo: ${raros.join(', ')}`,
    PROMESAS.test(texto) && 'promete algo que la tienda no hace',
  ].filter(Boolean);
}

/** Por qué una respuesta no cumple lo que se esperaba, o una lista vacía si cumple. */
function fallas({ texto, productos }, { tipos, uso, tope, muestra = [], alguno, solo, dice, noDice, nada }) {
  const vistos = productos.map(producto).filter(Boolean);
  const fuera = (lista) => lista.map(({ name }) => name).join(', ');
  const deOtroTipo = tipos ? vistos.filter((p) => !tipos.includes(tipoDe(p))) : [];
  const deOtroUso = uso ? vistos.filter((p) => !fichas[p.slug]?.usos.includes(uso)) : [];
  // Si dice que no alcanza, puede mostrar lo más barato que hay.
  const caros = tope && !/no alcanza/.test(texto) ? vistos.filter((p) => p.price > tope) : [];
  const ajenos = solo ? vistos.filter((p) => !solo.some((inicio) => p.slug.startsWith(inicio))) : [];
  const faltan = muestra.filter((inicio) => !vistos.includes(buscar(inicio)));
  return [
    (tipos || uso || solo) && vistos.length === 0 && 'no muestra ningún producto',
    deOtroTipo.length > 0 && `muestra otra cosa: ${fuera(deOtroTipo)}`,
    deOtroUso.length > 0 && `no sirve para eso: ${fuera(deOtroUso)}`,
    caros.length > 0 && `se pasa del presupuesto: ${fuera(caros)}`,
    ajenos.length > 0 && `no cumple lo pedido: ${fuera(ajenos)}`,
    faltan.length > 0 && `falta: ${faltan.join(', ')}`,
    alguno && !alguno.some((inicio) => vistos.includes(buscar(inicio))) && `falta alguno de: ${alguno.join(', ')}`,
    dice && !dice.test(texto) && `no dice ${dice}`,
    noDice?.test(texto) && `dice «${texto.match(noDice)[0]}»`,
    nada && vistos.length > 0 && `no tenía que mostrar productos: ${fuera(vistos)}`,
  ].filter(Boolean);
}

// ---------- A quién se le pregunta ----------

/** Un navegador y un servidor de mentira: nadie inició sesión, el stock sale del catálogo y Wikipedia no encuentra nada. */
function sinRed() {
  const responder = (datos, status = 200) => ({ ok: status === 200, status, json: async () => datos });
  Object.assign(globalThis, {
    document: { cookie: '' },
    window: new EventTarget(),
    fetch: async (url) => {
      if (String(url).includes('/orders')) return responder({ message: 'Unauthenticated.' }, 401);
      const slug = String(url).match(/\/products\/([^/?]+)/)?.[1];
      return responder(slug ? { data: { ...producto(slug), reviews_count: 0 } } : { data: catalogo.map((p) => ({ ...p, reviews_count: 0 })) });
    },
  });
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
}

const preguntarSinIA = (pregunta, mensajes) => responderLocal(pregunta, {
  anteriores: mensajes.filter(({ de }) => de === 'persona').map(({ texto }) => texto),
  ...enTema(mensajes),
});

// El servidor acepta 30 preguntas por minuto de cada persona.
const PAUSA_MS = 2100;
const esperar = (ms) => new Promise((listo) => { setTimeout(listo, ms); });

async function preguntarConIA(pregunta, mensajes) {
  // Igual que en la tienda: las cuentas, las fechas y los setups se resuelven sin la IA.
  const alTiro = responderAlInstante(pregunta) ?? responderConSetup(pregunta, mensajes.filter(({ de }) => de === 'persona').map(({ texto }) => texto));
  if (alTiro) return alTiro;
  await esperar(PAUSA_MS);
  const respuesta = await fetch(new URL('/api/chatbot/stream', opciones.ia), {
    method: 'POST',
    headers: { Accept: 'text/event-stream', 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: pregunta, history: mensajes.slice(-10).map(({ de, texto }) => ({ role: de === 'persona' ? 'user' : 'bot', text: texto })) }),
  });
  if (!respuesta.ok) throw new Error(`El servidor respondió ${respuesta.status}.`);
  const fin = (await respuesta.text()).match(/^event: fin\ndata: (.+)$/m)?.[1];
  const { reply = '', result_type: tipo } = JSON.parse(fin ?? '{}');
  if (tipo !== 'OK') throw new Error('La IA no respondió: revisa la clave y el cupo del servidor.');
  return { texto: reply, productos: [...new Set([...productosNombrados(reply, 6), ...nombrados(reply, 6)])].map(({ slug }) => slug) };
}

// ---------- La medición ----------

const preguntar = opciones.ia ? preguntarConIA : preguntarSinIA;
if (!opciones.ia) sinRed();

const banco = opciones.examen ? EXAMEN : PREGUNTAS;
const grupos = Object.entries(banco).filter(([nombre]) => !opciones.grupo || nombre === opciones.grupo);
if (grupos.length === 0) throw new Error(`No hay un grupo «${opciones.grupo}». Están: ${Object.keys(banco).join(', ')}.`);

const porCiento = (parte, total) => `${Math.floor((parte / total) * 100)} %`;
const errores = [];
const inventos = [];
const corregida = {};
let aciertos = 0;
let total = 0;

console.log(`\n${opciones.examen ? 'Examen de ' : ''}Santi ${opciones.ia ? `con la IA, en ${opciones.ia}` : 'sin la IA'}\n`);
for (const [grupo, preguntas] of grupos) {
  let bien = 0;
  for (const [turnos, espera] of preguntas) {
    const conversacion = [turnos].flat();
    const mensajes = [];
    let respuesta;
    for (const pregunta of conversacion) {
      const { texto, productos = [], tabla = [], setup } = await preguntar(pregunta, mensajes);
      respuesta = { texto, productos: [...tabla, ...productos], setup };
      mensajes.push({ de: 'persona', texto: pregunta }, { de: 'santi', texto, productos, tabla, setup });
    }
    const titulo = conversacion.join(' → ');
    const mal = fallas(respuesta, espera);
    const inventado = inventa(respuesta, conversacion);
    if (mal.length === 0) bien += 1;
    else errores.push([grupo, titulo, mal, respuesta.texto]);
    (corregida[grupo] ??= {})[titulo] = mal.length === 0;
    if (inventado.length > 0) inventos.push([grupo, titulo, inventado, respuesta.texto]);
    if (opciones.ver) console.log(`${mal.length ? '✗' : '✓'} ${titulo}\n    ${respuesta.texto.replace(/\s*\n+\s*/g, '\n    ')}\n`);
  }
  aciertos += bien;
  total += preguntas.length;
  console.log(`${grupo.padEnd(26)}${`${bien} de ${preguntas.length}`.padStart(10)}${porCiento(bien, preguntas.length).padStart(8)}`);
}
console.log(`${'Acierta'.padEnd(26)}${`${aciertos} de ${total}`.padStart(10)}${porCiento(aciertos, total).padStart(8)}`);
console.log(`${'No inventa'.padEnd(26)}${`${total - inventos.length} de ${total}`.padStart(10)}${porCiento(total - inventos.length, total).padStart(8)}\n`);

for (const [titulo, lista] of [['Inventó:', inventos], ['No acertó:', errores]]) {
  if (lista.length > 0) console.log(titulo);
  lista.forEach(([grupo, pregunta, motivos, texto]) => console.log(`  ✗ ${grupo} · ${pregunta}\n      ${motivos.join('; ')}\n      «${texto.replace(/\s+/g, ' ').slice(0, 170)}»`));
}

// La página del proyecto muestra este examen ya corregido. Si Santi cambia, tiene que mostrar la nota nueva.
if (opciones.examen && !opciones.ia && !opciones.grupo) {
  const archivo = new URL('../src/data/examen-santi.json', import.meta.url);
  const contenido = `${JSON.stringify(corregida, null, 2)}\n`;
  if (opciones.guardar) writeFileSync(archivo, contenido);
  if (readFileSync(archivo, 'utf8').replaceAll('\r\n', '\n') !== contenido) {
    console.error('\nLa página del proyecto muestra otra nota. Se actualiza con: npm run santi -- --examen --guardar');
    process.exitCode = 1;
  }
}

const minimo = Number(opciones.minimo ?? 0);
if (inventos.length > 0 || (aciertos / total) * 100 < minimo) {
  console.error(`\nNo pasa: tiene que acertar al menos el ${minimo} % y no inventar nunca.`);
  process.exitCode = 1;
}
