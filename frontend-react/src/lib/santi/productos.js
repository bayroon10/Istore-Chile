import copia from '../../data/catalogo.json' with { type: 'json' };
import fichas from '../../data/fichas.json' with { type: 'json' };
import { productoDeCopia, productosParecidos } from '../catalogo.js';
import { formatearPrecio } from '../formato.js';
import { limpiar, normalizar } from '../texto.js';
import { tipoDeProducto } from '../tiposProducto.js';
import { USOS } from '../usos.js';
import { gramosDe } from './rasgos.js';

// Respuestas sobre productos armadas con las fichas de la tienda, sin inventar nada.

const enLista = (textos, tipo = 'conjunction') => new Intl.ListFormat('es', { type: tipo }).format(textos);
const negrita = (p) => `**${p.name}**`;
const fichaDe = (p) => fichas[p.slug];
const minuscula = (texto) => texto.charAt(0).toLowerCase() + texto.slice(1);
export const verbosDe = (usos) => enLista(usos.map((uso) => minuscula(USOS[uso])));
export const tipoDe = (p) => tipoDeProducto(p.name, p.category?.name);
const rebaja = (p) => (p.compare_price > p.price ? Math.round((1 - p.price / p.compare_price) * 100) : 0);
const especificacion = (p, nombre) => fichaDe(p)?.specs.find(([n]) => n === nombre)?.[1];

/** Resumen de un producto: para quién es, lo que cuesta y lo que hay que saber antes. */
export function contar(p) {
  const { texto, ojo } = fichaDe(p);
  const oferta = rebaja(p) ? `, con ${rebaja(p)} % de descuento` : '';
  return { texto: `${negrita(p)} cuesta ${formatearPrecio(p.price)}${oferta}. ${texto}\n\n**Ojo:** ${ojo}`, productos: [p.slug] };
}

export function precioDe(p) {
  const antes = rebaja(p) ? ` Antes costaba ${formatearPrecio(p.compare_price)}: ahorras ${formatearPrecio(p.compare_price - p.price)}.` : '';
  return { texto: `${negrita(p)} cuesta **${formatearPrecio(p.price)}**.${antes}`, productos: [p.slug] };
}

/** ¿Está en oferta? Lo que se ahorra, o que ahora no. */
/** La oferta de un producto. Si preguntan por otro porcentaje («¿está al 50%?»), el que vale es el de la tienda. */
export function ofertaDe(p, texto) {
  if (!rebaja(p)) return { texto: `Ahora ${negrita(p)} no está en oferta. Cuesta ${formatearPrecio(p.price)}.`, productos: [p.slug] };
  const dicho = texto.match(/(\d+) ?(?:%|por ciento)/)?.[1];
  return { texto: `${dicho && Number(dicho) !== rebaja(p) ? 'No puedo darte otro descuento' : 'Sí'}: ${negrita(p)} tiene ${rebaja(p)} % de descuento. Antes costaba ${formatearPrecio(p.compare_price)}, ahora ${formatearPrecio(p.price)}: ahorras **${formatearPrecio(p.compare_price - p.price)}**.`, productos: [p.slug] };
}

/** Lo que cuestan varios productos juntos. */
export function sumar(productos) {
  const total = productos.reduce((suma, { price }) => suma + price, 0);
  return { texto: `${enLista(productos.map((p) => `${negrita(p)} (${formatearPrecio(p.price)})`))} suman **${formatearPrecio(total)}**.`, productos: productos.map(({ slug }) => slug) };
}

/** Lo malo del producto, que en las tiendas nunca aparece. */
export const loMalo = (p) => ({ texto: `Lo que tienes que saber antes de comprar ${negrita(p)}: ${minuscula(fichaDe(p).ojo)}`, productos: [p.slug] });

/** ¿Este producto sirve para jugar, viajar…? Si no es lo suyo, propone otros que sí. */
export function sirvePara(p, usos) {
  const { frase, ojo, usos: propios } = fichaDe(p);
  const cumple = usos.filter((uso) => propios.includes(uso));
  if (cumple.length === usos.length) {
    return { texto: `Sí, ${negrita(p)} te sirve para ${verbosDe(usos)}. ${frase}\n\n**Ojo:** ${ojo}`, productos: [p.slug] };
  }
  const faltan = usos.filter((uso) => !propios.includes(uso));
  const mejores = copia
    .filter((otro) => otro.slug !== p.slug && tipoDe(otro) === tipoDe(p) && faltan.every((uso) => fichaDe(otro)?.usos.includes(uso)))
    .sort((a, b) => Math.abs(a.price - p.price) - Math.abs(b.price - p.price))
    .slice(0, 2);
  const alternativas = mejores.length > 0
    ? `\n\nPara eso mira ${enLista(mejores.map((otro) => `${negrita(otro)}, a ${formatearPrecio(otro.price)}`), 'disjunction')}.`
    : '\n\nEn la tienda no hay otro del mismo tipo pensado para eso.';
  return {
    texto: `Para ${verbosDe(faltan)} no es lo suyo. ${negrita(p)} está pensado para ${verbosDe(propios)}. ${ojo}${alternativas}`,
    productos: [...mejores, p].map(({ slug }) => slug),
  };
}

// Con qué palabras se pregunta por cada dato de la ficha.
const DATOS = [
  [/\bpesa|\bpeso\b|livian|gramos|kilos/, ['Peso', 'Peso soportado']],
  [/bateria|autonomia|\bduran?\b|horas|cargar|\bcarga\b/, ['Batería', 'Carga rápida', 'Carga']],
  [/refresco|hertz|\bhz\b/, ['Refresco', 'Pantalla']],
  [/pantalla|pulgadas|resolucion/, ['Pantalla', 'Área activa']],
  [/cancela|ruido|\banc\b/, ['Cancelación de ruido', 'Tipo']],
  [/microfono/, ['Micrófono']],
  [/bluetooth|inalambric|\bcable\b|\busb\b|hdmi|thunderbolt|puerto|conect|jack|display ?port/, ['Puertos', 'Conexión', 'Conexiones', 'Conexión múltiple', 'Audio', 'Salidas', 'Cable']],
  [/procesador|\bcpu\b|nucleos/, ['Procesador', 'Núcleos', 'Procesadores']],
  [/\bram\b|memoria/, ['Memoria', 'Capacidad']],
  [/disco|almacenamiento|teras|capacidad/, ['Capacidad', 'Disco', 'Discos']],
  [/grafica|tarjeta de video|\bgpu\b/, ['Gráficos']],
  [/windows|mac ?os|\bmac\b|linux|sistema/, ['Sistema', 'Sistemas']],
  [/consum|watts?|\bfuente\b|gasta/, ['Consumo', 'Fuente recomendada', 'Potencia']],
  [/switch|interruptor|teclas/, ['Interruptores', 'Teclas', 'Formato', 'Teclado']],
  [/\bdpi\b|sensor/, ['Sensor']],
  [/agua|lluvia|sudor|resisten|aguanta/, ['Resistencia', 'Materiales']],
  [/\balto\b|altura|\bmide|medida|tamano|grande/, ['Altura', 'Pantalla', 'Área activa', 'Formato']],
  [/velocidad|lectura|escritura|rapido/, ['Lectura', 'Escritura', 'Frecuencia']],
  [/zocalo|socket/, ['Zócalo', 'Zócalos']],
  [/luces|\brgb\b|ilumina/, ['Iluminación', 'Teclado']],
  [/\bcolor(es)?\b|srgb|\bp3\b/, ['Color']],
  [/garantia/, []],
];

// Cosas que un producto tiene o no tiene: se contestan con un sí o con lo que dice la ficha.
const TIENE = /\b(?:tiene|tienen|trae|traen|viene con|vienen con|incluye|incluyen)\b.*?\b(hdmi|bluetooth|usb-? ?c|thunderbolt|display ?port|ldac|aptx|jack|lector|oled|rgb|cancelacion|microfono|teclado numerico|receptor|xlr)\b/;

// Dudas que ya responde la advertencia de la ficha: lo que se pregunta y cómo lo dice la advertencia.
const DUDAS = [
  [/android/, /android/],
  [/\bps ?5\b|play ?station|la play\b/, /ps5|playstation/],
  [/xbox/, /xbox/],
  [/notebook|laptop|portatil/, /notebook/],
  [/(cuant[oa]s|dos|2|tres|3|segund[oa]|mas de un[oa]?) (monitor|pantalla)/, /monitor externo/],
  [/(mas|agreg|ampli|aument|cambi)\w* .{0,14}(ram|memoria|disco|almacenamiento)|se puede ampliar/, /soldad|ampliar/],
  [/zurd|diestr/, /diestr/],
  [/calient|temperatura/, /calient|entibia/],
  [/bulla|(mete|hace) (mucho )?ruido|ruidos|suena|silencios|ventilador/, /suena|ventilador|cero ruido/],
  [/gabinete|cabe|que tan alto/, /gabinete|mm de alto/],
  [/cuanto ocupa|cabe en|escritorio/, /escritorio|de ancho/],
  [/mochila|pliega|doblan?/, /pliegan|mochila/],
  [/disipador/, /disipador/],
];

/** La parte de la ficha que responde justo lo que se pregunta: la advertencia o una frase de su descripción. */
export function dudaDe(p, texto) {
  const { ojo, frase, texto: descripcion } = fichaDe(p);
  const dudas = DUDAS.filter(([pregunta]) => pregunta.test(texto));
  const dicho = [ojo, frase, ...descripcion.split(/(?<=[.:]) /)].find((parte) => dudas.some(([, respuesta]) => respuesta.test(normalizar(parte))));
  return dicho ? { texto: `De ${negrita(p)} hay que saber esto: ${minuscula(dicho)}`, productos: [p.slug] } : null;
}

/** «¿Es táctil?» o «¿son inalámbricos?»: la línea de la ficha que lo confirma, o null si no lo dice. */
export function confirmar(p, rasgos) {
  const linea = rasgos.length > 0 && rasgos.every((rasgo) => rasgo.linea(p)) && rasgos[0].linea(p);
  return linea ? { texto: `Sí. ${negrita(p)} trae, en ${minuscula(linea[0])}: ${linea[1]}.`, productos: [p.slug] } : null;
}

/** Cuando la ficha no trae lo que preguntan, se dice y se muestra lo que sí trae. */
export const noLoDice = (p) => ({
  texto: `La ficha de ${negrita(p)} no trae ese dato y prefiero no inventarlo. Esto es lo que sí dice:\n\n${fichaDe(p).specs.map(([nombre, valor]) => `- **${nombre}:** ${valor}`).join('\n')}`,
  productos: [p.slug],
});

// «¿Qué puertos tiene?», «¿cuál es la impedancia?», «¿trae lápiz?» o «peso del…». En «sirve para video» no se pide un dato.
const PIDE_DATO = String.raw`(?:^(?:y )?(?:(?:el|la|los|las) )?|\b(?:que|cual es (?:el|la)|cuales son (?:los|las)|cuant[oa]s?|de que|como (?:es|son) (?:el|la|los|las)|tienen?|traen?|incluye)(?: (?:el|la|los|las|un|una|de|buen|buena|buenos|buenas))? )`;

const linea = (p, dato) => (dato ? { texto: `De ${negrita(p)}:\n\n- **${dato[0]}:** ${dato[1]}`, productos: [p.slug] } : null);

/** El dato que una pregunta nombra con el mismo título de la ficha. */
export function datoNombrado(p, texto) {
  if (/sirve|necesita|recomiend|conviene|lleva|\ble (va|pongo)/.test(texto)) return null;
  // «Puertos» calza con «qué puerto», pero «Peso» no con «cuántos pesos».
  const dicho = (titulo) => limpiar(titulo).replace(/(e?)s$/, '(?:$1s)?');
  return linea(p, fichaDe(p).specs.find(([titulo]) => new RegExp(`${PIDE_DATO}${dicho(titulo)}\\b`).test(texto)));
}

/** El dato que contesta «¿es modular?» o «¿es de aluminio?», porque lo dice con esa palabra. */
export function datoQueDice(p, texto) {
  const raiz = texto.match(/\b(?:es|son) (?:de |muy |totalmente )?([a-z]{6,})\b(?! con\b)/)?.[1].replace(/(?:[oa]s?|es)$/, '');
  return raiz ? linea(p, fichaDe(p).specs.find(([, valor]) => normalizar(valor).includes(raiz))) : null;
}

/** Un dato puntual de la ficha: peso, batería, puertos… */
export function datoDe(p, texto) {
  const pedido = DATOS.find(([patron]) => patron.test(texto));
  if (!pedido) return null;
  const buscado = texto.match(TIENE)?.[1];
  const escrito = buscado && fichaDe(p).specs.find(([, valor]) => normalizar(valor).includes(buscado));
  if (escrito) return { texto: `Sí. ${negrita(p)} trae, en ${minuscula(escrito[0])}: ${escrito[1]}.`, productos: [p.slug] };
  const hallados = pedido[1].map((nombre) => [nombre, especificacion(p, nombre)]).filter(([, valor]) => valor).slice(0, 3);
  if (hallados.length === 0) return noLoDice(p);
  const inicio = buscado ? `Su ficha no menciona ${buscado.toUpperCase()}. Lo que trae ${negrita(p)}:` : `De ${negrita(p)}:`;
  return { texto: `${inicio}\n\n${hallados.map(([nombre, valor]) => `- **${nombre}:** ${valor}`).join('\n')}`, productos: [p.slug] };
}

/** Qué comprar junto a un producto, con la razón. */
export function complementos(p) {
  const { combina = [], evita = [] } = fichaDe(p);
  const lineas = combina.map(([slug, razon]) => `- ${negrita(productoDeCopia(slug))}, a ${formatearPrecio(productoDeCopia(slug).price)}. ${razon}`);
  const cuidado = evita.map(([slug, razon]) => `\n\n**No lo juntes con** ${productoDeCopia(slug).name}. ${razon}`).join('');
  return { texto: `Con ${negrita(p)} van bien:\n\n${lineas.join('\n')}${cuidado}`, productos: combina.map(([slug]) => slug) };
}

/** «¿Qué disipador le sirve al i9?»: lo que combina con el producto, dentro de los tipos pedidos. */
export function parejasDe(p, tipos) {
  const directas = (fichaDe(p).combina ?? []).map(([slug, razon]) => [productoDeCopia(slug), razon]);
  const inversas = copia.flatMap((otro) => (fichaDe(otro)?.combina ?? []).filter(([slug]) => slug === p.slug).map(([, razon]) => [otro, razon]));
  const halladas = [...directas, ...inversas].filter(([otro], i, todas) => tipos.includes(tipoDe(otro)) && todas.findIndex(([q]) => q === otro) === i).slice(0, 3);
  if (halladas.length === 0) return null;
  return {
    texto: `Para ${negrita(p)}:\n\n${halladas.map(([otro, razon]) => `- ${negrita(otro)}, a ${formatearPrecio(otro.price)}. ${razon}`).join('\n')}`,
    productos: halladas.map(([{ slug }]) => slug),
  };
}

/** El mismo dato en varios productos: «¿cuál pesa menos?». */
export function compararDato(productos, texto) {
  if (/barat|economic|\bcar[oa]s?\b|precio|cuestan?\b|\bvalen?\b|\bsalen?\b/.test(texto)) {
    const orden = [...productos].sort((a, b) => a.price - b.price);
    return { texto: `Del más económico al más caro:\n\n${orden.map((p) => `- ${negrita(p)}: ${formatearPrecio(p.price)}`).join('\n')}`, productos: orden.map(({ slug }) => slug) };
  }
  const nombres = DATOS.find(([patron]) => patron.test(texto))?.[1] ?? [];
  const filas = productos.map((p) => [p, nombres.map((nombre) => especificacion(p, nombre)).find(Boolean)]);
  if (!filas.some(([, valor]) => valor)) return null;
  return { texto: `Esto dice la ficha de cada uno:\n\n${filas.map(([p, valor]) => `- ${negrita(p)}: ${valor ? minuscula(valor) : 'no lo dice'}`).join('\n')}`, productos: productos.map(({ slug }) => slug) };
}

/** «¿Con cuál me quedo?»: el primero que sirva para lo que se viene hablando. */
export function elegir(productos, usos) {
  const p = productos.find((otro) => usos.every((uso) => fichaDe(otro)?.usos.includes(uso))) ?? productos[0];
  return { texto: `Yo me quedo con ${negrita(p)}, a ${formatearPrecio(p.price)}. ${fichaDe(p).frase}\n\n**Ojo:** ${fichaDe(p).ojo}`, productos: [p.slug] };
}

/** Los productos lado a lado. Si se dice para qué, y solo uno sirve para eso, lo dice primero. */
export function comparar(productos, usos = []) {
  const [barato, ...resto] = [...productos].sort((a, b) => a.price - b.price);
  const caro = resto.at(-1);
  const diferencia = caro.price - barato.price;
  const precios = diferencia === 0
    ? `${negrita(barato)} y ${negrita(caro)} cuestan lo mismo: ${formatearPrecio(barato.price)}.`
    : `${negrita(barato)} es el más económico, a ${formatearPrecio(barato.price)}. ${negrita(caro)} cuesta ${formatearPrecio(diferencia)} más.`;
  const eleccion = productos.map((p) => `- **${p.name}:** ${fichaDe(p).frase}`).join('\n');
  const sirven = usos.length > 0 ? productos.filter((p) => usos.every((uso) => fichaDe(p).usos.includes(uso))) : [];
  const conviene = sirven.length === 1 ? `Para ${verbosDe(usos)}, ${negrita(sirven[0])}. ` : '';
  return { texto: `${conviene}${precios}\n\n${eleccion}`, tabla: productos.map(({ slug }) => slug) };
}

/** Filas para mirar productos lado a lado: solo los datos que comparten al menos dos. */
export function filasComunes(productos) {
  const nombres = [...new Set(productos.flatMap((p) => fichaDe(p)?.specs.map(([n]) => n) ?? []))];
  return nombres
    .filter((nombre) => productos.filter((p) => especificacion(p, nombre)).length > 1)
    .map((nombre) => [nombre, productos.map((p) => especificacion(p, nombre) ?? 'No informado')]);
}

const vatios = (texto) => Number(texto?.match(/(\d{3,4}) W/)?.[1] ?? 0);

/** ¿Se pueden usar juntos? Responde solo si las fichas traen el dato que lo decide. */
export function compatibles(a, b) {
  const pareja = [[a, b], [b, a]];
  const productos = [a.slug, b.slug];
  for (const [uno, otro] of pareja) {
    const razon = fichaDe(uno).evita?.find(([slug]) => slug === otro.slug)?.[1];
    if (razon) return { texto: `No los juntes. ${razon}`, productos };
  }
  for (const [uno, otro] of pareja) {
    const razon = fichaDe(uno).combina?.find(([slug]) => slug === otro.slug)?.[1];
    if (razon) return { texto: `Sí, van bien juntos. ${razon}`, productos };
  }
  for (const [uno, otro] of pareja) {
    const minimo = vatios(especificacion(uno, 'Fuente recomendada'));
    const potencia = vatios(especificacion(otro, 'Potencia'));
    if (minimo && potencia) return { texto: potencia >= minimo ? `Sí. ${negrita(uno)} pide una fuente de ${minimo} W y ${negrita(otro)} entrega ${potencia} W.` : `No alcanza: ${negrita(uno)} pide ${minimo} W y ${negrita(otro)} entrega ${potencia} W.`, productos };
    const zocalo = especificacion(uno, 'Zócalo');
    const admitidos = especificacion(otro, 'Zócalo') ?? especificacion(otro, 'Zócalos');
    if (zocalo && admitidos) return { texto: admitidos.includes(zocalo) ? `Sí, los dos usan el zócalo ${zocalo}.` : `No: ${negrita(uno)} usa el zócalo ${zocalo} y ${negrita(otro)}, ${admitidos}.`, productos };
  }
  return { texto: `Las fichas de ${negrita(a)} y ${negrita(b)} no traen un dato que lo decida, así que no te lo voy a asegurar. Cuéntame cómo los quieres conectar y lo vemos.`, tabla: productos };
}

/** Los tres mejores descuentos, en porcentaje. */
export function ofertas(tipos = []) {
  const lista = copia
    .filter((p) => rebaja(p) && (tipos.length === 0 || tipos.includes(tipoDe(p))))
    .sort((a, b) => rebaja(b) - rebaja(a))
    .slice(0, 3);
  if (lista.length === 0) return { texto: 'Ahora no hay ofertas de ese tipo.' };
  return {
    texto: `Los mejores descuentos de hoy:\n\n${lista.map((p) => `- ${negrita(p)}: ${rebaja(p)} % menos, queda en ${formatearPrecio(p.price)}.`).join('\n')}`,
    productos: lista.map(({ slug }) => slug),
  };
}

/** Un parecido que cueste menos (o más, con `sentido` 1). */
export function parecido(p, sentido = -1) {
  const otros = productosParecidos(p, 20)
    .filter((otro) => tipoDe(otro) === tipoDe(p) && (otro.price - p.price) * sentido > 0)
    .slice(0, 2);
  if (otros.length === 0) return { texto: `${negrita(p)} ya es ${sentido < 0 ? 'el más económico' : 'el más caro'} de su tipo en la tienda.`, productos: [p.slug] };
  return {
    texto: otros.map((otro) => `${negrita(otro)} cuesta ${formatearPrecio(otro.price)}, ${formatearPrecio(Math.abs(otro.price - p.price))} ${sentido < 0 ? 'menos' : 'más'}. ${fichaDe(otro).frase}`).join('\n\n'),
    productos: otros.map(({ slug }) => slug),
  };
}

// Por qué tipo de producto conviene partir en cada uso, cuando la persona no pide uno.
const PARTIR_POR = {
  streaming: ['microfono', 'camara', 'botonera'],
  podcast: ['microfono', 'interfaz', 'audifonos'],
  gamer: ['mouse', 'teclado', 'audifonos', 'monitor', 'laptop'],
  programar: ['laptop', 'teclado', 'monitor'],
  video: ['laptop', 'monitor', 'ssd'],
  '3d': ['laptop', 'gpu', 'ram'],
  ia: ['gpu', 'laptop', 'ram'],
  musica: ['interfaz', 'microfono', 'audifonos'],
  diseno: ['tableta', 'monitor', 'laptop'],
  estudiar: ['laptop', 'audifonos', 'mouse'],
  oficina: ['mouse', 'teclado', 'monitor', 'laptop'],
  viajar: ['audifonos', 'buds', 'laptop'],
  deporte: ['buds', 'audifonos'],
};

/**
 * Recomienda hasta tres productos. Ordena por lo bien que calzan con el uso; los usos de cada
 * ficha van del más propio al menos propio. Si se piden varios tipos, muestra uno de cada uno.
 */
export function recomendar({ tipos = [], usos = [], tope = Infinity, piso = 0, sentido = 0, rasgos = [], liviano = false, palabra }) {
  const calce = (p) => usos.reduce((suma, uso) => {
    const lugar = fichaDe(p)?.usos.indexOf(uso) ?? -1;
    return suma + (lugar < 0 ? 0 : 10 - lugar);
  }, 0);
  const cumplen = (p) => usos.every((uso) => fichaDe(p)?.usos.includes(uso));
  // Lo que se pidió con nombre propio, como 4K, y que el producto destaca en su resumen.
  const destaca = (p) => Boolean(palabra) && normalizar(`${p.name} ${fichaDe(p)?.frase}`).includes(palabra);
  const candidatos = copia.filter((p) => p.stock > 0 && p.price <= tope && p.price >= piso && (tipos.length === 0 || tipos.includes(tipoDe(p))) && (usos.length === 0 || calce(p) > 0) && rasgos.every(({ linea }) => linea(p)));
  // Con presupuesto conviene aprovecharlo; sin él, partir por lo más económico.
  const porPrecio = (a, b) => (a.price - b.price) * (sentido || (tope < Infinity ? -1 : 1));
  if (liviano) return candidatos.sort((a, b) => gramosDe(a) - gramosDe(b)).slice(0, 3);
  const orden = sentido
    ? candidatos.sort(porPrecio)
    : candidatos.sort((a, b) => cumplen(b) - cumplen(a) || destaca(b) - destaca(a) || calce(b) - calce(a) || porPrecio(a, b));
  const vistos = new Set();
  const primeros = tipos.length === 0 ? PARTIR_POR[usos[0]] ?? [] : [];
  const turno = (p) => (primeros.indexOf(tipoDe(p)) + primeros.length + 1) % (primeros.length + 1);
  const variados = orden.filter((p) => !vistos.has(tipoDe(p)) && vistos.add(tipoDe(p))).sort((a, b) => turno(a) - turno(b));
  const elegidos = sentido || variados.length < 2 ? orden : [...variados, ...orden.filter((p) => !variados.includes(p))];
  return elegidos.slice(0, 3);
}

/** Presenta una recomendación con la razón de cada producto. */
export function presentar(productos, { usos = [], tope = Infinity, piso = 0, sentido = 0, rasgos = [], liviano = false }) {
  const para = `${usos.length > 0 ? ` para ${verbosDe(usos)}` : ''}${rasgos.map(({ nombre }) => ` ${nombre}`).join('')}`;
  const hasta = `${piso > 0 ? ` desde ${formatearPrecio(piso)}` : ''}${tope < Infinity ? ` hasta ${formatearPrecio(tope)}` : ''}`;
  const peso = (p) => (liviano && gramosDe(p) < Infinity ? ` Pesa ${minuscula(especificacion(p, 'Peso'))}.` : '');
  const orden = sentido > 0 ? 'del más económico al más caro' : 'del más caro al más económico';
  const titulo = productos.length === 1 ? `Esto es lo que tengo${para}${hasta}:` : sentido ? `Estos son${para}${hasta}, ${orden}:` : `Yo miraría estos${para}${hasta}:`;
  return {
    texto: `${titulo}\n\n${productos.map((p) => `- ${negrita(p)}, a ${formatearPrecio(p.price)}. ${fichaDe(p)?.frase ?? ''}${peso(p)}`).join('\n')}`,
    productos: productos.map(({ slug }) => slug),
  };
}
