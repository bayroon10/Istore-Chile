// Deja lo que escribe la gente listo para compararlo con patrones.

/** Sin tildes y en minúsculas. */
export const normalizar = (texto = '') => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Como se escribe apurado en el celular.
const ABREVIADO = [
  [/\b(q|ke|qe)\b|(?<!\d )\bk\b/g, 'que'],
  [/\bxq\b|\bpq\b/g, 'por que'],
  [/\bpal\b/g, 'para el'],
  [/\bpa\b/g, 'para'],
  [/\bcompus?\b/g, 'computador'],
  [/\bnot[ei]?b(oo?|u)c?k?s?\b/g, 'notebook'],
  [/\b(el|un|mi) note\b/g, '$1 notebook'],
  [/\b(porfa|porfis|plis|xfa)\b/g, ' '],
];

// Lo que más se pide. Si una palabra se diferencia en una sola letra, es un error de tipeo: «notebok», «teclao».
const COSAS = ['notebook', 'computador', 'audifono', 'audifonos', 'microfono', 'teclado', 'monitor', 'monitores', 'pantalla', 'procesador', 'impresora', 'parlante', 'parlantes'];

/** ¿Son iguales salvo una letra de más, de menos o cambiada? */
function casiIguales(una, otra) {
  let i = 0;
  while (i < una.length && una[i] === otra[i]) i += 1;
  const sigue = (salto, otroSalto) => una.slice(i + salto) === otra.slice(i + otroSalto);
  return sigue(1, 1) || sigue(1, 0) || sigue(0, 1);
}

const corregir = (palabra) => (palabra.length < 6 || COSAS.includes(palabra) ? palabra : COSAS.find((cosa) => casiIguales(palabra, cosa)) ?? palabra);

/** Sin tildes, signos, abreviaturas ni errores de tipeo en lo que se pide. */
export function limpiar(texto) {
  // La coma de «1,51 kg» se queda: es parte del número.
  const simple = normalizar(texto).replace(/[¿?¡!;:«»()]|,(?!\d)|(?<!\d),/g, ' ').replace(/\.(?!\d)/g, ' ');
  return ABREVIADO.reduce((frase, [patron, entero]) => frase.replace(patron, entero), simple)
    .split(/\s+/).filter(Boolean).map(corregir).join(' ');
}
