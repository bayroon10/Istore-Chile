import { formatearPrecio } from '../formato.js';
import { limpiar } from './entender.js';

// Cuentas, fechas y conversiones que Santi resuelve solo.

const NUMERO = String.raw`\$? ?(\d[\d.]*(?:,\d+)?)(?: ?(mil|lucas?|k|millon(?:es)?|palos?)\b)?`;
const formato = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 6 });

/** «1.299.990» → 1299990, «2,5» → 2.5, «800 mil» → 800000. */
function valor(cifras, escala = '') {
  const numero = Number(cifras.replace(/\.(?=\d{3}(?!\d))/g, '').replace(',', '.'));
  if (/^(millon|palo)/.test(escala)) return numero * 1_000_000;
  return escala ? numero * 1000 : numero;
}

const PALABRAS = [
  [/raiz (?:cuadrada )?de/g, '√'],
  [/al cuadrado/g, '^2'],
  [/al cubo/g, '^3'],
  [/elevado a(?: la)?/g, '^'],
  [/dividido(?: por| en| entre)?|\bentre\b|÷|:/g, '/'],
  [/multiplicado por|\bpor\b|×|(?<=[\d)] ?)x(?= ?[\d(])/g, '*'],
  [/\bmas\b/g, '+'],
  [/\bmenos\b|−|–/g, '-'],
];

/** Resuelve una expresión con + - * / ^ √ y paréntesis. Devuelve null si no se entiende. */
export function resolver(expresion) {
  const piezas = expresion.match(/\d[\d.]*(?:,\d+)?|[-+*/^()√]/g) ?? [];
  if (piezas.join('') !== expresion.replace(/\s/g, '')) return null;
  let i = 0;
  const base = () => {
    const pieza = piezas[i];
    i += 1;
    if (pieza === '-') return -base();
    if (pieza === '√') return Math.sqrt(base());
    if (pieza === '(') {
      const dentro = suma();
      i += 1;
      return piezas[i - 1] === ')' ? dentro : NaN;
    }
    return /^\d/.test(pieza ?? '') ? valor(pieza) : NaN;
  };
  const potencia = () => {
    const izquierda = base();
    if (piezas[i] !== '^') return izquierda;
    i += 1;
    return izquierda ** potencia();
  };
  const producto = () => {
    let total = potencia();
    while (piezas[i] === '*' || piezas[i] === '/') {
      i += 1;
      total = piezas[i - 1] === '*' ? total * potencia() : total / potencia();
    }
    return total;
  };
  const suma = () => {
    let total = producto();
    while (piezas[i] === '+' || piezas[i] === '-') {
      i += 1;
      total = piezas[i - 1] === '+' ? total + producto() : total - producto();
    }
    return total;
  };
  const resultado = suma();
  return i === piezas.length && Number.isFinite(resultado) ? resultado : null;
}

/** «15% de 299.990», «899.990 en 12 cuotas», «IVA de 100.000» o «(12 + 8) x 3». */
export function calcular(pregunta) {
  const texto = pregunta.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!=]/g, ' ').replace(/\bun (millon|palo)/g, '1 $1').replace(/\s+/g, ' ').trim();

  const directo = texto.match(new RegExp(String.raw`(\d+(?:[.,]\d+)?) ?(?:%|por ciento)(?: de descuento| menos)?(?: de| a| en| sobre| para)? (?:los |un |una |el |la )?${NUMERO}`));
  const alReves = texto.match(new RegExp(String.raw`^(?:cuanto (?:es|son|sale|salen|queda|quedan|seria) )?${NUMERO} (?:con|menos|-) (?:un |el )?(\d+(?:[.,]\d+)?) ?(?:%|por ciento)(?: de descuento| menos)?$`));
  const porcentaje = directo?.slice(1) ?? (alReves && [alReves[3], alReves[1], alReves[2]]);
  if (porcentaje) {
    const [tanto, cifras, escala] = porcentaje;
    const monto = valor(cifras, escala);
    const parte = monto * Number(tanto.replace(',', '.')) / 100;
    if (alReves || /descuent|rebaj|menos/.test(texto)) return `Con ${tanto} % de descuento, ${formato.format(monto)} queda en **${formato.format(monto - parte)}**. Ahorras ${formato.format(parte)}.`;
    return `El ${tanto} % de ${formato.format(monto)} es **${formato.format(parte)}**.`;
  }

  const cuotas = texto.match(new RegExp(String.raw`${NUMERO} (?:en|a) (\d{1,2}) cuotas`));
  if (cuotas) {
    const [, cifras, escala, cantidad] = cuotas;
    return `${formatearPrecio(valor(cifras, escala))} en ${cantidad} cuotas sin interés son **${formatearPrecio(Math.ceil(valor(cifras, escala) / cantidad))} al mes**. Con interés sale más: depende de tu tarjeta.`;
  }

  const iva = /\biva\b/.test(texto) && texto.match(new RegExp(NUMERO));
  if (iva) {
    const monto = valor(iva[1], iva[2]);
    return `El IVA (19 %) de ${formatearPrecio(monto)} es **${formatearPrecio(Math.round(monto * 0.19))}**, y el total con IVA, ${formatearPrecio(Math.round(monto * 1.19))}.`;
  }

  const expresion = PALABRAS
    .reduce((frase, [patron, signo]) => frase.replace(patron, signo), texto.replace(/^(cuanto (es|son|da|seria)|calcula(me)?|resuelve|resultado de|y)\b/, ''))
    .replace(new RegExp(NUMERO, 'g'), (todo, cifras, escala) => (escala ? String(valor(cifras, escala)) : todo.replace('$', '')))
    .trim();
  if (!/\d/.test(expresion) || !/[-+*/^√]/.test(expresion.replace(/^-/, ''))) return null;
  const resultado = resolver(expresion);
  return resultado === null ? null : `${expresion.replace(/\s*([-+*/^])\s*/g, ' $1 ').replace(/\*/g, '×').trim()} = **${formato.format(resultado)}**`;
}

const ZONA = 'America/Santiago';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const FECHAS = [
  [/navidad/, 25, 12, 'Navidad'],
  [/ano nuevo/, 1, 1, 'Año Nuevo'],
  [/fiestas patrias|dieciocho|el 18\b/, 18, 9, 'Fiestas Patrias'],
];

/** Hora, fecha de hoy y días que faltan para otra. */
export function consultarFecha(pregunta, ahora = new Date()) {
  const texto = limpiar(pregunta);
  if (/que hora/.test(texto)) return `Son las **${ahora.toLocaleTimeString('es-CL', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false })}** en Chile continental.`;
  if (/^(que|cual es la) (dia|fecha)( es| estamos| de)?( hoy)?$|fecha de hoy|^a cuanto estamos/.test(texto)) {
    return `Hoy es **${ahora.toLocaleDateString('es-CL', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}**.`;
  }

  if (!/(cuanto|cuantos dias) (falta|faltan|queda|quedan)/.test(texto)) return null;
  const escrita = texto.match(new RegExp(`(\\d{1,2}) de (${MESES.join('|')})`));
  const [, dia, mes, nombre] = FECHAS.find(([patron]) => patron.test(texto))
    ?? (escrita ? [null, Number(escrita[1]), MESES.indexOf(escrita[2]) + 1, `el ${escrita[0]}`] : []);
  if (!dia) return null;
  const [anio, mesHoy, diaHoy] = ahora.toLocaleDateString('en-CA', { timeZone: ZONA }).split('-').map(Number);
  const hoy = Date.UTC(anio, mesHoy - 1, diaHoy);
  const esteAnio = Date.UTC(anio, mes - 1, dia);
  const dias = Math.round(((esteAnio < hoy ? Date.UTC(anio + 1, mes - 1, dia) : esteAnio) - hoy) / 86_400_000);
  if (dias === 0) return `¡Es hoy!`;
  return `${dias === 1 ? 'Falta **1 día**' : `Faltan **${dias} días**`} para ${nombre}.`;
}

// Cada unidad con su valor en la unidad base de su grupo.
const UNIDADES = [
  ['pulgadas', /^(pulgadas?|")$/, 'largo', 2.54],
  ['centímetros', /^(cm|centimetros?)$/, 'largo', 1],
  ['metros', /^(m|metros?|mts)$/, 'largo', 100],
  ['pies', /^pies?$/, 'largo', 30.48],
  ['kilómetros', /^(km|kilometros?)$/, 'largo', 100_000],
  ['millas', /^millas?$/, 'largo', 160_934.4],
  ['kilos', /^(kg|kilos?|kilogramos?)$/, 'peso', 1000],
  ['gramos', /^(g|gr|gramos?)$/, 'peso', 1],
  ['libras', /^(lb|libras?)$/, 'peso', 453.59237],
  ['onzas', /^(oz|onzas?)$/, 'peso', 28.349523],
  ['MB', /^(mb|megas?|megabytes?)$/, 'datos', 1],
  ['GB', /^(gb|gigas?|gigabytes?)$/, 'datos', 1000],
  ['TB', /^(tb|teras?|terabytes?)$/, 'datos', 1_000_000],
  ['°C', /^(c|°c|celsius|grados celsius)$/, 'temperatura'],
  ['°F', /^(f|°f|fahrenheit|grados fahrenheit)$/, 'temperatura'],
];

/** «27 pulgadas en cm», «¿cuántos gigas son 2 teras?». */
export function convertir(pregunta) {
  const texto = limpiar(pregunta);
  const calce = texto.match(/(\d[\d.]*(?:,\d+)?) ?(grados celsius|grados fahrenheit|°?[a-z]+) (?:a|en|son cuant[oa]s|cuant[oa]s) (grados celsius|grados fahrenheit|°?[a-z]+)/)
    ?? texto.match(/cuant[oa]s (?<destino>[a-z]+) (?:son|hay en|tienen?) (?<cifras>\d[\d.]*(?:,\d+)?) ?(?<origen>[a-z]+)/);
  if (!calce) return null;
  const [cifras, origen, destino] = calce.groups ? [calce.groups.cifras, calce.groups.origen, calce.groups.destino] : calce.slice(1);
  const de = UNIDADES.find(([, patron]) => patron.test(origen));
  const a = UNIDADES.find(([, patron]) => patron.test(destino));
  if (!de || !a || de === a || de[2] !== a[2]) return null;
  const cantidad = valor(cifras);
  const resultado = de[2] !== 'temperatura' ? cantidad * de[3] / a[3] : a[0] === '°F' ? cantidad * 1.8 + 32 : (cantidad - 32) / 1.8;
  return `${formato.format(cantidad)} ${de[0]} son **${formato.format(Math.round(resultado * 100) / 100)} ${a[0]}**.`;
}
