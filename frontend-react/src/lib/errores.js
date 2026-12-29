const MAL_RESPONDIDO = 'El servidor no respondió bien. Inténtalo de nuevo en unos segundos.';
export const SIN_CONEXION = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
export const SIN_COOKIES = 'No se pudo iniciar una sesión segura. Revisa que tu navegador acepte las cookies de esta página.';

// El servidor responde en inglés cuando rechaza algo. Estos son los avisos que puede llegar a leer quien usa la tienda.
const AVISOS = [
  [/already been taken/i, () => 'Ese correo ya tiene una cuenta. Entra con ella o usa otro.'],
  [/at least (\d+) characters/i, ([, minimo]) => `La contraseña necesita al menos ${minimo} caracteres.`],
  [/at least one number/i, () => 'La contraseña necesita al menos un número.'],
  [/valid email/i, () => 'Revisa el correo: no está bien escrito.'],
  [/field is required/i, () => 'Falta completar un dato.'],
  [/csrf token/i, () => 'La sesión venció. Recarga la página e inténtalo de nuevo.'],
  [/unauthenticated|no estás autenticado/i, () => 'Tu sesión se cerró. Entra de nuevo a tu cuenta para continuar.'],
  [/unauthorized/i, () => 'Tu cuenta no tiene permiso para hacer esto.'],
  [/no query results/i, () => 'Eso ya no está en la tienda.'],
  // La página nueva puede publicarse unos minutos antes que el servidor.
  [/route .* could not be found/i, () => 'El servidor todavía no tiene esta función. Inténtalo de nuevo en unos minutos.'],
  [/server error/i, () => MAL_RESPONDIDO],
];

/** El aviso de una respuesta fallida, en español. `datos` es lo que mandó el servidor, si se pudo leer. */
export function mensajeDeError(estado, datos) {
  if (estado === 429) return 'Van muchos intentos seguidos. Espera un minuto y prueba otra vez.';
  const original = Object.values(datos?.errors ?? {}).flat()[0] ?? datos?.error ?? datos?.message;
  if (typeof original !== 'string' || !original) return MAL_RESPONDIDO;
  for (const [patron, traducir] of AVISOS) {
    const calce = original.match(patron);
    if (calce) return traducir(calce);
  }
  return original;
}
