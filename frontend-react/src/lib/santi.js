const EVENTO = 'santi:abrir';

/** Abre el chat desde cualquier parte y, si se entrega, envía una pregunta. */
export function abrirSanti(pregunta) {
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: pregunta }));
}

export function alAbrirSanti(accion) {
  const escuchar = (evento) => accion(evento.detail);
  window.addEventListener(EVENTO, escuchar);
  return () => window.removeEventListener(EVENTO, escuchar);
}
