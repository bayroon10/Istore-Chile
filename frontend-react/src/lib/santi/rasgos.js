import fichas from '../../data/fichas.json' with { type: 'json' };
import { limpiar, normalizar } from '../texto.js';

const lineasDe = (p) => fichas[p.slug]?.specs ?? [];
const dichoEnFicha = (p) => normalizar(`${p.name} ${lineasDe(p).map(([, valor]) => valor).join(' ')}`);

// Características que la gente pide y que la ficha puede confirmar. Cada fila: cómo se pide, cómo lo dice una línea de
// la ficha y cómo se nombra. Si depende de un número, el patrón de la ficha se arma con él.
const RASGOS = [
  [/tactil|touch(?!pad)/, /^pantalla: .*tactil/, 'con pantalla táctil'],
  [/convertible|(de|da|dar|gir)\w* (la )?vuelta|como tablet|2 en 1|dos en uno/, /convertible/, 'con pantalla que gira'],
  [/zurd/, /simetrica/, 'para zurdos'],
  [/cancel\w* .{0,12}ruido|\banc\b/, /^cancelacion de ruido: si/, 'con cancelación de ruido'],
  [/(?<!in)alambric|\bcon cable\b/, /^cable: |3,5 mm/, 'con cable'],
  [/inalambric|sin cable/, /inalambric|bluetooth|lightspeed/, 'sin cable'],
  [/bluetooth/, /bluetooth/, 'con Bluetooth'],
  [/mecanic/, /^interruptores: /, 'con teclas mecánicas'],
  [/silencios/, /silencios/, 'con clic silencioso'],
  [/con (un )?microfono/, /^microfono: (?!no )/, 'con micrófono'],
  [/(teclado|bloque|parte|con) (de )?(los )?num(eros|erico)/, /con bloque numerico/, 'con bloque numérico'],
  [/\brgb\b|(?<!sin )\bluces\b/, /\brgb\b/, 'con luces RGB'],
  [/\boled\b/, /^pantalla: .*oled/, 'con pantalla OLED'],
  [/\bhdmi\b/, /\bhdmi\b/, 'con HDMI'],
  [/thunderbolt/, /thunderbolt/, 'con Thunderbolt'],
  [/\busb-? ?c\b/, /usb-c|thunderbolt/, 'con USB-C'],
  [/\b(\d{1,3}) ?(gb|gigas?)\b/, (gb) => new RegExp(`^(capacidad|memoria): (.*\\D)?${gb} gb`), (gb) => `de ${gb} GB`],
  [/\b(\d) ?(tb|teras?)\b/, (tb) => new RegExp(`^capacidad: ${tb} tb`), (tb) => `de ${tb} TB`],
];

// Las que se piden con un número: cómo se pide, cómo la dice la ficha y su unidad. «De 144 Hz» acepta más; «de 15
// pulgadas», no.
const MEDIDAS = [
  [/(mas de|sobre|desde|minimo|menos de|hasta|maximo)?(?: las| los)? ?(\d{2}) ?(?:pulgadas|")/, /^pantalla: (\d+)(?:,\d+)?"/, 'pulgadas'],
  [/(mas de|sobre|desde|minimo|menos de|hasta|maximo)?(?: los)? ?(\d{2,3}) ?(?:hz|hertz)/, /(\d+) hz/, 'Hz'],
];

function medidasEnFrase(texto) {
  return MEDIDAS.flatMap(([pedida, enFicha, unidad]) => {
    const [, limite = '', cifras] = texto.match(pedida) ?? [];
    if (!cifras) return [];
    const menos = /menos|hasta|maximo/.test(limite);
    const mas = !menos && (limite !== '' || unidad === 'Hz');
    const cumple = (valor) => (menos ? valor <= cifras : mas ? valor >= cifras : valor === Number(cifras));
    return [{
      nombre: `de ${menos ? 'hasta ' : mas ? 'al menos ' : ''}${cifras} ${unidad}`,
      linea: (p) => lineasDe(p).find(([titulo, valor]) => {
        const medida = normalizar(`${titulo}: ${valor}`).match(enFicha)?.[1];
        return medida && cumple(Number(medida));
      }),
    }];
  });
}


/** Las características que pide una frase. `linea(p)` entrega el dato de la ficha que la confirma, si está. */
export function rasgosEnFrase(frase) {
  const texto = limpiar(frase);
  return [...medidasEnFrase(texto), ...RASGOS.flatMap(([pedido, dicho, nombre]) => {
    const calce = texto.match(pedido);
    if (!calce) return [];
    const patron = dicho instanceof RegExp ? dicho : dicho(calce[1]);
    return [{
      nombre: typeof nombre === 'string' ? nombre : nombre(calce[1]),
      linea: (p) => lineasDe(p).find(([titulo, valor]) => patron.test(normalizar(`${titulo}: ${valor}`))),
    }];
  })];
}

// Las que hay en la tienda y otras por las que preguntan: de esas, lo correcto es decir que no hay.
const MARCAS = /\b(acer|amd|apple|asus|audio-?technica|benq|bose|corsair|dell|elgato|hp|intel|keychron|lenovo|lg|logitech|mac|microsoft|nvidia|razer|rode|samsung|sennheiser|shure|sony|wacom|alienware|aoc|canon|crucial|epson|gigabyte|huawei|hyperx|jbl|kingston|marshall|msi|philips|redragon|skullcandy|steelseries|toshiba|viewsonic|xiaomi)\b/;

/** La marca que pide una frase, con la misma forma que una característica: «un teclado Redragon». */
export function marcaEnFrase(frase) {
  const [marca] = limpiar(frase).match(MARCAS) ?? [];
  if (!marca) return [];
  const patron = /^(apple|mac)$/.test(marca) ? /\b(apple|macbook)\b/ : new RegExp(`\\b${marca}\\b`);
  return [{ nombre: marca === 'mac' ? 'de Apple' : `de ${marca.length < 4 ? marca.toUpperCase() : marca.charAt(0).toUpperCase() + marca.slice(1)}`, linea: (p) => patron.test(dichoEnFicha(p)) }];
}

const MODELOS = /\b(?:rtx|gtx|rx) ?\d{3,4}\b|\b[345]0[5-9]0\b|\bryzen [3579]\b|\bi[3579]\b|\bm[1-9]\b(?! master)/;
const TIPO_DEL_MODELO = [[/^(rtx|gtx|rx|\d)/, 'gpu'], [/^(ryzen|i\d)/, 'cpu'], [/^m/, 'laptop']];

/** Un modelo que alguien nombra y no está en la tienda, como la RTX 5090: `{ nombre, tipo }`, o null. */
export function modeloQueFalta(frase, catalogo) {
  const texto = limpiar(frase);
  const [modelo] = texto.match(MODELOS) ?? [];
  // «Tengo un i7, ¿me sirve la 4090?»: ese ya es suyo.
  if (new RegExp(`\\b(?:(?:tengo|uso|ocupo) (?:un|una|el|la)|mi) (?:[a-z]+ ){0,2}${modelo}`).test(texto)) return null;
  // Un mismo notebook se vende con varios procesadores: ahí la ficha dice «según versión».
  if (!modelo || (/^(ryzen|i\d)/.test(modelo) && /notebook|laptop|portatil|computador/.test(texto))) return null;
  if (catalogo.some((p) => normalizar(p.name).replace(/-/g, ' ').includes(modelo))) return null;
  return { nombre: modelo.toUpperCase().replace('RYZEN', 'Ryzen'), tipo: TIPO_DEL_MODELO.find(([patron]) => patron.test(modelo))[1] };
}

/** Peso en gramos según la ficha, o Infinity si no lo dice. */
export function gramosDe(p) {
  const [, cifras, unidad] = lineasDe(p).find(([titulo]) => titulo === 'Peso')?.[1].match(/([\d,]+) (kg|g)\b/) ?? [];
  return cifras ? Number(cifras.replace(',', '.')) * (unidad === 'kg' ? 1000 : 1) : Infinity;
}
