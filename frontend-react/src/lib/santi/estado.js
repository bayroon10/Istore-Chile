import { useSyncExternalStore } from 'react';

// Estado de las conversaciones con Santi. Vive fuera de los componentes: así una respuesta sigue
// llegando aunque se cierre el chat o se cambie de página. Se guarda solo en este navegador.

const CLAVE = 'istore_santi';
const MAXIMO_CHARLAS = 30;
const MAXIMO_MENSAJES = 80;
// Al volver otro día se parte con una conversación nueva; la anterior queda en la lista.
const VIGENCIA_MS = 6 * 60 * 60 * 1000;

function leerGuardado() {
  try {
    const charlas = JSON.parse(localStorage.getItem(CLAVE));
    if (Array.isArray(charlas)) return charlas.filter((c) => c?.id && Array.isArray(c.mensajes));
  } catch {
    // Un valor dañado o un navegador sin almacenamiento equivale a no tener conversaciones.
  }
  return [];
}

const guardadas = leerGuardado();
let estado = {
  charlas: guardadas,
  actual: Date.now() - (guardadas[0]?.fecha ?? 0) < VIGENCIA_MS ? guardadas[0].id : null,
  // Lo que Santi está haciendo ahora: { charla, pasos, texto, corte }.
  avance: null,
  sinIA: false,
  sinLeer: false,
  modoVoz: false,
};

const oyentes = new Set();
const suscribir = (avisar) => {
  oyentes.add(avisar);
  return () => oyentes.delete(avisar);
};

export const leer = () => estado;
export const useSanti = () => useSyncExternalStore(suscribir, leer);
export const mensajesDe = ({ charlas, actual }) => charlas.find((c) => c.id === actual)?.mensajes ?? [];

export function cambiar(parte) {
  estado = { ...estado, ...parte };
  oyentes.forEach((avisar) => avisar());
}

// Las fotos completas solo se usan para repetir la pregunta en esta visita.
export const fotos = new Map();

export function olvidar() {
  estado.avance?.corte.abort();
  fotos.clear();
  cambiar({ charlas: [], actual: null, avance: null, sinLeer: false });
  localStorage.removeItem(CLAVE);
}

/** Guarda las conversaciones en el navegador. Si no cabe todo, queda la mitad más nueva, y así hasta que quepa. */
function guardar(charlas) {
  let cuantas = charlas.length;
  while (cuantas >= 0) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(charlas.slice(0, cuantas)));
      return;
    } catch {
      cuantas = cuantas > 0 ? Math.floor(cuantas / 2) : -1;
    }
  }
}

export function cambiarCharlas(charlas, parte = {}) {
  cambiar({ charlas: charlas.slice(0, MAXIMO_CHARLAS), ...parte });
  guardar(estado.charlas);
}

// Si la página se cierra a mitad de una respuesta, queda guardado lo que alcanzó a llegar.
globalThis.addEventListener?.('pagehide', () => {
  const { avance, charlas } = estado;
  if (!avance?.texto) return;
  const cortada = { id: crypto.randomUUID(), de: 'santi', texto: avance.texto, detenida: true };
  guardar(charlas.map((c) => (c.id === avance.charla ? { ...c, mensajes: [...c.mensajes, cortada] } : c)));
});

/** Reemplaza los mensajes de una conversación, que pasa a ser la primera. */
export function escribirEn(id, mensajes, parte) {
  const charla = estado.charlas.find((c) => c.id === id);
  if (!charla) return;
  const cambiada = { ...charla, fecha: Date.now(), mensajes: mensajes.slice(-MAXIMO_MENSAJES) };
  cambiarCharlas([cambiada, ...estado.charlas.filter((c) => c.id !== id)], parte);
}

export const nueva = () => cambiar({ actual: null });
export const elegir = (id) => cambiar({ actual: id });
export const activarVoz = (modoVoz) => cambiar({ modoVoz });

// Cuántas vistas del chat hay en pantalla. Sin ninguna, una respuesta nueva se avisa en el botón.
let vistas = 0;
export const alguienMira = () => vistas > 0;
export function mirarChat() {
  vistas += 1;
  if (estado.sinLeer) cambiar({ sinLeer: false });
  return () => { vistas -= 1; };
}
