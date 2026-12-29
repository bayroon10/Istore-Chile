/**
 * Deja la tienda guardada en el navegador, para que también abra sin internet. Corre aparte de la página y el navegador
 * le pregunta por cada archivo que se pide.
 *
 * Lo que va a /api y /sanctum no pasa por aquí: los precios, el stock, las cuentas y los pagos son siempre los del servidor.
 */

// Todo el código de la tienda y sus letras. La lista la escribe scripts/sin-internet.mjs al compilar.
const ARCHIVOS = [];

const CODIGO = 'istore-codigo';
const FOTOS = 'istore-fotos';
const PACIENCIA_MS = 4000;

const esPagina = (respuesta) => /html/.test(respuesta.headers.get('content-type'));

/** Cuando un archivo no existe, Vercel contesta con la portada. Guardarla con ese nombre dejaría la tienda rota. */
async function guardar(cache, direccion) {
  const respuesta = await fetch(direccion, { cache: 'no-cache' });
  if (!respuesta.ok || esPagina(respuesta) !== (direccion === '/')) throw new Error(`No se pudo guardar ${direccion}`);
  if (direccion === '/') {
    const portada = await respuesta.clone().text();
    const archivos = portada.match(/\/assets\/[^"'\s<>?#()]+\.(?:js|css|woff2)(?=["'\s<>?#)]|$)/g) ?? [];
    if (archivos.some((archivo) => !ARCHIVOS.includes(archivo))) throw new Error('La portada es de otra versión.');
  }
  await cache.put(direccion, respuesta);
}

async function guardarCodigo() {
  const cache = await caches.open(CODIGO);
  // El nombre de un archivo cambia junto con su contenido: lo que ya está guardado sirve y no se vuelve a bajar.
  for (const archivo of ARCHIVOS) {
    if (!(await cache.match(archivo))) await guardar(cache, archivo);
  }
  // La página va al final, cuando ya está todo lo que nombra.
  await guardar(cache, '/');
}

/** Una versión nueva parte cuando se cierra la última pestaña con la anterior. Recién ahí se borra lo que sobra. */
async function partir() {
  const cache = await caches.open(CODIGO);
  const vigentes = new Set(['/', ...ARCHIVOS]);
  for (const guardado of await cache.keys()) {
    if (!vigentes.has(new URL(guardado.url).pathname)) await cache.delete(guardado);
  }
  await self.registration.navigationPreload?.enable();
  await self.clients.claim();
}

const codigo = async (pedido) => (await caches.match(pedido, { cacheName: CODIGO, ignoreVary: true })) ?? fetch(pedido);

/** La página se pide siempre, para ver la última versión. Si no llega luego, se abre la guardada, que sirve para cualquier dirección. */
async function pagina({ request, preloadResponse }) {
  const nueva = Promise.resolve(preloadResponse).then((adelantada) => adelantada ?? fetch(request));
  const seDemora = new Promise((_, rechazar) => { setTimeout(rechazar, PACIENCIA_MS); });
  try {
    return await Promise.race([nueva, seDemora]);
  } catch {
    return (await caches.match('/', { cacheName: CODIGO, ignoreVary: true })) ?? nueva;
  }
}

/** Una foto ya vista se muestra al tiro, y por detrás se pide de nuevo por si cambió. */
async function foto(evento) {
  const cache = await caches.open(FOTOS);
  const guardada = await cache.match(evento.request, { ignoreVary: true });
  const nueva = fetch(evento.request).then((respuesta) => {
    if (respuesta.ok && !esPagina(respuesta)) evento.waitUntil(cache.put(evento.request, respuesta.clone()));
    return respuesta;
  });
  if (!guardada) return nueva;
  evento.waitUntil(nueva.catch(() => {}));
  return guardada;
}

self.addEventListener('install', (evento) => evento.waitUntil(guardarCodigo()));
self.addEventListener('activate', (evento) => evento.waitUntil(partir()));
self.addEventListener('fetch', (evento) => {
  const { method, mode, url } = evento.request;
  const { origin, pathname } = new URL(url);
  if (method !== 'GET' || origin !== self.location.origin || /^\/(api|sanctum)\//.test(pathname)) return;

  if (mode === 'navigate') evento.respondWith(pagina(evento));
  else if (pathname.startsWith('/assets/')) evento.respondWith(codigo(evento.request));
  else if (/^\/(calle|fotos)\//.test(pathname)) evento.respondWith(foto(evento));
});
