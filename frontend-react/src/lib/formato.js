/** Precio en pesos chilenos, igual en cualquier navegador: 1899990 → "$1.899.990". */
export function formatearPrecio(valor) {
  return `$${Number(valor).toLocaleString('es-CL')}`;
}

/** «17 de diciembre de 2026» */
export const formatearFecha = (fecha) => new Date(fecha).toLocaleDateString('es-CL', { year: 'numeric', month: 'long', day: 'numeric' });

/** Una nota con un decimal, si hace falta: 4.13 → «4,1» y 5 → «5». */
export const formatearNota = (nota) => nota.toLocaleString('es-CL', { maximumFractionDigits: 1 });
