let oferta = null;
const oyentes = new Set();

function cambiar(nueva) {
  oferta = nueva;
  oyentes.forEach((avisar) => avisar());
}

/** El navegador avisa una sola vez, y temprano, que la tienda se puede instalar. Se guarda para ofrecerlo con un botón. */
export function esperarOferta() {
  window.addEventListener('beforeinstallprompt', cambiar);
  window.addEventListener('appinstalled', () => cambiar(null));
}

export const leerOferta = () => oferta;

export function alCambiarLaOferta(avisar) {
  oyentes.add(avisar);
  return () => oyentes.delete(avisar);
}

/** Abre la ventana del navegador para instalar. Cada oferta sirve una sola vez. */
export async function instalar() {
  const actual = oferta;
  cambiar(null);
  await actual.prompt();
}
