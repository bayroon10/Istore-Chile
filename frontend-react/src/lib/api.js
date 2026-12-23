/**
 * Cliente HTTP centralizado para la SPA iStore.
 *
 * Todas las rutas de API pasan por el origen actual para usar los rewrites de
 * Vercel. El Bearer almacenado se conserva solo mientras dura la transición
 * a sesiones stateful; la autenticación de la interfaz no depende de él.
 */

import { mensajeDeError, SIN_CONEXION, SIN_COOKIES } from './errores';

const API_BASE = '/api';
const CSRF_COOKIE_URL = '/sanctum/csrf-cookie';
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
let csrfPromise = null;

function getSessionId() {
  let sessionId = localStorage.getItem('istore_session_id');
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    localStorage.setItem('istore_session_id', sessionId);
  }
  return sessionId;
}

function getToken() {
  return localStorage.getItem('token_istore') || localStorage.getItem('cliente_token');
}

function getXsrfToken() {
  if (typeof document === 'undefined') {
    return null;
  }

  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith('XSRF-TOKEN='));

  if (!cookie) {
    return null;
  }

  const value = cookie.slice('XSRF-TOKEN='.length);

  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Como fetch, pero si no hay conexión lo dice en palabras simples. */
async function pedir(url, opciones) {
  try {
    return await fetch(url, opciones);
  } catch {
    throw new Error(SIN_CONEXION);
  }
}

export async function ensureCsrf() {
  const existingToken = getXsrfToken();
  if (existingToken) {
    return existingToken;
  }

  if (!csrfPromise) {
    csrfPromise = pedir(CSRF_COOKIE_URL, {
      headers: { Accept: 'application/json' },
      credentials: 'include',
    })
      .then((response) => {
        if (!response.ok) {
          const error = new Error(mensajeDeError(response.status));
          error.status = response.status;
          throw error;
        }

        const token = getXsrfToken();
        if (!token) {
          throw new Error(SIN_COOKIES);
        }

        return token;
      })
      .finally(() => {
        csrfPromise = null;
      });
  }

  return csrfPromise;
}

function apiUrl(endpoint) {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  return path === API_BASE || path.startsWith(`${API_BASE}/`)
    ? path
    : `${API_BASE}${path}`;
}

// Los formularios con archivos viajan tal cual: el navegador les pone el tipo y el separador.
const esFormulario = (cuerpo) => cuerpo instanceof FormData;
const preparar = (cuerpo) => (esFormulario(cuerpo) ? cuerpo : JSON.stringify(cuerpo));

async function apiRequest(endpoint, { comoArchivo = false, ...options } = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const xsrfToken = MUTATING_METHODS.has(method) ? await ensureCsrf() : getXsrfToken();
  const token = getToken();
  const sessionId = getSessionId();

  const headers = {
    Accept: 'application/json',
    ...(esFormulario(options.body) ? {} : { 'Content-Type': 'application/json' }),
    'X-Session-Id': sessionId,
    ...(xsrfToken ? { 'X-XSRF-TOKEN': xsrfToken } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await pedir(apiUrl(endpoint), {
    ...options,
    headers,
    credentials: 'include',
  });

  if (response.status === 204) {
    return { ok: true, data: null, status: 204 };
  }

  if (response.status === 401 && token) {
    localStorage.removeItem('token_istore');
    localStorage.removeItem('cliente_token');
    localStorage.removeItem('role_istore');
    localStorage.removeItem('usuario_istore');

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }

    const error = new Error('Sesión expirada. Por favor inicia sesión nuevamente.');
    error.status = 401;
    throw error;
  }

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

  patch: (endpoint, body) => apiRequest(endpoint, {
    method: 'PATCH',
    body: JSON.stringify(body),
  }),

  delete: (endpoint) => apiRequest(endpoint, {
    method: 'DELETE',
  }),

  ensureCsrf,
  getSessionId,
  getToken,
  getXsrfToken,
  API_BASE,
};

export default api;
