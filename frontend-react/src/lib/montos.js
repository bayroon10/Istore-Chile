import { normalizar } from './texto.js';

// Montos como se dicen en Chile: «1 millón 300», «2 palos y medio», «800 lucas» o «$1.299.990».

const CIFRA = String.raw`\d[\d.]*(?:,\d+)?`;
// «1 palo 4» es 1.400.000 y «1 millón 50», 1.050.000. «1 millón 2 monitores» no: después tiene que cerrar la frase o seguir otra cosa.
const RESTO = String.raw`(?:(?: y| con)? (\d{1,3}) ?(?:mil|lucas?|k)\b| (\d{1,3})(?= *(?:$|[.,;?!)]|(?:para|pa|por|como|de|en|max\w*|mas|aprox\w*|pesos)\b)))`;
const MILLONES = new RegExp(String.raw`(${CIFRA}) ?(?:millon(?:es)?|palos?)\b(?:( y medio)\b|${RESTO})?`, 'g');
const MILES = new RegExp(String.raw`(${CIFRA}) ?(?:mil|lucas?)\b|\b(\d{1,3}) ?k\b`, 'g');

/** «1.299.990» → 1299990 y «2,5» → 2.5. */
export const numero = (cifras) => Number(cifras.replace(/\.(?=\d{3}(?!\d))/g, '').replace(',', '.'));

// «300,000» y «1 000 000» también son plata. Un decimal, como «1,512», no termina en cero.
const CON_COMAS = /(?<![\d.,])(?:\d{1,3}(?:,\d{3}){2,}|\d{2,3},\d{2}0|\d{1,3}(?: \d{3})* 000)(?![\d.,]*\d)/g;
const conPuntos = (texto) => texto.replace(CON_COMAS, (monto) => monto.replace(/[, ]/g, '.'));

/** Escribe con cifras cada monto dicho con palabras: «tengo 2 palos y medio» → «tengo 2500000». Quita las tildes. */
export function enCifras(frase) {
  return conPuntos(normalizar(frase))
    // «4K» y «8K» son resoluciones, no miles de pesos.
    .replace(/\b[248] ?k\b/g, ' ')
    .replace(/\bmedio (?=millon|palo)/g, '0,5 ')
    .replace(/\bun (?=millon|palo)/g, '1 ')
    .replace(MILLONES, (_, cifras, medio, miles, suelto) => {
      const resto = medio ? 500_000 : miles ? miles * 1000 : suelto ? suelto * (suelto.length === 1 ? 100_000 : 1000) : 0;
      return String(Math.round(numero(cifras) * 1_000_000 + resto));
    })
    .replace(MILES, (_, cifras, conK) => String(Math.round((conK ? Number(conK) : numero(cifras)) * 1000)));
}

/** Tapa los precios con puntos: el «990» de «tengo 299.990» no es el disco Samsung 990 Pro. */
export const taparMontos = (texto) => conPuntos(texto).replace(/\b\d{1,3}(?:\.\d{3})+\b/g, (monto) => '#'.repeat(monto.length));

/** El primer monto en pesos de una frase, o null. */
export function montoEnFrase(frase) {
  const monto = enCifras(frase).match(/\b(?:\d{1,3}(?:\.\d{3})+|\d{5,})\b/)?.[0];
  return monto ? numero(monto) : null;
}

// «Hasta 200» quiere decir 200 mil, pero «hasta 200 Hz» no es plata.
const MILES_A_SECAS = /^\D{0,30}?\$? ?(\d{2,3})\b(?!,\d|[.\d]| ?(?:%|"|gb|tb|gigas?|teras?|hz|hertz|w|watts?|pulgadas?|gramos|kilos?|kg|horas?|dias|meses|anos|cuotas|mm|cm|metros|fps|ms|dpi|por ciento))/;

/** Lo más que alguien quiere pagar: «menos de 500 mil», «que no pase de 300 lucas» o «hasta 200». Infinity si no lo dice. */
export function precioMaximo(frase) {
  const [, resto] = enCifras(frase).match(/(?:menos de|hasta|bajo|maximo|\bmax\b|\btope\b|no (?:pase|supere|(?:gastar |quiero gastar )?mas)(?: de)?)(.*)/) ?? [];
  if (resto === undefined) return Infinity;
  const aSecas = resto.match(MILES_A_SECAS)?.[1];
  return aSecas ? aSecas * 1000 : montoEnFrase(resto) ?? Infinity;
}

/** Lo menos que alguien quiere pagar: «de más de 2 millones» o «sobre 500 mil». 0 si no lo dice. */
export function precioMinimo(frase) {
  const [, resto] = enCifras(frase).match(/(?:(?<!no |gastar )mas de|sobre(?: los)?|desde(?: los)?|minimo) (\$? ?\d.*)/) ?? [];
  return resto === undefined ? 0 : montoEnFrase(resto) ?? 0;
}
