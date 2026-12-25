import copia from '../../data/catalogo.json' with { type: 'json' };
import { formatearPrecio } from '../formato.js';
import { enCifras, numero } from '../montos.js';
import { limpiar } from '../texto.js';
import { nombrados } from './entender.js';
import { modeloQueFalta } from './rasgos.js';

// Cuentas, fechas y conversiones que Santi resuelve solo.

const NUMERO = String.raw`\$? ?(\d[\d.]*(?:,\d+)?)`;
// Después del número termina la frase o sigue otra idea: en «10% en 2 teclados» son teclados, no plata.
const FIN = String.raw`(?![\d.,]*\d)(?= *(?:$|[.,;)]|(?:(?:de )?pesos|clp|es|son|cuanto|mas|menos|y|por|con|para|si|me)\b))`;
// Plata es lo que lleva $, puntos o cinco cifras: en «la 9070 en 12 cuotas» el 9070 es un modelo.
const PLATA = String.raw`(\$ ?\d[\d.]*|\d{1,3}(?:\.\d{3})+|\d{5,})`;
const formato = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 6 });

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
    return /^\d/.test(pieza ?? '') ? numero(pieza) : NaN;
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

const PARTES = { 'la mitad': 1 / 2, 'un tercio': 1 / 3, 'la tercera parte': 1 / 3, 'un cuarto': 1 / 4, 'la cuarta parte': 1 / 4, 'el doble': 2, 'el triple': 3 };

/** ¿Esas cifras son del nombre de un producto? «20% en la 4070» no es el 20 % de 4.070. */
const esModelo = (cifras, pregunta) => [...nombrados(pregunta).map(({ name }) => name), modeloQueFalta(pregunta, copia)?.nombre ?? ''].some((nombre) => nombre.includes(cifras));

/** «15% de 299.990», «la mitad de 1 millón», «899.990 en 12 cuotas», «IVA de 100.000» o «(12 + 8) x 3». */
export function calcular(pregunta) {
  const texto = enCifras(pregunta).replace(/[¿?¡!=]/g, ' ').replace(/\s+/g, ' ').trim();

  const directo = texto.match(new RegExp(String.raw`(\d+(?:[.,]\d+)?) ?(?:%|por ciento)(?: de descuento| menos)?(?: de| a| en| sobre| para)? (?:los |un |una |el |la )?${NUMERO}${FIN}`));
  const alReves = texto.match(new RegExp(String.raw`^(?:cuanto (?:es|son|sale|salen|queda|quedan|seria) )?${NUMERO} (?:con|menos|-) (?:un |el )?(\d+(?:[.,]\d+)?) ?(?:%|por ciento)(?: de descuento| menos)?$`));
  const porcentaje = directo?.slice(1) ?? (alReves && [alReves[2], alReves[1]]);
  if (porcentaje && !esModelo(porcentaje[1], pregunta)) {
    const [tanto, cifras] = porcentaje;
    const monto = numero(cifras);
    const parte = monto * numero(tanto) / 100;
    if (alReves || /descuent|rebaj|menos/.test(texto)) return `Con ${tanto} % de descuento, ${formato.format(monto)} queda en **${formato.format(monto - parte)}**. Ahorras ${formato.format(parte)}.`;
    return `El ${tanto} % de ${formato.format(monto)} es **${formato.format(parte)}**.`;
  }

  const cuotas = texto.match(new RegExp(String.raw`${PLATA} (?:en|a) (\d{1,2}) cuotas`));
  if (cuotas && !esModelo(cuotas[1], pregunta)) {
    const [monto, cantidad] = [numero(cuotas[1].replace(/^\$ ?/, '')), cuotas[2]];
    return `${formatearPrecio(monto)} en ${cantidad} cuotas sin interés son **${formatearPrecio(Math.ceil(monto / cantidad))} al mes**. Con interés sale más: depende de tu tarjeta.`;
  }

  const pedazo = texto.match(new RegExp(String.raw`(${Object.keys(PARTES).join('|')}) de ${NUMERO}${FIN}`));
  if (pedazo && !esModelo(pedazo[2], pregunta)) {
    const [, parte, cifras] = pedazo;
    const resultado = numero(cifras) * PARTES[parte];
    return `${parte.charAt(0).toUpperCase()}${parte.slice(1)} de ${formato.format(numero(cifras))} es **${formato.format(Math.round(resultado * 100) / 100)}**.`;
  }

  const iva = /\biva\b/.test(texto) && texto.match(new RegExp(PLATA));
  if (iva && !esModelo(iva[1], pregunta)) {
    const monto = numero(iva[1].replace(/^\$ ?/, ''));
    return `El IVA (19 %) de ${formatearPrecio(monto)} es **${formatearPrecio(Math.round(monto * 0.19))}**, y el total con IVA, ${formatearPrecio(Math.round(monto * 1.19))}.`;
  }

  const expresion = PALABRAS
    .reduce((frase, [patron, signo]) => frase.replace(patron, signo), texto.replace(/^(cuanto (es|son|da|seria)|calcula(me)?|resuelve|resultado de|y)\b/, ''))
    .replaceAll('$', '')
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
  // «¿A qué hora abren?» y «¿qué hora llega mi pedido?» no preguntan la hora.
  if (/(?<!\b(?:a|hasta|desde) )que hora (es|son|sera|tienes|hay)\b|^(y )?que hora$|\b(dime|dame|sabes|tienes) la hora\b/.test(texto)) return `Son las **${ahora.toLocaleTimeString('es-CL', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false })}** en Chile continental.`;
  if (/^(que|cual es la) (dia|fecha)( es| estamos| de)?( hoy)?$|fecha de hoy|^a cuanto estamos/.test(texto)) {
    return `Hoy es **${ahora.toLocaleDateString('es-CL', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}**.`;
  }

  if (!/(cuanto|cuantos dias) (falta|faltan|queda|quedan)|\bcuando (es|son|cae)\b/.test(texto)) return null;
  const escrita = texto.match(new RegExp(`(\\d{1,2}) de (${MESES.join('|')})`));
  const [, dia, mes, nombre] = escrita
    ? [null, Number(escrita[1]), MESES.indexOf(escrita[2]) + 1, `el ${escrita[0]}`]
    : FECHAS.find(([patron]) => patron.test(texto)) ?? [];
  if (!dia) return null;
  const [anio, mesHoy, diaHoy] = ahora.toLocaleDateString('en-CA', { timeZone: ZONA }).split('-').map(Number);
  const hoy = Date.UTC(anio, mesHoy - 1, diaHoy);
  // El 29 de febrero no está todos los años, y el 30 en ninguno.
  const proxima = Array.from({ length: 9 }, (_, i) => new Date(Date.UTC(anio + i, mes - 1, dia))).find((fecha) => fecha >= hoy && fecha.getUTCMonth() === mes - 1);
  if (!proxima) return `Esa fecha no existe: ${MESES[mes - 1]} no tiene ${dia} días.`;
  const dias = Math.round((proxima - hoy) / 86_400_000);
  if (dias === 0) return `¡Hoy es ${nombre}!`;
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
  ['°C', /^(c|°c|celsius|grados( celsius)?)$/, 'temperatura'],
  ['°F', /^(f|°f|fahrenheit|grados fahrenheit)$/, 'temperatura'],
];

/** «27 pulgadas en cm», «¿cuántos gigas son 2 teras?». */
export function convertir(pregunta) {
  const texto = limpiar(pregunta);
  const calce = texto.match(/(\d[\d.]*(?:,\d+)?) ?(grados celsius|grados fahrenheit|°?[a-z]+) (?:(?:(?:a|en|son) )?cuant[oa]s|a|en) (grados celsius|grados fahrenheit|°?[a-z]+)/)
    ?? texto.match(/cuant[oa]s (?<destino>[a-z]+) (?:son|hay en|tienen?) (?<cifras>\d[\d.]*(?:,\d+)?) ?(?<origen>[a-z]+)/);
  if (!calce) return null;
  const [cifras, origen, destino] = calce.groups ? [calce.groups.cifras, calce.groups.origen, calce.groups.destino] : calce.slice(1);
  const de = UNIDADES.find(([, patron]) => patron.test(origen));
  const a = UNIDADES.find(([, patron]) => patron.test(destino));
  if (!de || !a || de === a || de[2] !== a[2]) return null;
  const cantidad = numero(cifras);
  const resultado = de[2] !== 'temperatura' ? cantidad * de[3] / a[3] : a[0] === '°F' ? cantidad * 1.8 + 32 : (cantidad - 32) / 1.8;
  return `${formato.format(cantidad)} ${de[0]} son **${formato.format(Math.round(resultado * 100) / 100)} ${a[0]}**.`;
}
