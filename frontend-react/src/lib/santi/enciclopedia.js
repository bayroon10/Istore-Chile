import { normalizar } from '../catalogo.js';
import { limpiar } from './entender.js';

// Respaldo para las preguntas de cultura general cuando no hay IA: el resumen de Wikipedia,
// siempre citado. Se envían solo las palabras de la búsqueda.

const URL_BASE = 'https://es.wikipedia.org/w/api.php?origin=*&format=json&action=query&generator=search&gsrlimit=1&prop=extracts|info&exintro=1&explaintext=1&exsentences=4&inprop=url&gsrsearch=';

const RELLENO = /^(y )?((oye|santi|porfa|por favor|dime|sabes|cuentame|hablame|explicame|explica|describe|define|definicion de|que sabes|que me cuentas|quiero saber|me puedes (decir|explicar|contar)|busca|investiga|historia de|resumen de|biografia de)( que| quien| como| cual| cuando| donde)?|(quien|que|cual|cuales|cuando|donde|como|por que|para que)( (es|son|fue|fueron|era|eran|significa|se llama|se hizo|esta|queda|nacio|murio|invento|descubrio|gano|sirve|funciona|ocurrio|paso)(n)?)?)( (sobre|acerca de|de|del|el|la|los|las|un|una))*\s+/;

/** «¿Quién fue Gabriela Mistral?» → «gabriela mistral». */
export function terminoDeBusqueda(pregunta) {
  let texto = normalizar(pregunta).replace(/[¿?¡!.,;:«»"]/g, ' ').replace(/\s+/g, ' ').trim();
  // Quien inventó, ganó o descubrió algo es parte de lo que se busca.
  const accion = texto.match(/\b(invento|descubrio|gano|escribio|pinto|fundo|capital de)\b/)?.[0];
  for (let previo = ''; previo !== texto;) {
    previo = texto;
    texto = texto.replace(RELLENO, '').trim();
  }
  return accion && !texto.includes(accion) ? `${accion} ${texto}` : texto;
}

// Un artículo no enseña a hacer algo, no explica un porqué ni escribe por ti.
const NO_ES_DE_ENCICLOPEDIA = /^(y )?(como|por que|porque|escrib|redact|traduc|haz|hazme|dame|crea|inventa|ayuda|puedes|podrias|deberia|recomiend|me |mi |yo |estoy|quiero|necesito)|receta|consejo|opinas|opinion|poema|cuento|correo|\bmi\b/;

/** El artículo debe hablar de lo que se preguntó: cada palabra importante aparece, aunque cambie su final. */
function calza(termino, pagina) {
  const contenido = normalizar(`${pagina.title} ${pagina.extract}`);
  return termino.split(' ').filter((palabra) => palabra.length > 3).every((palabra) => contenido.includes(palabra.slice(0, 5)));
}

/** Las primeras frases, sin caracteres invisibles ni notas entre paréntesis de otros idiomas. */
function resumir(texto) {
  const limpio = texto.replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/ ?\((en|del) [a-záéíóú ]+: [^)]*\)/gi, '').replace(/\s+/g, ' ').trim();
  if (limpio.length <= 480) return limpio;
  const corte = limpio.slice(0, 480).search(/[.;](?=[^.;]*$)/);
  return corte > 160 ? `${limpio.slice(0, corte)}.` : `${limpio.slice(0, limpio.lastIndexOf(' ', 480))}…`;
}

export async function buscarEnWikipedia(pregunta, senal) {
  const termino = terminoDeBusqueda(pregunta);
  if (termino.length < 2 || termino.split(' ').length > 8 || NO_ES_DE_ENCICLOPEDIA.test(limpiar(pregunta))) return null;
  try {
    const limite = AbortSignal.timeout(6000);
    const respuesta = await fetch(URL_BASE + encodeURIComponent(termino), { signal: senal ? AbortSignal.any([senal, limite]) : limite, credentials: 'omit', referrerPolicy: 'no-referrer' });
    const [pagina] = Object.values((await respuesta.json()).query?.pages ?? {});
    const resumen = resumir(pagina?.extract ?? '');
    // Las páginas de desambiguación solo listan otros artículos.
    if (!resumen || /puede (referirse|hacer referencia)/.test(resumen) || !calza(termino, pagina)) return null;
    return { texto: resumen, fuente: { nombre: `Wikipedia: ${pagina.title}`, url: pagina.fullurl } };
  } catch {
    return null;
  }
}
