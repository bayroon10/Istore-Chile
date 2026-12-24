import copia from '../../data/catalogo.json' with { type: 'json' };
import api from '../api.js';
import { buscarEnFrase, normalizar, precioMaximo, tiposEnFrase } from '../catalogo.js';
import { ENVIOS } from '../envios.js';
import { formatearPrecio } from '../formato.js';
import { montoEnFrase, responderSetup } from '../setups.js';
import { calcular, consultarFecha, convertir } from './calculos.js';
import { buscarEnWikipedia } from './enciclopedia.js';
import { limpiar, nombrados, usosEnFrase } from './entender.js';
import { explicar } from './glosario.js';
import { consultarOpiniones, mejorEvaluados, pideLoMejorEvaluado, pideOpiniones, preguntaComoFuncionan, TEMAS_DE_OPINIONES } from './opiniones.js';
import { comparar, compatibles, complementos, contar, datoDe, loMalo, ofertas, parecido, parejasDe, precioDe, presentar, recomendar, sirvePara, tipoDe } from './productos.js';

// Lo que Santi sabe responder sin la IA. Solo afirma datos de las fichas, de cómo funciona la
// tienda o de una fuente citada; cuando no sabe, lo dice.

const SALUDO = /^(hola+|holi|buenas|buenos dias|buenas tardes|buenas noches|hey|alo|wena)( santi| perrito| amigo)?( como estas| que tal| como va| como andas)?$/;
const GRACIAS = /^(ya )?(muchas |mil )?(gracias|vale|ok|okay|genial|perfecto|bacan|buenisimo|excelente)( santi| amigo| perrito)?$/;
const DESPEDIDA = /^(chao|chau|adios|nos vemos|hasta luego|bye)( santi)?$/;

const CHISTES = [
  '¿Qué le dice un bit a otro? Nos vemos en el bus. Yo me subo por la puerta de atrás.',
  '¿Por qué los programadores confunden Halloween con Navidad? Porque 31 OCT es igual a 25 DEC.',
  'Hay 10 tipos de personas: las que entienden binario y las que no.',
  'Mi dueño me dijo «busca el ratón» y volví con un Logitech. Todavía no entiende por qué le faltan 89.990 pesos.',
];

const TEMAS = [
  [/quien eres|como te llamas|que (cosas )?(puedes|sabes) hacer|como funcionas|en que me (puedes )?ayud|^(necesito |quiero )?ayuda$/, () => ({
    texto: 'Soy **Santi**, el quiltro de la tienda. Puedo:\n\n- Recomendarte algo según tu uso y tu presupuesto\n- Comparar productos y decirte lo bueno y lo malo\n- Armarte un setup completo y llevarlo a la bolsa\n- Explicarte cualquier término de tecnología\n- Sacar cuentas y conversarte de otros temas',
    opciones: ['¿Qué hay en oferta?', 'Ármame un setup gamer con 1 millón', '¿Qué cambia entre RAM y SSD?'],
  })],
  [/eres (una? )?(ia|robot|bot|persona|humano|perro|real)/, () => ({ texto: 'Soy un perro digital: detrás hay un programa con inteligencia artificial, y cuando ella no responde uso lo que sé de la tienda. Humano no soy, aunque escucho mejor que varios.' })],
  [/que raza/, () => ({ texto: 'Quiltro, y a mucha honra. Mezcla de todo lo bueno del barrio.' })],
  [/chiste|hazme reir/, () => ({ texto: CHISTES[Math.floor(Math.random() * CHISTES.length)], opciones: ['Cuéntame otro chiste'] })],
  [/envio|despacho|reparto|demora en llegar|retiro en/, () => ({ texto: `En el checkout eliges ${ENVIOS.map(({ metodo, costo }) => `**${metodo}** (${costo ? formatearPrecio(costo) : 'gratis'})`).join(' o ')}. Es una tienda de demostración, así que no se despacha nada de verdad.` })],
  [/^como (hago|se hace|puedo hacer) (un |una )?(pedido|compra)|^como (compro|se compra|puedo comprar)( algo)?( aqui| aca)?$/, () => ({ texto: 'Abre un producto, toca **Añadir a la bolsa** y después **Pagar ahora**. Necesitas una cuenta, y la bolsa te espera mientras la creas. Es una tienda de demostración: se paga con una tarjeta de prueba y no se cobra nada.', opciones: ['¿Cómo se paga?', '¿Qué hay en oferta?'] })],
  [/(como|donde|puedo) (se |hago para |puedo )?pag|medios? de pago|formas? de pago|webpay|transferencia|tarjeta de (credito|debito)|cuotas/, () => ({ texto: 'Se paga con tarjeta mediante Stripe, en modo de prueba: no se cobra dinero real. **No uses una tarjeta verdadera.** Para probar sirve la 4242 4242 4242 4242, con cualquier fecha futura y código.' })],
  ...TEMAS_DE_OPINIONES,
  [/\bmis? (pedido|compra|orden)|seguimiento|(cancel|anul)\w* (el |un |una |la |mi )?(pedido|compra|orden)|pedido pendiente|pagar (mas tarde|despues)/, () => ({ texto: 'Tus pedidos están en **Cuenta**, después de iniciar sesión. Ahí ves cada uno como un boleto con su recorrido. Si uno está pendiente, puedes pagarlo o cancelarlo ahí mismo. Si pasa una hora sin pago, se anula solo y los productos vuelven a la tienda.', enlace: ['/mi-cuenta', 'Ir a tu cuenta'] })],
  [/(olvid|perdi|recuper|restablec|cambi)\w* (.{0,20} )?(contrasena|clave|password)|no (puedo|me deja|logro) (entrar|ingresar|iniciar sesion)/, () => ({ texto: 'En **Cuenta**, toca «¿Olvidaste tu contraseña?», escribe tu correo y te llega un enlace para elegir otra. Dura una hora. Si ya iniciaste sesión, ahí mismo la puedes cambiar.', enlace: ['/mi-cuenta', 'Ir a tu cuenta'] })],
  [/garantia|devol[uv]|reembolso|boleta|factura/, () => ({ texto: 'No hay garantías, boletas ni devoluciones que ofrecerte: esta es una tienda de demostración y no realiza ventas reales.' })],
  [/(donde|que direccion).*(tienda|estan|quedan|ubica)|sucursal|tienda fisica|telefono de contacto|como los contacto/, () => ({ texto: 'No hay local ni atención de verdad: iStore Chile es un proyecto de portafolio que vive solo en internet.' })],
  [/panel de (administracion|prueba)|(probar|usar|ver|entrar al) (el |tu )?panel\b|administra\w* (de )?(la |esta |tu )?(tienda|pagina|web)/, () => ({
    texto: 'La tienda tiene un panel para despachar pedidos, cambiar el stock y revisar opiniones. El de prueba lo puede usar cualquiera, sin cuenta y con datos inventados.',
    enlace: ['/panel', 'Probar el panel'],
  })],
  [/quien (hizo|creo|desarrollo|programo|diseno)|(como|con que) (esta|fue|se|la) (hech|hizo|hicieron|construi)|que tecnologias|codigo fuente|portafolio|este proyecto|esta (pagina|tienda|web)/, () => ({
    texto: 'Es el proyecto de portafolio de **Bayroon10**. La tienda usa **React**, el servidor **Laravel** con **PostgreSQL**, los pagos de prueba van por **Stripe** y yo converso con una IA de Google. El código está en GitHub: el enlace va al pie de cada página.',
    enlace: ['/proyecto', 'Ver cómo está hecho'],
  })],
  [/privacidad|mis datos|datos personales|guardas (esta|la|mis|lo)/, () => ({ texto: 'Esta conversación se guarda solo en tu navegador y la puedes borrar cuando quieras. Tus preguntas viajan a la IA para responderlas. No escribas claves ni datos de tarjetas. Los detalles están en la **Política de Privacidad**.', enlace: ['/privacidad', 'Leer la política'] })],
  [/^(me llamo|mi nombre es|soy) [a-z]+( [a-z]+)?$/, (texto) => ({ texto: `¡Un gusto, ${texto.split(' ').slice(texto.startsWith('soy') ? 1 : texto.startsWith('me') ? 2 : 3).map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1)).join(' ')}! ¿En qué te ayudo?` })],
  [/te quiero|eres (el mejor|bacan|lindo|bueno|un amor)|buen (perro|chico)/, () => ({ texto: '*Mueve la cola.* Tú también me caes bien. ¿Seguimos?' })],
  [/eres (tonto|malo|pesimo|inutil)|no sirves/, () => ({ texto: 'Pucha, perdona. Dime qué esperabas y lo intento de nuevo.' })],
];

/** Saludos, cuentas, fechas y conversiones: se responden al tiro y sin error, con o sin IA. */
export function responderAlInstante(pregunta) {
  const texto = limpiar(pregunta);
  if (SALUDO.test(texto)) return { texto: '¡Hola! ¿Qué andas buscando? Dime un producto, para qué lo usarías o cuánto quieres gastar. También podemos conversar de otra cosa.' };
  if (GRACIAS.test(texto)) return { texto: '¡De nada! Si necesitas algo más, aquí estoy.' };
  if (DESPEDIDA.test(texto)) return { texto: '¡Chao! Cuídate, y vuelve cuando quieras.' };
  const exacta = calcular(pregunta) ?? consultarFecha(pregunta) ?? convertir(pregunta);
  return exacta && { texto: exacta };
}

/** Setup con presupuesto. Las piezas y las sumas salen del catálogo. */
export function responderConSetup(pregunta, anteriores) {
  const respuesta = responderSetup(pregunta, anteriores);
  return respuesta && {
    texto: respuesta.text,
    opciones: respuesta.opciones,
    setup: respuesta.setup && { productos: respuesta.setup.productos.map(({ slug }) => slug), total: respuesta.setup.total },
  };
}

async function consultarStock(producto) {
  const productos = [producto.slug];
  try {
    const { data } = await api.get(`/products/${encodeURIComponent(producto.slug)}`);
    return { productos, texto: data.stock > 0 ? `Sí, quedan ${data.stock} unidades de ${data.name}.` : `${data.name} está agotado por ahora.` };
  } catch {
    return { productos, texto: `No pude confirmar el stock de ${producto.name}. Abre el producto para verlo cuando el servidor responda.` };
  }
}

const SUPERLATIVO = /\b(el|la|los|las) mas (car|barat|economic)/;

/** Preguntas sobre uno o más productos. `producto` es del que se venía hablando. */
function sobreProductos(pregunta, texto, producto) {
  if (preguntaComoFuncionan(texto)) return null;
  const productos = nombrados(pregunta);
  const [primero] = productos;
  if (!primero && pideLoMejorEvaluado(texto)) return mejorEvaluados(tiposEnFrase(pregunta));

  if (productos.length > 1) {
    return /compatib|funciona|sirven? (juntos|con)|van? (bien )?(juntos|con)|calza|soporta|le sirve/.test(texto)
      ? compatibles(productos[0], productos[1])
      : comparar(productos);
  }
  if (primero && producto && producto.slug !== primero.slug && /cambia|diferencia|compar|mejor que|\bvs\b/.test(texto)) return comparar([producto, primero]);
  if (primero && producto && producto.slug !== primero.slug && /^(y )?(es )?(compatib|funciona con|sirve con|va bien con)/.test(texto)) return compatibles(producto, primero);

  // Sin nombre, solo se asume el producto anterior si la pregunta no pide otra cosa.
  const p = primero ?? (tiposEnFrase(pregunta).length === 0 ? producto : null);
  // «El más caro» pide buscar entre todos, no algo parecido a este.
  if (!p || (!primero && SUPERLATIVO.test(texto))) return null;

  if (/stock|\bquedan?\b|disponible|unidades|agotad/.test(texto)) return consultarStock(p);
  if (pideOpiniones(texto)) return consultarOpiniones(p);
  const cuotas = texto.match(/(\d{1,2}) cuotas/)?.[1];
  if (cuotas) return { texto: `**${p.name}** en ${cuotas} cuotas sin interés sale **${formatearPrecio(Math.ceil(p.price / cuotas))} al mes**. Es solo la cuenta: aquí los pagos son de prueba.`, productos: [p.slug] };
  if (/cuanto (cuesta|vale|sale|esta)|\bprecio\b|que valor/.test(texto)) return precioDe(p);
  if (/de malo|lo malo|desventaja|contras?\b|problema|defecto|peor/.test(texto)) return loMalo(p);
  const pedidos = tiposEnFrase(pregunta).filter((tipo) => tipo !== tipoDe(p));
  const parejas = pedidos.length > 0 && parejasDe(p, pedidos);
  if (parejas) return parejas;
  if (/que mas necesito|combina|complement|accesorio|que le falta|acompan|que le va/.test(texto)) return complementos(p);
  if (/mas barat|mas economic|alternativa|parecid|similar/.test(texto)) return parecido(p);
  if (/mas car[oa]|algo mejor|superior/.test(texto)) return parecido(p, 1);
  const usos = usosEnFrase(pregunta);
  if (usos.length > 0 && (primero || /sirve|funciona|aguanta|para/.test(texto))) return sirvePara(p, usos);
  const dato = datoDe(p, texto);
  if (dato) return dato;
  return primero ? contar(p) : null;
}

const NOMBRES = { ram: 'memorias RAM', ssd: 'discos SSD', gpu: 'tarjetas de video', cpu: 'procesadores', monitor: 'monitores', laptop: 'notebooks', fuente: 'fuentes de poder', placa: 'placas madre', disipador: 'disipadores', audifonos: 'audífonos', microfono: 'micrófonos', interfaz: 'interfaces de audio', teclado: 'teclados', mouse: 'mouse', brazo: 'brazos para monitor' };
const DEFINICION = /^(y )?(que (es|son|significa|quiere decir|hace|hacen|tan importante)|para que sirven?|como funcionan?|explica|definicion|cuant[oa]s? (ram|memoria|nucleos|hz|hertz|watts|dpi|fps|nits|vram)|sirve de algo|vale la pena|como (creo|hago|elijo|invento) una (buena )?(clave|contrasena))/;

function deTecnologia(texto, pregunta) {
  const explicado = explicar(pregunta);
  // «OLED» pide una explicación; «un notebook OLED», un producto.
  const corta = texto.split(' ').length <= 3 && !/^una?s? /.test(texto);
  if (!explicado || !(DEFINICION.test(texto) || corta || /\b(vs|versus|o|entre|diferencia|cambia)\b/.test(texto))) return null;
  return { texto: explicado.texto, opciones: explicado.tipos.filter((tipo) => NOMBRES[tipo]).map((tipo) => `Muéstrame ${NOMBRES[tipo]}`) };
}

const COMPRA = /busco|quiero|necesito|recomiend|algo para|algun|cual(es)?\b|comprar|regal|muestra|mostra|tienen|tienes|hay\b|opciones|que .* (me )?(sirve|conviene)|mejor|barat|economic|car[oa]\b|tengo|presupuesto|menos de|hasta/;

function deCompra(pregunta, texto, anteriores) {
  const seguimiento = SUPERLATIVO.test(texto) || /^(y|o|pero|mejor|ahora|entonces)\b|^(uno|una|algo) mas|^(mas|menos) /.test(texto);
  const previa = (extraer) => (seguimiento ? anteriores.map(extraer).findLast((lista) => lista.length > 0) ?? [] : []);
  const propios = tiposEnFrase(pregunta);
  const tipos = propios.length > 0 ? propios : previa(tiposEnFrase);
  const usosPropios = usosEnFrase(pregunta);
  const usos = usosPropios.length > 0 || propios.length > 0 ? usosPropios : previa(usosEnFrase);
  const maximo = precioMaximo(normalizar(pregunta));
  const tope = maximo < Infinity ? maximo : montoEnFrase(pregunta) ?? Infinity;
  const sentido = /mas barat|economic|menor precio/.test(texto) ? 1 : /mas car[oa]|tope de linea|premium/.test(texto) ? -1 : 0;

  if (/oferta|descuento|rebaja|promocion|cupon/.test(texto)) return ofertas(propios);
  if (tipos.length === 0 && !(COMPRA.test(texto) && (usos.length > 0 || tope < Infinity || sentido))) return null;

  const productos = recomendar({ tipos, usos, tope, sentido, palabra: texto.match(/\b(4k|1440p|oled)\b/)?.[1] });
  if (productos.length > 0) return presentar(productos, { usos, tope, sentido });

  // Nada calza: se dice cuál es la condición que lo impide.
  const [masBarato] = recomendar({ tipos, usos, sentido: 1 });
  if (masBarato && tope < Infinity) return { texto: `Con ${formatearPrecio(tope)} no alcanza. Lo más económico que tengo para eso es **${masBarato.name}**, a ${formatearPrecio(masBarato.price)}.`, productos: [masBarato.slug] };
  const [cercano] = recomendar({ tipos, tope });
  return cercano ? { texto: `No tengo uno pensado para eso. Lo más cercano es **${cercano.name}**, a ${formatearPrecio(cercano.price)}.`, productos: [cercano.slug] } : null;
}

const CONSOLA = /play ?station|\bps\d\b|\bxbox\b|nintendo/;

function porMarca(pregunta, texto) {
  if (CONSOLA.test(texto)) return null;
  const encontrados = buscarEnFrase(pregunta, { tipos: [] });
  return encontrados.length > 0 ? presentar(encontrados, {}) : null;
}

const PIDE_COSA = /^(y )?(tienen|venden|tienes|vendes|hay|busco|ando buscando|quiero|necesito)( (comprar|un|una|unos|unas|algun|alguna|algunos|algunas|el|la|los|las))* ([a-z0-9 ]{3,40})$/;

/** Alguien quiere comprar, pero falta saber qué, o es algo que la tienda no tiene. */
function deCompraAbierta(texto) {
  if (/regal/.test(texto)) {
    return {
      texto: '¡Buena! Para acertar con el regalo dime dos cosas: qué le gusta hacer a esa persona y cuánto quieres gastar.',
      opciones: ['Regalo para alguien que viaja, hasta 300 mil', 'Regalo para un gamer, hasta 150 mil', 'Regalo para alguien que dibuja'],
    };
  }
  const cosa = texto.match(PIDE_COSA)?.[5];
  return cosa ? {
    texto: `No encontré «${cosa}» en la tienda. Lo que hay son notebooks, piezas de PC, monitores, teclados, mouse, audífonos, micrófonos y equipos para crear contenido.`,
    opciones: ['¿Qué hay en oferta?', 'Un notebook para estudiar', 'Audífonos para viajar'],
  } : null;
}

/**
 * Responde sin la IA. `anteriores` son las preguntas previas, de la más antigua a la más nueva, y
 * `slug`, el producto del que se venía hablando o el que está abierto.
 */
export async function responderLocal(pregunta, { anteriores = [], slug, senal } = {}) {
  const texto = limpiar(pregunta);
  const producto = copia.find((p) => p.slug === slug);
  const respuesta = responderAlInstante(pregunta)
    ?? responderConSetup(pregunta, anteriores)
    ?? await sobreProductos(pregunta, texto, producto)
    ?? TEMAS.find(([patron]) => patron.test(texto))?.[1](texto)
    ?? deTecnologia(texto, pregunta)
    ?? deCompra(pregunta, texto, anteriores)
    ?? porMarca(pregunta, texto)
    ?? deCompraAbierta(texto)
    ?? await buscarEnWikipedia(pregunta, senal);
  return respuesta ?? {
    texto: 'Esa no la sé responder sin la IA, y ahora no está disponible. Sí puedo recomendarte un producto, armar un setup, comparar o explicarte un término de tecnología.',
    opciones: ['¿Qué hay en oferta?', 'Un notebook para estudiar', '¿Qué cambia entre RAM y SSD?'],
  };
}

/** Preguntas para seguir, según lo que se acaba de responder. */
export function sugerencias({ opciones, productos = [], tabla = [], setup }, pregunta) {
  if (opciones) return opciones.filter((opcion) => opcion !== pregunta);
  if (setup) return [`¿Y con ${formatearPrecio(Math.ceil(setup.total * 1.5 / 100_000) * 100_000)}?`];
  const vistos = [...tabla, ...productos].map((slug) => copia.find((p) => p.slug === slug)).filter(Boolean);
  if (vistos.length === 0) return [];
  const [uno, otro] = vistos;
  const mismoTipo = otro && tipoDe(uno) === tipoDe(otro);
  return (tabla.length > 0 || !mismoTipo
    ? [`¿Qué le combina al ${uno.name}?`, `¿Qué tiene de malo ${uno.name}?`]
    : [`Compara ${uno.name} con ${otro.name}`, `¿Qué tiene de malo ${uno.name}?`]
  ).filter((opcion) => opcion !== pregunta);
}
