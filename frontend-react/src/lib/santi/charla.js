import { productosDeCopia, productosNombrados } from '../catalogo.js';
import { menosMovimiento } from '../movimiento.js';
import { conversar } from './conexion.js';
import { nombrados } from './entender.js';
import { alguienMira, cambiar, cambiarCharlas, escribirEn, fotos, leer, mensajesDe } from './estado.js';
import { enTema, responderAlInstante, responderConSetup, responderLocal } from './local.js';

// Pregunta y respuesta: primero lo que se sabe al tiro, después la IA y, si ella falla, lo que Santi sabe por su cuenta.

const MENSAJES_DE_CONTEXTO = 10;
// Si la IA falla, las preguntas siguientes se responden sin ella durante este rato.
const PAUSA_SIN_IA_MS = 60_000;

let relojSinIA;
export function pausarIA() {
  clearTimeout(relojSinIA);
  relojSinIA = setTimeout(() => cambiar({ sinIA: false }), PAUSA_SIN_IA_MS);
  cambiar({ sinIA: true });
}

let enCurso = null;
export const detener = () => leer().avance?.corte.abort(new DOMException('Detenido', 'AbortError'));

export function borrar(id) {
  const { avance, charlas, actual } = leer();
  if (avance?.charla === id) detener();
  cambiarCharlas(charlas.filter((c) => c.id !== id), actual === id ? { actual: null } : {});
}

export function borrarTodo() {
  detener();
  cambiarCharlas([], { actual: null });
}

/** Muestra el texto como si se fuera escribiendo; si llega más rápido, se apura. */
function maquinaDeEscribir(alMostrar) {
  let mostrado = '';
  let pendiente = '';
  let reloj = null;
  let alTerminar = null;
  const avanzar = () => {
    const deGolpe = document.hidden || menosMovimiento();
    const cuantos = deGolpe ? pendiente.length : Math.max(2, Math.ceil(pendiente.length / 14));
    mostrado += pendiente.slice(0, cuantos);
    pendiente = pendiente.slice(cuantos);
    reloj = pendiente ? setTimeout(avanzar, 16) : null;
    alMostrar(mostrado);
    if (!reloj) alTerminar?.();
  };
  return {
    escribir(texto) {
      pendiente += texto;
      if (pendiente) reloj ??= setTimeout(avanzar, 16);
    },
    borrar() {
      clearTimeout(reloj);
      reloj = null;
      mostrado = '';
      pendiente = '';
      alMostrar('');
    },
    terminar: () => new Promise((listo) => { if (reloj) alTerminar = listo; else listo(); }),
    escrito: () => mostrado,
    vacia: () => !mostrado && !pendiente,
    parar: () => clearTimeout(reloj),
  };
}

/** Productos que nombra la IA. Los apodos solo cuentan si ella misma los consultó en la tienda. */
function productosDe(texto, pasos) {
  // Los que nombra al hablar de un pedido ya los compró: no hay que ofrecerlos de nuevo.
  if (pasos.some(({ accion }) => accion === 'get_my_orders') && pasos.every(({ productos }) => !productos?.length)) return [];
  const consultados = new Set(pasos.flatMap((paso) => paso.productos ?? []).map(({ slug }) => slug));
  const slugs = [...productosNombrados(texto, 4), ...nombrados(texto, 6).filter((p) => consultados.has(p.slug))].map(({ slug }) => slug);
  return [...new Set(slugs)].slice(0, 4);
}

/** Lo que la IA lee de un mensaje anterior. Los productos de un setup se ven en la ficha, no en el texto. */
function contado({ texto, foto, setup }) {
  if (foto) return `${texto} (adjuntó una foto)`;
  return setup ? `${texto} Lleva: ${productosDeCopia(setup.productos).map(({ name }) => name).join(', ')}.` : texto;
}

async function consultarIA({ pregunta, foto, viendo, previos }, maquina, senal) {
  const pasos = [];
  const alPaso = (datos) => {
    if (senal.aborted) return;
    pasos[datos.id] = { ...pasos[datos.id], ...datos, listo: Boolean(datos.productos) || datos.listo };
    cambiar({ avance: { ...leer().avance, pasos: [...pasos] } });
  };
  const historial = previos
    .filter(({ texto }) => texto)
    .slice(-MENSAJES_DE_CONTEXTO)
    .map((mensaje) => ({ role: mensaje.de === 'persona' ? 'user' : 'bot', text: contado(mensaje) }));

  const { reply, result_type: tipo, draft } = await conversar({ mensaje: pregunta || '¿Qué ves en esta foto?', historial, foto, viendo }, { senal, alTexto: maquina.escribir, alPaso });
  if (!reply || tipo === 'SAFE_RETRY') throw new Error('La IA no pudo responder.');
  // El servidor antiguo entrega todo al final. Si ya llegó texto, aunque no se alcance a ver, no se escribe de nuevo.
  if (maquina.vacia()) maquina.escribir(reply);
  const hechos = pasos.filter(Boolean);
  return {
    texto: reply,
    productos: productosDe(reply, hechos),
    pasos: hechos,
    borrador: draft ?? undefined,
    enlace: hechos.some(({ accion }) => accion === 'get_my_orders') ? ['/mi-cuenta', 'Ver mis pedidos'] : undefined,
  };
}

async function responder(id, { pregunta, foto, viendo }) {
  const previos = leer().charlas.find((c) => c.id === id).mensajes.slice(0, -1);
  const anteriores = previos.filter(({ de }) => de === 'persona').map(({ texto }) => texto);
  const corte = new AbortController();
  const { signal: senal } = corte;
  const maquina = maquinaDeEscribir((texto) => leer().avance && cambiar({ avance: { ...leer().avance, texto } }));
  cambiar({ avance: { charla: id, pasos: [], texto: '', corte } });

  let respuesta = foto ? null : responderAlInstante(pregunta) ?? responderConSetup(pregunta, anteriores);
  if (!respuesta && !leer().sinIA) {
    try {
      respuesta = await consultarIA({ pregunta, foto, viendo, previos }, maquina, senal);
    } catch {
      if (!senal.aborted) {
        maquina.borrar();
        pausarIA();
        cambiar({ avance: { charla: id, pasos: [], texto: '', corte } });
      }
    }
  }
  if (!respuesta && !senal.aborted) {
    respuesta = foto
      ? { texto: 'Para mirar fotos necesito la IA, y ahora no está disponible. Cuéntame qué aparece y te ayudo igual.' }
      : await responderLocal(pregunta, { anteriores, ...enTema(previos, viendo), senal }).catch(() => ({ texto: 'Algo falló y no pude responder. ¿Me lo preguntas de otra forma?' }));
    respuesta = { ...respuesta, local: true };
  }

  if (!senal.aborted) {
    if (!respuesta.pasos) maquina.escribir(respuesta.texto);
    await Promise.race([maquina.terminar(), new Promise((listo) => senal.addEventListener('abort', listo))]);
  }
  maquina.parar();
  if (!leer().avance) return null;
  if (senal.aborted) respuesta = { texto: maquina.escrito(), pasos: leer().avance.pasos.filter(Boolean), detenida: true };

  const mensaje = { id: crypto.randomUUID(), de: 'santi', ...respuesta };
  escribirEn(id, [...(leer().charlas.find((c) => c.id === id)?.mensajes ?? []), mensaje]);
  cambiar({ avance: null, sinLeer: !alguienMira() });
  return mensaje;
}

/** Envía una pregunta y devuelve la respuesta de Santi. Si todavía estaba respondiendo otra, la detiene. */
export async function enviar(texto, { foto, viendo } = {}) {
  const pregunta = texto.trim();
  if (!pregunta && !foto) return null;
  if (enCurso) {
    detener();
    await enCurso;
  }

  const previos = mensajesDe(leer());
  const id = previos.length > 0 ? leer().actual : crypto.randomUUID();
  const mensaje = { id: crypto.randomUUID(), de: 'persona', texto: pregunta, foto: foto?.miniatura };
  if (foto) fotos.set(mensaje.id, foto);
  if (previos.length > 0) escribirEn(id, [...previos, mensaje]);
  else cambiarCharlas([{ id, titulo: (pregunta || 'Una foto').slice(0, 80), fecha: Date.now(), mensajes: [mensaje] }, ...leer().charlas.filter((c) => c.mensajes.length > 0)], { actual: id });

  enCurso = responder(id, { pregunta, foto: foto?.datos, viendo });
  const respuesta = await enCurso;
  enCurso = null;
  return respuesta;
}

/** Quita desde ese mensaje en adelante y pregunta otra vez, con el mismo texto o uno corregido. */
export function preguntarDeNuevo(idMensaje, { texto, viendo } = {}) {
  const mensajes = mensajesDe(leer());
  const lugar = mensajes.findIndex((m) => m.id === idMensaje);
  if (lugar < 0) return null;
  escribirEn(leer().actual, mensajes.slice(0, lugar));
  return enviar(texto ?? mensajes[lugar].texto, { foto: fotos.get(idMensaje), viendo });
}

/** Vuelve a hacerle a la IA la última pregunta, sin esperar a que termine la pausa. */
export function reintentarIA(viendo) {
  cambiar({ sinIA: false });
  const ultima = mensajesDe(leer()).findLast(({ de }) => de === 'persona');
  return ultima ? preguntarDeNuevo(ultima.id, { viendo }) : null;
}
