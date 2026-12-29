/** Precio en pesos chilenos, igual en cualquier navegador: 1899990 → "$1.899.990". */
export function formatearPrecio(valor) {
  return `$${Number(valor).toLocaleString('es-CL')}`;
}

/** «17 de diciembre de 2026» */
export const formatearFecha = (fecha) => new Date(fecha).toLocaleDateString('es-CL', { year: 'numeric', month: 'long', day: 'numeric' });

/** «17 dic» y «14:30», para poner una fecha en poco espacio. */
export const diaCorto = (fecha) => new Date(fecha).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });
export const hora = (fecha) => new Date(fecha).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** «1 unidad» o «7 unidades» */
export const unidades = (cuantas) => `${cuantas} ${cuantas === 1 ? 'unidad' : 'unidades'}`;

/** Una nota con un decimal, si hace falta: 4.13 → «4,1» y 5 → «5». */
export const formatearNota = (nota) => nota.toLocaleString('es-CL', { maximumFractionDigits: 1 });
