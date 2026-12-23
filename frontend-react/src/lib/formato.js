/** Precio en pesos chilenos, igual en cualquier navegador: 1899990 → "$1.899.990". */
export function formatearPrecio(valor) {
  return `$${Number(valor).toLocaleString('es-CL')}`;
}
