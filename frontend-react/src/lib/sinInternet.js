/**
 * Pide al navegador que guarde la tienda (ver src/sw.js). Espera a que la página termine de cargar, para no competir con
 * ella, y no hace nada si la persona activó el ahorro de datos.
 */
export function guardarLaTienda() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || navigator.connection?.saveData) return;

  window.addEventListener('load', () => setTimeout(() => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, 3000), { once: true });

  if (navigator.serviceWorker.controller) return;
  // La primera vez, las fotos que están en pantalla llegaron antes de que hubiera quién las guardara. Se piden de nuevo,
  // pero salen de lo que el navegador acaba de bajar.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    performance.getEntriesByType('resource')
      .filter(({ name }) => /^\/(calle|fotos)\//.test(name.replace(window.location.origin, '')))
      .forEach(({ name }) => fetch(name, { cache: 'force-cache' }).catch(() => {}));
  }, { once: true });
}
