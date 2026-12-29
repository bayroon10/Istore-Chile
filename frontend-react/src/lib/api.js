/**
 * Cliente para hablar con la API. Las rutas van a la misma dirección de la tienda y Vercel las manda al servidor.
 * La cuenta se reconoce por una cookie de sesión que este código no puede leer. La que sí puede leer es XSRF-TOKEN:
 * llega junto con ella y hay que devolver su valor en cada cambio, para que otra página no pueda hacerlo por la persona.
 */

import { mensajeDeError, SIN_CONEXION, SIN_COOKIES } from './errores.js';

const API_BASE = '/api';
const CSRF_COOKIE_URL = '/sanctum/csrf-cookie';
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const CODIGO_DE_BOLSA = 'istore_session_id';
let csrfPromise = null;

/** El código al azar de la bolsa de quien no ha entrado a su cuenta, o null si todavía no tiene. */
const getSessionId = () => localStorage.getItem(CODIGO_DE_BOLSA);

function ensureSessionId() {
  if (!getSessionId()) localStorage.setItem(CODIGO_DE_BOLSA, crypto.randomUUID());
  return getSessionId();
}

/** Al entrar, la bolsa pasa a la cuenta y su código ya no sirve. */
const forgetSessionId = () => localStorage.removeItem(CODIGO_DE_BOLSA);

/** El valor de la cookie XSRF-TOKEN. Si es null, en este navegador nadie ha entrado a una cuenta. */
function getXsrfToken() {
  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith('XSRF-TOKEN='));

  return cookie ? decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)) : null;
}

/** Como fetch, pero si no hay conexión lo dice en palabras simples. */
async function pedir(url, opciones) {
  try {
    return await fetch(url, opciones);
  } catch {
    throw new Error(SIN_CONEXION);
  }
}

/** Pide al servidor una cookie XSRF-TOKEN nueva. Si varios la piden a la vez, va una sola petición. */
function renewCsrf() {
  csrfPromise ??= pedir(CSRF_COOKIE_URL, { headers: { Accept: 'application/json' }, credentials: 'include' })
    .then((response) => {
      if (!response.ok) {
        const error = new Error(mensajeDeError(response.status));
        error.status = response.status;
        throw error;
      }

      const token = getXsrfToken();
      if (!token) throw new Error(SIN_COOKIES);
      return token;
    })
    .finally(() => { csrfPromise = null; });

  return csrfPromise;
}

const ensureCsrf = async () => getXsrfToken() ?? renewCsrf();

/**
 * Hace un cambio con `enviar(token)`. El servidor contesta 419 si ya no reconoce la sesión, por ejemplo porque se
 * reinició: ahí se pide una nueva y se prueba una vez más.
 */
export async function conCsrf(token, enviar) {
  const response = await enviar(token);
  return response.status === 419 ? enviar(await renewCsrf()) : response;
}

// Los formularios con archivos viajan tal cual: el navegador les pone el tipo y el separador.
const esFormulario = (cuerpo) => cuerpo instanceof FormData;
const preparar = (cuerpo) => (esFormulario(cuerpo) ? cuerpo : JSON.stringify(cuerpo));

async function apiRequest(endpoint, { comoArchivo = false, ...options } = {}) {
  const cambia = MUTATING_METHODS.has((options.method || 'GET').toUpperCase());
  const sessionId = endpoint.startsWith('/cart') ? ensureSessionId() : getSessionId();
  // La bolsa y Santi sirven sin cuenta: a quien no tiene una sesión no hay que crearle otra.
  const xsrfToken = cambia && !/^\/(cart|chatbot)\b/.test(endpoint) ? await ensureCsrf() : getXsrfToken();

  const response = await conCsrf(xsrfToken, (token) => pedir(API_BASE + endpoint, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(esFormulario(options.body) ? {} : { 'Content-Type': 'application/json' }),
      ...(sessionId ? { 'X-Session-Id': sessionId } : {}),
      ...(token ? { 'X-XSRF-TOKEN': token } : {}),
      ...(options.headers || {}),
    },
    credentials: 'include',
  }));

  if (response.status === 204) {
    return { ok: true, data: null, status: 204 };
  }

  // AuthContext ya trata el cierre y descarta perfiles que llegan tarde.
  if (response.status === 401 && endpoint !== '/cliente/perfil' && endpoint !== '/logout') window.dispatchEvent(new CustomEvent('auth:expired'));

  if (comoArchivo && response.ok) {
    return response.blob();
  }

  // Cuando el servidor está despertando puede llegar una página de error en vez de datos.
  const data = await response.json().catch(() => undefined);

  if (!response.ok || data === undefined) {
    const error = new Error(mensajeDeError(response.status, data));
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

const api = {
  get: (endpoint) => apiRequest(endpoint),

  /** Descarga un archivo del servidor, como un Blob. */
  archivo: (endpoint) => apiRequest(endpoint, { comoArchivo: true }),

  post: (endpoint, body, headers) => apiRequest(endpoint, {
    method: 'POST',
    body: preparar(body),
    headers,
  }),

  put: (endpoint, body) => apiRequest(endpoint, {
    method: 'PUT',
    body: JSON.stringify(body),
  }),

  delete: (endpoint) => apiRequest(endpoint, {
    method: 'DELETE',
  }),

  getSessionId,
  forgetSessionId,
  getXsrfToken,
};

export default api;
