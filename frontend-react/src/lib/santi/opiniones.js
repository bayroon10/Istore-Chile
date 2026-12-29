import api from '../api.js';
import { formatearNota } from '../formato.js';
import { cuantasOpiniones } from '../opiniones.js';
import { tipoDe } from './productos.js';

// Lo que piensan quienes compraron. Santi da el promedio y manda a leer el resto: no cita ni resume lo que escribieron.

const OPINION = '(opinion(es)?|resenas?|reviews?|comentarios?|calificacion(es)?|valoracion(es)?)';
const DEJAR = new RegExp(`\\b(dej|escrib|pong|pon|public|hac|hag|envi|mand|sub|cambi|borr|elimin|edit)\\w* (.{0,14} )?(${OPINION}|(mi|una) nota)\\b|\\b(puedo|quiero|quisiera|como|donde) (opin|coment|calific|evalu)\\w*`);
const SON_REALES = new RegExp(`\\b${OPINION} .*\\b(real|verdad|fals|inventad|truch|confia)|\\b(real|verdad|fals|inventad|truch)\\w* .*\\b${OPINION}\\b`);
const ALGUNA = new RegExp(`(?<!\\btu )\\b${OPINION}\\b`);
const MEJORES = new RegExp(`\\b(mejor(es)?|mas) (evaluad|valorad|calificad|puntuad)|\\bmejor(es)? (${OPINION}|notas?)\\b`);
const DE_LA_GENTE = new RegExp(`${ALGUNA.source}|\\bopinan\\b|\\bque nota\\b|evaluad[oa]|\\bque (dicen|piensan) (de|del|sobre|otros|quienes|la gente|los (que|clientes|usuarios|compradores))\\b`);

export const pideOpiniones = (texto) => DE_LA_GENTE.test(texto);
export const pideLoMejorEvaluado = (texto) => MEJORES.test(texto);
/** Cómo se opina o si son de verdad: no es sobre lo que dicen de un producto. */
export const preguntaComoFuncionan = (texto) => DEJAR.test(texto) || SON_REALES.test(texto);

export const TEMAS_DE_OPINIONES = [
  [DEJAR, () => ({ texto: 'Opina quien compró el producto aquí. En **Cuenta**, junto a cada producto de un pedido pagado, toca «Opinar», elige tu nota y escribe si quieres. La tienda la lee antes de publicarla, y después la puedes cambiar o borrar.' })],
  [SON_REALES, () => ({ texto: 'Solo opina quien compró el producto en esta tienda, y las notas bajas se publican igual. Eso sí: es una tienda de demostración, así que esas compras son de prueba.' })],
  [ALGUNA, () => ({ texto: 'Están en la página de cada producto, en «Dice la calle». Si nadie ha opinado, ahí también te lo dice.', opciones: ['¿Cuál es el mejor evaluado?', '¿Cómo dejo una opinión?'] })],
];

export async function consultarOpiniones(producto) {
  const productos = [producto.slug];
  try {
    const { data: { rating_avg: promedio, reviews_count: total } } = await api.get(`/products/${encodeURIComponent(producto.slug)}`);
    if (!total) return { productos, texto: `Todavía nadie ha opinado de **${producto.name}**. Aquí opina solo quien lo compró, y prefiero decirte eso antes que inventar.`, opciones: [`¿Qué tiene de malo ${producto.name}?`, '¿Cómo dejo una opinión?'] };
    const nota = `**${formatearNota(promedio)} de 5**`;
    const resumen = total === 1 ? `Una persona ha opinado de **${producto.name}** y le puso ${nota}.` : `Quienes compraron **${producto.name}** le ponen ${nota}, en ${total} opiniones.`;
    return { productos, texto: `${resumen} Puedes leer más en la página del producto, en «Dice la calle».` };
  } catch {
    return { productos, texto: `No pude consultar las opiniones de ${producto.name}. Abre el producto para verlas cuando el servidor responda.` };
  }
}

/** Los tres con mejor promedio, de los tipos pedidos o de toda la tienda. */
export async function mejorEvaluados(tipos) {
  try {
    const { data } = await api.get('/products?per_page=100');
    const mejores = data
      .filter((p) => p.reviews_count > 0 && (tipos.length === 0 || tipos.includes(tipoDe(p))))
      .sort((a, b) => b.rating_avg - a.rating_avg || b.reviews_count - a.reviews_count)
      .slice(0, 3);
    if (mejores.length === 0) return { texto: `Todavía nadie ha opinado ${tipos.length ? 'de eso' : 'en la tienda'}, así que no hay un mejor evaluado. Dime para qué lo quieres y te recomiendo uno según sus datos.` };
    return {
      texto: `Esto es lo mejor evaluado por quienes ya compraron:\n\n${mejores.map((p) => `- **${p.name}**: ${formatearNota(p.rating_avg)} de 5, ${cuantasOpiniones(p.reviews_count)}`).join('\n')}`,
      productos: mejores.map(({ slug }) => slug),
    };
  } catch {
    return { texto: 'No pude revisar las opiniones porque el servidor no respondió. Prueba otra vez en un momento.' };
  }
}
