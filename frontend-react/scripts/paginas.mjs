import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const leer = async (archivo) => JSON.parse(await readFile(new URL(`../src/data/${archivo}.json`, import.meta.url), 'utf8'))
const escapar = (texto) => texto.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

// La frase del afiche y la primera oración de «La firme»: lo que alcanza a mostrar un buscador.
const resumir = ({ frase, texto }) => `${frase} ${texto.split(/(?<=[.?!])\s/)[0]}`

const FIJAS = [
  {
    ruta: 'santi',
    titulo: 'Conversar con Santi',
    descripcion: 'Santi es el quiltro que sabe de tecnología. Pídele que te recomiende algo, compare productos, arme un setup o converse de lo que quieras.',
    alt: 'Santi, un perro café de collar amarillo, frente a un muro turquesa',
  },
  {
    ruta: 'proyecto',
    titulo: 'Cómo está hecho',
    descripcion: 'Levanta el capó: cómo se conectan React, Laravel, PostgreSQL, Stripe y Gemini en esta tienda de demostración, y qué problemas hubo que resolver.',
    alt: 'Una micro amarilla partida en dos: la foto a un lado y, al otro, la misma foto escrita con código',
  },
  {
    ruta: 'panel',
    titulo: 'Prueba el panel',
    descripcion: 'Administra la tienda sin crear una cuenta: despacha pedidos inventados, cambia el stock y revisa opiniones. Al recargar, todo vuelve a su lugar.',
    alt: 'Un tablero de luces con los pedidos que esperan salir de la tienda',
  },
]

/** El mismo HTML de la tienda, con el encabezado que leen los buscadores y quienes muestran una vista previa del enlace. */
function encabezar(html, { direccion, titulo, descripcion, imagen, alt }) {
  const cambios = {
    '<title>': `${titulo} | iStore Chile`,
    '<meta name="description" content="': descripcion,
    '<meta property="og:title" content="': titulo,
    '<meta property="og:description" content="': descripcion,
    '<meta property="og:url" content="': direccion,
    '<meta property="og:image" content="': imagen,
    '<meta property="og:image:alt" content="': alt,
  }
  const pagina = Object.entries(cambios).reduce((texto, [inicio, valor]) => {
    const [antes, despues] = texto.split(inicio)
    if (!despues) throw new Error(`index.html ya no tiene ${inicio}`)
    return antes + inicio + escapar(valor) + despues.slice(despues.search(/["<]/))
  }, html)
  return pagina.replace('</head>', `  <link rel="canonical" href="${direccion}" />\n  </head>`)
}

/**
 * Los enlaces compartidos muestran lo que dice el HTML, sin ejecutar la tienda. Por eso, al construir, cada producto
 * de la copia del catálogo recibe su propia página: la misma tienda con otro encabezado. También escribe el sitemap.
 */
export default function paginasPropias() {
  return {
    name: 'paginas-propias',
    apply: 'build',
    async writeBundle({ dir }, { 'index.html': { source: html } }) {
      const [catalogo, fichas] = await Promise.all([leer('catalogo'), leer('fichas')])
      const sitio = html.match(/<meta property="og:url" content="([^"]+)\/"/)[1]
      const productos = catalogo.map(({ name, slug, description }) => ({
        ruta: `producto/${slug}`,
        archivo: slug,
        titulo: name,
        descripcion: fichas[slug] ? resumir(fichas[slug]) : description,
        alt: `${name} frente a un muro con su nombre pintado`,
      }))

      for (const { ruta, archivo = ruta, ...pagina } of [...FIJAS, ...productos]) {
        // Un producto nuevo comparte la imagen general hasta que se genere la suya.
        const imagen = existsSync(join(dir, `compartir/${archivo}.jpg`)) ? `/compartir/${archivo}.jpg` : '/compartir.jpg'
        await mkdir(join(dir, ruta), { recursive: true })
        await writeFile(join(dir, ruta, 'index.html'), encabezar(html, { ...pagina, direccion: `${sitio}/${ruta}`, imagen: sitio + imagen }))
      }

      const rutas = ['', ...FIJAS.map(({ ruta }) => ruta), 'privacidad', 'creditos', ...productos.map(({ ruta }) => ruta)]
      await writeFile(join(dir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rutas.map((ruta) => `  <url><loc>${sitio}/${ruta}</loc></url>`).join('\n')}
</urlset>
`)
    },
  }
}
