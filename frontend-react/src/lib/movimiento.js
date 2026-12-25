/** true si la persona pidió menos movimiento en la configuración de su equipo. */
export const menosMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Cómo desplazar la página: de a poco, o de una vez si pidió menos movimiento. */
export const desplazar = () => (menosMovimiento() ? 'auto' : 'smooth');
