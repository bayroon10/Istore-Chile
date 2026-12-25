import { menosMovimiento } from './movimiento';

let avisarLlegada = null;

/** Lo llama la página nueva cuando ya se dibujó. */
export const paginaLista = () => {
  avisarLlegada?.();
  avisarLlegada = null;
};

/**
 * Lleva a la página del producto haciendo crecer la foto tocada hasta su lugar.
 * Si el navegador no puede, si se pidió menos movimiento o si el enlace se abre aparte, deja actuar al enlace.
 */
export function crecerFoto(evento, navegar, destino) {
  const abreAparte = evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey;
  const foto = evento.currentTarget.closest('.casa')?.querySelector('.casa-foto');
  if (abreAparte || !foto || !document.startViewTransition || menosMovimiento()) return;

  evento.preventDefault();
  document.querySelectorAll('.foto-viajera').forEach((otra) => { otra.style.viewTransitionName = 'none'; });
  foto.style.viewTransitionName = 'foto-producto';
  document.startViewTransition(() => new Promise((listo) => {
    avisarLlegada = listo;
    // Si algo demora la página, no se queda la pantalla congelada.
    setTimeout(paginaLista, 700);
    navegar(destino);
  }));
}
