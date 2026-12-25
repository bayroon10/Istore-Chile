import copia from '../../data/catalogo.json' with { type: 'json' };
import api from '../api.js';
import { buscarEnFrase, tiposEnFrase } from '../catalogo.js';
import { ENVIOS } from '../envios.js';
import { formatearPrecio, unidades } from '../formato.js';
import { montoEnFrase, precioMaximo, precioMinimo } from '../montos.js';
import { limpiar, normalizar } from '../texto.js';
import { familiaDe } from '../tiposProducto.js';
import { calcular, consultarFecha, convertir } from './calculos.js';
import { buscarEnWikipedia } from './enciclopedia.js';
import { nombrados, sinSuNombre, usosEnFrase } from './entender.js';
import { explicar } from './glosario.js';
import { consultarOpiniones, mejorEvaluados, pideLoMejorEvaluado, pideOpiniones, preguntaComoFuncionan, TEMAS_DE_OPINIONES } from './opiniones.js';
import {
  comparar, compararDato, compatibles, complementos, confirmar, contar, datoDe, datoNombrado, datoQueDice, dudaDe, elegir, loMalo, noLoDice, ofertaDe, ofertas, parecido, parejasDe, precioDe, presentar, recomendar, sirvePara,
  sumar, tipoDe,
} from './productos.js';
import { contarPedidos, preguntaPorSuPedido } from './pedidos.js';
import { marcaEnFrase, modeloQueFalta, rasgosEnFrase } from './rasgos.js';
import { hablaDelSetup, preguntaPorArmado, responderSetup } from './setup.js';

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
  [/envio|despacho|reparto|demora en llegar|\bretir(o|ar|arlo)\b|\b(me|nos) (llega|mandan|envian)\b (?!un )|\ben region/, () => ({ texto: `En el checkout eliges ${ENVIOS.map(({ metodo, costo }) => `**${metodo}** (${costo ? formatearPrecio(costo) : 'gratis'})`).join(' o ')}. Es una tienda de demostración, así que no se despacha nada de verdad.` })],
  [/^como (hago|se hace|puedo hacer) (un |una )?(pedido|compra)|^como (compro|se compra|puedo comprar)( algo)?( aqui| aca)?$|(agreg|anad|pon|met|ech)\w* .{0,20}(bolsa|carro|carrito)/, () => ({ texto: 'Abre un producto, toca **Añadir a la bolsa** y después **Pagar ahora**. No hace falta crear una cuenta. Es una tienda de demostración: se paga con una tarjeta de prueba y no se cobra nada.', opciones: ['¿Cómo se paga?', '¿Qué hay en oferta?'] })],
  [/\b(sin|necesit\w*|tengo que|hay que|hace falta|debo|puedo|como)( (una|tener|crear(me)?|hacer(me)?|abrir))* cuenta\b|\bregistrar(me|se)\b/, () => ({ texto: 'No necesitas una cuenta para comprar: aprieta **Pagar ahora** en tu bolsa y listo. Después puedes ponerle un correo y una contraseña para volver a ver tus pedidos desde cualquier equipo.', enlace: ['/mi-cuenta', 'Ir a tu cuenta'] })],
  [/(como|donde|puedo) (se |hago para |puedo )?pag|medios? de pago|formas? de pago|webpay|transferencia|tarjeta de (credito|debito)|cuotas/, () => ({ texto: 'Se paga con tarjeta mediante Stripe, en modo de prueba: no se cobra dinero real. **No uses una tarjeta verdadera.** Para probar sirve la 4242 4242 4242 4242, con cualquier fecha futura y código.' })],
  ...TEMAS_DE_OPINIONES,
  [/\bmis? (pedido|compra|orden)|seguimiento|(cancel|anul)\w* .{0,14}(pedido|compr|orden)|(pedido|compra|orden) .{0,24}(cancel|anul)|pedido pendiente|pagar (mas tarde|despues)|\blo que compre\b/, () => ({ texto: 'Tus pedidos están en **Cuenta**. Ahí ves cada uno como un boleto con su recorrido. Si uno está pendiente, puedes pagarlo o cancelarlo ahí mismo. Si ya lo pagaste, puedes cancelarlo mientras no se empiece a preparar, y el pago vuelve a tu tarjeta. Si pasa una hora sin pago, se anula solo y los productos vuelven a la tienda.', enlace: ['/mi-cuenta', 'Ir a tu cuenta'] })],
  [/(olvid|perdi|recuper|restablec|cambi)\w* (.{0,20} )?(contrasena|clave|password)|no (puedo|me deja|logro) (entrar|ingresar|iniciar sesion)/, () => ({ texto: 'En **Cuenta**, toca «¿Olvidaste tu contraseña?», escribe tu correo y te llega un enlace para elegir otra. Dura una hora. Si ya iniciaste sesión, ahí mismo la puedes cambiar.', enlace: ['/mi-cuenta', 'Ir a tu cuenta'] })],
  [/\biva\b/, () => ({ texto: 'El precio que ves es el que se paga, y solo se le suma el envío. Igual, esta es una tienda de prueba: no se cobra dinero de verdad.' })],
  [{ test: preguntaPorArmado }, () => ({
    texto: 'No hay servicio de armado: aquí están solo las piezas. Armar un PC se puede hacer en la casa, con un destornillador y paciencia. Yo te ayudo a elegir piezas que vayan juntas: dime cuánto quieres gastar.',
    opciones: ['Armar un PC con 3 millones', 'Armar un PC gamer con 4 millones'],
  })],
  [/servicio tecnico|\b(arregl|repar|formate)\w*\b/, () => ({ texto: 'No hay servicio técnico: esta es una tienda de demostración. Si me cuentas qué le pasa a tu equipo, veo si se arregla cambiando una pieza.' })],
  [/dev(ol|uel)v|devoluc|reembols|arrepent|arrepient/, () => ({ texto: 'Si te arrepientes antes de que se empiece a preparar, cancelas el pedido en **Cuenta** y el pago vuelve solo a la misma tarjeta. Después de eso no hay devoluciones: es una tienda de prueba y no despacha nada de verdad.', enlace: ['/mi-cuenta', 'Ir a tu cuenta'] })],
  [/garantia|boleta|factura/, () => ({ texto: 'No hay garantías ni boletas que ofrecerte: esta es una tienda de demostración y no realiza ventas reales.' })],
  [/\bhorarios?\b|(a|hasta|desde) que hora (abr|cierr|atiend)|\b(estan|esta) abierto|\batienden\b|(donde|que direccion).*(tienda|estan|quedan|ubica)|\blocal(es)?\b|sucursal|tienda fisica|whatsapp|(telefono|numero|correo) (para|de) (contact|llam|atencion)|(los|te|les) (contacto|llamo)|hablar con (alguien|una persona)/, () => ({ texto: 'No hay local ni atención de verdad: iStore Chile es un proyecto de portafolio que vive solo en internet.' })],
  [/(pagina|tienda|sitio|web|esto) .{0,20}(real|de verdad|segur[ao]|confiable|estafa)|\bestafa/, () => ({ texto: 'Es una **tienda de demostración**, hecha como proyecto de portafolio. Puedes recorrerla, crear una cuenta y comprar con una tarjeta de prueba, pero no vende ni cobra nada de verdad.', enlace: ['/proyecto', 'Ver cómo está hecho'] })],
  [/panel de (administracion|prueba)|(probar|usar|ver|entrar al) (el |tu )?panel\b|\badmin\b|administra\w* (de )?(la |esta |tu )?(tienda|pagina|web)/, () => ({
    texto: 'La tienda tiene un panel para despachar pedidos, cambiar el stock y revisar opiniones. El de prueba lo puede usar cualquiera, sin cuenta y con datos inventados.',
    enlace: ['/panel', 'Probar el panel'],
  })],
  [/quien (hizo|creo|desarrollo|programo|diseno)|(como|con que) (esta|fue|se|la) (hech|hizo|hicieron|construi)|\bhech[ao] (con|en)\b|\busan? (react|laravel|php|javascript|stripe)\b|que tecnologias|codigo fuente|portafolio|este proyecto|esta (pagina|tienda|web)/, () => ({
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
  // «¿Y con 2 millones?» sigue con el setup, salvo que entremedio se haya pasado a hablar de otro producto.
  const otroTema = (frase) => !hablaDelSetup(frase) && ((tiposEnFrase(frase).length > 0 && tiposDeLaPieza(limpiar(frase)).length === 0) || nombrados(frase).length > 0);
  const respuesta = responderSetup(pregunta, otroTema(pregunta) ? [] : anteriores.slice(anteriores.findLastIndex(otroTema) + 1));
  const armado = respuesta?.setup ?? respuesta?.minimo;
  return respuesta && {
    texto: respuesta.text,
    opciones: respuesta.opciones,
    setup: armado && { productos: armado.productos.map(({ slug }) => slug), total: armado.total },
  };
}

async function consultarStock(producto) {
  const productos = [producto.slug];
  try {
    const { data } = await api.get(`/products/${encodeURIComponent(producto.slug)}`);
    return { productos, texto: data.stock > 0 ? `Sí, ${data.stock === 1 ? 'queda' : 'quedan'} ${unidades(data.stock)} de ${data.name}.` : `${data.name} está agotado por ahora.` };
  } catch {
    return { productos, texto: `No pude confirmar el stock de ${producto.name}. Abre el producto para verlo cuando el servidor responda.` };
  }
}

const SUPERLATIVO = /\b(el|la|los|las) mas (car|barat|economic)/;
const JUNTOS = /compatib|funciona|calza|soporta|aguanta|\bcabe|\bentra\b|encaja|alcanza|le sirve|sirven? (juntos|con|para)|van? (bien )?(juntos|con)|puedo (usar|poner|conectar|montar)/;
const COMPARA = /cambia|diferencia|compar|mejor|conviene|\bvs\b|\bcual\b/;
// Cómo sigue una búsqueda que ya partió: «hasta 200 lucas», «para jugar», «que sea liviano».
const SIGUE = /^(y|o|pero|mejor|ahora|entonces|para|hasta|con|sin|por|de|tengo|maximo|menos de|ojala|solo)\b|^que (no|sea|tenga|traiga|pese|cueste|sirva|dure)\b|^(uno|una|algo) mas|^(mas|menos) /;
// Lo que hace la persona con los botones de la tienda. Santi solo conversa.
const PIDE_ACCION = /^(agreg|anad|echa|mete|compra(me|lo)?\b|paga|reserv|baja(le)? (el|al)|cambia(le)? el precio)/;

/** Dos o tres productos nombrados: lo que cuestan juntos, si sirven juntos o en qué se diferencian. */
function sobreVarios(productos, pregunta, texto) {
  if (/cuanto|\btotal\b|\bsuma/.test(texto) && /\b(con|mas|y|junto)\b/.test(texto) && /sale|cuesta|vale|seria|\bson\b|total|suma|gast/.test(texto)) return sumar(productos);
  const [uno, otro] = productos;
  if (JUNTOS.test(texto) || (familiaDe(uno) !== familiaDe(otro) && !COMPARA.test(texto))) return compatibles(uno, otro);
  return (/\bcual|\bdura|\bpesa/.test(texto) && compararDato(productos, texto)) || comparar(productos, usosEnFrase(pregunta));
}

/** Una pregunta sobre un producto. Si lo nombró, siempre hay algo que contar. */
function sobreUno(p, pregunta, texto, seNombro) {
  const falta = modeloQueFalta(pregunta, copia);
  if (falta) return { texto: `No tengo el ${falta.nombre}. El que hay es **${p.name}**, a ${formatearPrecio(p.price)}.`, productos: [p.slug] };
  if (PIDE_ACCION.test(texto)) return { texto: `Eso lo haces tú: abre **${p.name}** y toca **Añadir a la bolsa**. Yo no puedo mover tu bolsa, pagar ni cambiar precios. Cuesta ${formatearPrecio(p.price)}.`, productos: [p.slug] };
  const dato = datoNombrado(p, texto);
  if (dato) return dato;
  // «Con 10% menos, ¿cuánto queda?» habla del precio.
  if (/\d ?(%|por ciento)/.test(texto)) return ofertaDe(p, texto);
  if (/stock|\bquedan?\b|disponible|unidades|agotad/.test(texto)) return consultarStock(p);
  if (pideOpiniones(texto)) return consultarOpiniones(p);
  const cuotas = texto.match(/(\d{1,2}) cuotas/)?.[1];
  if (cuotas) return { texto: `**${p.name}** en ${cuotas} cuotas sin interés sale **${formatearPrecio(Math.ceil(p.price / cuotas))} al mes**. Es solo la cuenta: aquí los pagos son de prueba.`, productos: [p.slug] };
  if (/oferta|descuento|rebaj|ahorr|promocion|cuanto bajo\b|bajo de precio/.test(texto)) return ofertaDe(p, texto);
  if (/\biva\b/.test(texto)) return { texto: `${precioDe(p).texto} Es lo que se paga: solo se le suma el envío.`, productos: [p.slug] };
  if (/cuanto (cuesta|vale|sale|esta)|\bprecio\b|que valor|\bcuesta \d/.test(texto)) return precioDe(p);
  if (/malo\b|desventaja|contras?\b|problema|defecto|peor/.test(texto)) return loMalo(p);
  const duda = dudaDe(p, texto);
  if (duda) return duda;
  // «La pantalla del MacBook» habla de una parte suya; «¿qué fuente necesita la 4090?», de otro producto.
  const parte = /(pantalla|teclado|camara|microfono|memoria|ram|disco|grafica|procesador)( \w+)? (de|del|tiene|trae)\b/.test(texto);
  const pedidos = parte ? [] : tiposEnFrase(pregunta).filter((tipo) => tipo !== tipoDe(p));
  const parejas = pedidos.length > 0 && parejasDe(p, pedidos);
  if (parejas) return parejas;
  if (/que mas necesito|combina|complement|accesorio|que le falta|acompan|que le va/.test(texto)) return complementos(p);
  if (/mas barat|mas economic|alternativa|parecid|similar/.test(texto)) return parecido(p);
  if (/mas car[oa]|algo mejor|superior/.test(texto)) return parecido(p, 1);
  const usos = usosEnFrase(pregunta);
  if (usos.length > 0 && (seNombro || /sirve|funciona|aguanta|para/.test(texto))) return sirvePara(p, usos);
  const escrito = confirmar(p, rasgosEnFrase(pregunta)) ?? datoQueDice(p, texto) ?? datoDe(p, texto);
  if (escrito) return escrito;
  if (!seNombro) return null;
  return /\b(tiene|trae|incluye|viene|permite|se puede|puedo)\b/.test(texto) && !/(tiene|trae) de (bueno|especial)/.test(texto) ? noLoDice(p) : contar(p);
}

const LUGARES = [/\bprimer[oa]?\b/, /\bsegund[oa]\b/, /\btercer[oa]?\b/];

/** Una pregunta sobre los productos que Santi acaba de mostrar: «¿cuál dura más?» o «el segundo». */
function sobreLaLista(lista, texto, usos) {
  if (/mejor (evaluad|valorad|calificad)/.test(texto)) return null;
  if (/\b(me )?(recomiend|conviene|compro|compraria|elij|eleg|qued|llev)\w*|\bcual es (el |la )?mejor\b/.test(texto) && /\bcual/.test(texto)) return elegir(lista, usos);
  if (/compara(los|las|r)?\b|diferencia|que cambia/.test(texto)) return comparar(lista);
  return compararDato(lista, texto);
}

// «¿Cuánto pesa el mouse?», «ese teclado» o «la tarjeta de video».
const tiposDeLaPieza = (texto) => tiposEnFrase(texto.match(/\b(?:el|la|los|ese|esa|esos) ([a-z]+(?: de [a-z]+)?)/)?.[1] ?? '');

/**
 * Preguntas sobre uno o más productos. `producto` es del que se venía hablando; `lista`, los últimos que se mostraron, y
 * `piezas`, lo que lleva el setup.
 */
function sobreProductos(pregunta, texto, { producto, lista, piezas, anteriores }) {
  if (preguntaComoFuncionan(texto)) return null;
  const productos = nombrados(pregunta);
  if (productos.length > 1) return sobreVarios(productos, pregunta, texto);

  const [primero] = productos;
  if (primero) {
    if (producto && producto.slug !== primero.slug) {
      if (COMPARA.test(texto)) return comparar([producto, primero]);
      if (/^(y )?(es )?(compatib|funciona con|sirve con|va bien con)/.test(texto)) return compatibles(producto, primero);
    }
    // «¿Y el ThinkPad?» repite la pregunta anterior, ahora con otro producto.
    const repetida = /^y (el|la|los|las|del|de la) /.test(texto) && texto.split(' ').length <= 5 ? anteriores.at(-1) : undefined;
    const sobreEl = sinSuNombre(repetida ?? pregunta, primero);
    return sobreUno(primero, sobreEl, sobreEl, true);
  }
  if (pideLoMejorEvaluado(texto)) return mejorEvaluados(tiposEnFrase(pregunta));

  // «¿Cuánto pesa el mouse?» después de un setup habla del que va en él.
  const deEseTipo = piezas.filter((p) => tiposDeLaPieza(texto).includes(tipoDe(p)));
  if (piezas.length > 1 && deEseTipo.length === 1 && !/\bmas (car|barat|economic)|\bmejor\b|\botr[oa]s?\b/.test(texto)) return sobreUno(deEseTipo[0], pregunta, texto, true);

  // Sin nombre, solo se asume lo que se venía hablando si la pregunta no pide otra cosa.
  if (!producto || modeloQueFalta(pregunta, copia)) return null;
  const pedidos = tiposEnFrase(pregunta).filter((tipo) => tipo !== tipoDe(producto));
  if (pedidos.length > 0) return /necesita|lleva|le (sirve|va|pongo|falta|conviene)/.test(texto) ? parejasDe(producto, pedidos) : null;
  if (tiposEnFrase(pregunta).length > 0) return null;

  // «¿Y el Pro?» después de hablar del MacBook Air.
  const nombre = texto.match(/^(?:y )?(?:el|la|los|las) ([a-z0-9]+)$/)?.[1];
  const hermano = nombre && copia.find((p) => p !== producto && tipoDe(p) === tipoDe(producto) && normalizar(p.name).split(/[^a-z0-9]+/).includes(nombre));
  if (hermano) return sobreUno(hermano, anteriores.at(-1), limpiar(anteriores.at(-1)), true);

  const enLista = lista[LUGARES.findIndex((lugar) => lugar.test(texto))] ?? (/\bultim[oa]\b/.test(texto) ? lista.at(-1) : undefined);
  if (enLista) return sobreUno(enLista, pregunta, texto, true);
  // «El más caro» pide buscar entre todos, y «para jugar» afina una búsqueda: no hablan de este producto.
  const busqueda = usosEnFrase(pregunta).length > 0 || montoEnFrase(pregunta) || rasgosEnFrase(pregunta).length > 0 || marcaEnFrase(pregunta).length > 0 || LIVIANO.test(texto);
  if (SUPERLATIVO.test(texto) || (SIGUE.test(texto) && busqueda && anteriores.length > 0 && nombrados(anteriores.at(-1)).length === 0)) return null;
  const deLaLista = lista.length > 1 && producto === lista[0] && sobreLaLista(lista, texto, anteriores.map(usosEnFrase).findLast((usos) => usos.length > 0) ?? []);
  return deLaLista || sobreUno(producto, pregunta, texto, false);
}

const NOMBRES = { ram: 'memorias RAM', ssd: 'discos SSD', gpu: 'tarjetas de video', cpu: 'procesadores', monitor: 'monitores', laptop: 'notebooks', fuente: 'fuentes de poder', placa: 'placas madre', disipador: 'disipadores', audifonos: 'audífonos', microfono: 'micrófonos', interfaz: 'interfaces de audio', teclado: 'teclados', mouse: 'mouse', brazo: 'brazos para monitor' };
const DEFINICION = /^(y )?(que (es|son|significa|quiere decir|hace|hacen|tan importante)|para que sirven?|como funcionan?|explica|definicion|cuant[oa]s? (ram|memoria|nucleos|hz|hertz|watts|dpi|fps|nits|vram)|sirve de algo|vale la pena|como (creo|hago|elijo|invento) una (buena )?(clave|contrasena))/;

function deTecnologia(texto, pregunta, anteriores) {
  // «¿Cuánta necesito?» sigue hablando del término anterior.
  const sigue = /^(y )?cuant[oa]s? (necesito|me conviene|hace falta|recomiendas)/.test(texto);
  const explicado = explicar(sigue ? anteriores.at(-1) ?? pregunta : pregunta);
  // «OLED» pide una explicación; «teclado mecánico», un producto.
  const corta = texto.split(' ').length <= 3 && tiposEnFrase(pregunta).length === 0;
  if (!explicado || !(DEFINICION.test(texto) || sigue || corta || /\b(vs|versus|o|entre|diferencia|cambia)\b/.test(texto))) return null;
  return { texto: explicado.texto, opciones: explicado.tipos.filter((tipo) => NOMBRES[tipo]).map((tipo) => `Muéstrame ${NOMBRES[tipo]}`) };
}

const COMPRA = /busco|quiero|necesito|recomiend|algo (para|con|de)|algun|cual(es)?\b|comprar|regal|muestra|mostra|tienen|tienes|hay\b|opciones|que .* (me )?(sirve|conviene)|mejor|barat|economic|car[oa]\b|tengo|presupuesto|menos de|hasta/;
const LIVIANO = /livian|que no pese|que pese poco|facil de (llevar|cargar)/;
// Se dice el problema y no el producto.
const NECESIDADES = [
  [/espacio|se me (lleno|acabo)|guardar (mis |los |mas )?(juegos|archivos|fotos|videos)/, ['ssd']],
  [/calient|temperatura|enfri|\d grados/, ['disipador']],
  [/dos (monitores|pantallas)|ordenar (el|mi) escritorio/, ['brazo']],
  [/que me escuchen|se escucha mal mi voz/, ['microfono']],
  [/videollamada|que me vea[ns]?\b/, ['camara']],
];
const MIO = /\b(mi|se me) /;
const CON_PARTE = /^(que (tenga|traiga)|con) .*(pantalla|teclado|camara|microfono|memoria|ram|disco|grafica)/;
// Estas piezas son para un computador de escritorio.
const DE_ESCRITORIO = ['ram', 'gpu', 'cpu', 'fuente', 'placa', 'disipador'];

/** Lo que se está buscando: lo que dice la pregunta y, si sigue una búsqueda, lo que ya se había dicho. */
function buscado(pregunta, texto, anteriores) {
  const necesidad = COMPRA.test(texto) || MIO.test(texto) ? NECESIDADES.find(([patron]) => patron.test(texto))?.[1] ?? [] : [];
  // En «mi procesador llega a 95 grados» el procesador ya lo tiene, y en «que tenga pantalla OLED» se sigue pidiendo un notebook.
  const deAntes = anteriores.some((frase) => tiposEnFrase(frase).length > 0);
  const propios = MIO.test(texto) && necesidad.length > 0 ? necesidad : deAntes && CON_PARTE.test(texto) ? [] : tiposEnFrase(pregunta);
  const sigue = propios.length === 0 && (SUPERLATIVO.test(texto) || SIGUE.test(texto));
  // La búsqueda parte en la última pregunta que nombró un tipo de producto.
  const hilo = sigue ? anteriores.slice(anteriores.findLastIndex((frase) => tiposEnFrase(frase).length > 0)) : [];
  const antes = (extraer) => hilo.map(extraer).findLast((lista) => lista.length > 0) ?? [];
  const o = (lista, extraer) => (lista.length > 0 ? lista : antes(extraer));

  const falta = modeloQueFalta(pregunta, copia);
  const sentido = /barat|economic|menor precio/.test(texto) ? 1 : /mas car[oa]|tope de linea|premium/.test(texto) ? -1 : 0;
  const montos = (frase) => {
    const piso = precioMinimo(frase);
    const maximo = precioMaximo(frase);
    const tope = maximo < Infinity ? maximo : piso > 0 ? Infinity : montoEnFrase(frase) ?? Infinity;
    return piso > 0 || tope < Infinity ? [{ piso, tope }] : [];
  };
  const [{ piso, tope }] = o(montos(pregunta), sentido < 0 ? () => [] : montos).concat({ piso: 0, tope: Infinity });
  const tipos = o(propios, tiposEnFrase);
  return {
    tipos: tipos.length > 0 ? tipos : falta ? [falta.tipo] : necesidad,
    usos: o(usosEnFrase(pregunta), usosEnFrase),
    rasgos: o([...rasgosEnFrase(pregunta), ...marcaEnFrase(pregunta)], (frase) => [...rasgosEnFrase(frase), ...marcaEnFrase(frase)]),
    liviano: LIVIANO.test(texto) || hilo.some((frase) => LIVIANO.test(limpiar(frase))),
    palabra: texto.match(/\b(4k|1440p|oled)\b/)?.[1],
    piso,
    tope,
    sentido,
    falta,
  };
}

function deCompra(pregunta, texto, anteriores) {
  if (/oferta|descuento|rebaja|promocion|cupon/.test(texto)) return ofertas(tiposEnFrase(pregunta));
  const pedido = buscado(pregunta, texto, anteriores);
  const { tipos, usos, rasgos, tope, piso, sentido, liviano, falta } = pedido;
  if (tipos.length === 0 && !(COMPRA.test(texto) && (usos.length > 0 || tope < Infinity || piso > 0 || sentido || liviano))) return null;
  if (tipos.every((tipo) => DE_ESCRITORIO.includes(tipo)) && tipos.length > 0 && /para (mi |un |el )?(notebook|laptop|portatil)/.test(texto)) {
    return { texto: 'Las piezas que tengo son para computadores de escritorio y no entran en un notebook. Si quieres mejorar el tuyo, revisa en su manual qué memoria y qué disco acepta.' };
  }

  const aviso = falta ? `No tengo ${falta.tipo === 'gpu' ? 'la' : 'el'} ${falta.nombre}. ` : '';
  const productos = recomendar(pedido);
  if (productos.length > 0) {
    const respuesta = presentar(productos, pedido);
    return { ...respuesta, texto: aviso + respuesta.texto };
  }

  // Nada calza: se dice cuál es la condición que lo impide.
  const [masBarato] = recomendar({ tipos, usos, rasgos, sentido: 1 });
  if (masBarato && tope < masBarato.price) return { texto: `${aviso}Con ${formatearPrecio(tope)} no alcanza. Lo más económico que tengo para eso es **${masBarato.name}**, a ${formatearPrecio(masBarato.price)}.`, productos: [masBarato.slug] };
  const [cercano] = [recomendar({ tipos, usos, tope }), recomendar({ tipos, tope }), recomendar({ tipos, sentido: 1 })].find((lista) => lista.length > 0) ?? [];
  const condicion = rasgos.length > 0 ? rasgos.map(({ nombre }) => nombre).join(' ') : 'pensado para eso';
  return cercano ? { texto: `${aviso}No tengo uno ${condicion}. Lo más cercano es **${cercano.name}**, a ${formatearPrecio(cercano.price)}.`, productos: [cercano.slug] } : null;
}

const LO_QUE_HAY = 'Lo que hay son notebooks, piezas de PC, monitores, teclados, mouse, audífonos, micrófonos y equipos para crear contenido.';
const PARA_PARTIR = ['¿Qué hay en oferta?', 'Un notebook para estudiar', 'Audífonos para viajar'];
const NO_SE_VENDE = /\b(sillas?|escritorios?|celular(es)?|telefonos?|iphones?|ipads?|tablets?|impresoras?|consolas?|play ?station( \d)?|play \d|ps ?[2-6]|xbox|nintendo( switch)?|steam ?deck|imac|mac (mini|studio)|parlantes?|routers?|cargador(es)?|fundas?|mochilas?|cables?|adaptador(es)?|gabinetes?|televisor(es)?|tele|smart ?tv|relojes?|smartwatch|drones?|proyector(es)?|pendrives?|licencias?|office|antivirus|joysticks?|volantes?)\b/;

/** Lo que mucha gente pide y la tienda no tiene. En «audífonos para el celular» sí hay algo que ofrecer. */
function noSeVende(texto) {
  const [cosa] = texto.match(NO_SE_VENDE) ?? [];
  if (!cosa || /^(y )?(que (es|son|significa)|como|por que|para que|cuando|quien)\b/.test(texto) || tiposEnFrase(texto.slice(0, texto.indexOf(cosa))).length > 0) return null;
  return { texto: `No encontré «${cosa}» en la tienda. ${LO_QUE_HAY}`, opciones: PARA_PARTIR };
}

function porMarca(pregunta) {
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
  return cosa ? { texto: `No encontré «${cosa}» en la tienda. ${LO_QUE_HAY}`, opciones: PARA_PARTIR } : null;
}

/** De qué se venía hablando: los últimos productos que mostró Santi y, entre ellos o en la página abierta, el principal. */
export function enTema(mensajes, viendo) {
  const { productos = [], tabla = [] } = mensajes.findLast((m) => m.setup || m.productos?.length > 0 || m.tabla?.length > 0) ?? {};
  const lista = [...new Set([...tabla, ...productos])];
  const armado = mensajes.findLast((m) => m.setup)?.setup.productos ?? [];
  // Preguntar por una pieza del setup no es cambiar de tema: después se puede preguntar por otra.
  return { lista, slug: lista.length === 1 ? lista[0] : viendo ?? lista[0], piezas: lista.every((slug) => armado.includes(slug)) ? armado : lista };
}

/** Con la sesión iniciada dice en qué van sus pedidos. Sin ella el servidor no los entrega, y sigue la explicación de siempre. */
async function deSusPedidos(texto) {
  if (!preguntaPorSuPedido(texto)) return null;
  const { data: pedidos } = await api.get('/orders?per_page=3').catch(() => ({}));
  return pedidos ? contarPedidos(pedidos) : null;
}

/**
 * Responde sin la IA. `anteriores` son las preguntas previas, de la más antigua a la más nueva; `slug`, `lista` y `piezas`, lo
 * que entrega enTema().
 */
export async function responderLocal(pregunta, { anteriores = [], slug, lista = [], piezas = [], senal } = {}) {
  const texto = limpiar(pregunta);
  const buscarProducto = (cual) => copia.find((p) => p.slug === cual);
  const contexto = { producto: buscarProducto(slug), lista: lista.map(buscarProducto).filter(Boolean), piezas: piezas.map(buscarProducto).filter(Boolean), anteriores };
  const respuesta = responderAlInstante(pregunta)
    ?? responderConSetup(pregunta, anteriores)
    ?? await deSusPedidos(texto)
    ?? await sobreProductos(pregunta, texto, contexto)
    ?? TEMAS.find(([patron]) => patron.test(texto))?.[1](texto)
    ?? noSeVende(texto)
    ?? deTecnologia(texto, pregunta, anteriores)
    ?? deCompra(pregunta, texto, anteriores)
    ?? porMarca(pregunta)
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
