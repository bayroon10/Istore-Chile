import api, { conCsrf } from '../api.js';

// Conversación con la IA del servidor. La respuesta llega en vivo (Server-Sent Events): primero lo
// que Santi va consultando, luego el texto de a poco y al final la respuesta completa.

const ESPERA_MS = 25_000;
// Lo que responde un servidor que todavía no tiene la versión en vivo.
const NO_EXISTE = [401, 404, 405];

let enVivo = true;

async function* leerEventos(respuesta) {
  const lector = respuesta.body.pipeThrough(new TextDecoderStream()).getReader();
  let resto = '';
  for (;;) {
    const { value, done } = await lector.read();
    if (done) return;
    const bloques = (resto + value).split('\n\n');
    resto = bloques.pop();
    for (const bloque of bloques) {
      const evento = bloque.match(/^event: (.+)$/m)?.[1];
      const datos = bloque.match(/^data: (.+)$/m)?.[1];
      if (evento && datos) yield [evento, JSON.parse(datos)];
    }
  }
}

/**
 * Pregunta a la IA y devuelve su respuesta final. Avisa cada trozo de texto y cada consulta que hace.
 * Falla si el servidor no puede responder, si se queda en silencio o si se cancela con `senal`.
 */
export async function conversar({ mensaje, historial, foto, viendo }, { senal, alTexto, alPaso }) {
  const corte = new AbortController();
  const cancelar = () => corte.abort(senal.reason);
  senal.addEventListener('abort', cancelar);
  let reloj;
  const vigilar = () => {
    clearTimeout(reloj);
    reloj = setTimeout(() => corte.abort(new Error('Santi tardó demasiado.')), ESPERA_MS);
  };
  vigilar();

  try {
    if (enVivo) {
      const respuesta = await conCsrf(api.getXsrfToken(), (token) => fetch('/api/chatbot/stream', {
        method: 'POST',
        headers: { Accept: 'text/event-stream', 'Content-Type': 'application/json', ...(token && { 'X-XSRF-TOKEN': token }) },
        body: JSON.stringify({ message: mensaje, history: historial, ...(foto && { photo: foto }), ...(viendo && { viewing: viendo }) }),
        credentials: 'include',
        signal: corte.signal,
      }));
      if (respuesta.ok && respuesta.headers.get('content-type')?.includes('text/event-stream')) {
        for await (const [evento, datos] of leerEventos(respuesta)) {
          vigilar();
          if (evento === 'texto') alTexto(datos.t);
          if (evento === 'paso') alPaso(datos);
          if (evento === 'fin') return datos;
        }
        throw new Error('La respuesta se cortó antes de terminar.');
      }
      if (!respuesta.ok && !NO_EXISTE.includes(respuesta.status)) throw new Error(`El servidor respondió ${respuesta.status}.`);
      enVivo = false;
    }

    if (foto) throw new Error('Esta versión del servidor no recibe fotos.');
    const vencido = new Promise((_, rechazar) => corte.signal.addEventListener('abort', () => rechazar(corte.signal.reason)));
    return await Promise.race([
      api.post('/chatbot', { message: mensaje.slice(0, 500), history: historial.map(({ role, text }) => ({ role, text: text.slice(0, 2000) })) }),
      vencido,
    ]);
  } finally {
    clearTimeout(reloj);
    senal.removeEventListener('abort', cancelar);
  }
}
