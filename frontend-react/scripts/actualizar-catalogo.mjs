// Actualiza src/data/catalogo.json, la copia que se muestra mientras el servidor despierta.
// Uso: npm run catalogo
import { readFile, writeFile } from 'node:fs/promises'

const API = process.argv[2] ?? 'https://istore-chile.vercel.app/api'
const FOTO_DE_RELLENO = /picsum\.photos|placehold\.co|via\.placeholder\.com/

const respuesta = await fetch(`${API}/products?per_page=100`, { headers: { Accept: 'application/json' } })
if (!respuesta.ok) throw new Error(`La API respondió ${respuesta.status}. Inténtalo de nuevo en un minuto.`)

const { data } = await respuesta.json()
const fichas = JSON.parse(await readFile(new URL('../src/data/fichas.json', import.meta.url), 'utf8'))
const copia = data.map(({ id, name, slug, description, price, compare_price, stock, category, primary_image_url: foto }) => ({
  id, name, slug, description, price, compare_price, stock,
  category: category && { id: category.id, name: category.name, slug: category.slug },
  primary_image_url: foto && !FOTO_DE_RELLENO.test(foto) ? foto : null,
  // Para el buscador: cómo lo pide la gente y para qué sirve.
  palabras: fichas[slug]?.palabras ?? '',
  usos: fichas[slug]?.usos ?? [],
}))

await writeFile(new URL('../src/data/catalogo.json', import.meta.url), `[\n${copia.map((p) => `  ${JSON.stringify(p)}`).join(',\n')}\n]\n`)
console.log(`Copia guardada con ${copia.length} productos. Si hay alguno nuevo, crea su imagen para compartir con: npm run tarjetas -- su-slug`)
