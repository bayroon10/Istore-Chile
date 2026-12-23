// Fotografía la imagen que se ve al compartir cada producto, a Santi y «Cómo está hecho». Usa las páginas de verdad.
// Uso: npm run tarjetas. Hace falta repetirlo si cambia un producto, su foto o el diseño de esas páginas.
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { build, preview } from 'vite'

const catalogo = JSON.parse(await readFile(new URL('../src/data/catalogo.json', import.meta.url), 'utf8'))
const CARPETA = new URL('../public/compartir/', import.meta.url)
const soloEstas = process.argv.slice(2)

// Lo que sobra en una imagen (el menú, los botones, el precio, que cambia) y letras más grandes, porque se ve en miniatura.
const ESTILO = `
  header nav > :not(:first-child), div:has(> .santi-boton), .afiche article > :nth-child(n + 5), .afiche article > :first-child > div, .afiche article > :first-child svg { display: none !important; }
  header nav::after { content: 'Tienda de demostración'; margin-left: auto; font-size: 1.25rem; font-weight: 700; }
  .afiche article { padding: 2.25rem 2.5rem 2.5rem !important; }
  .afiche h1 { font-size: 4.25rem !important; line-height: 0.92; }
  .afiche h1 + p { font-size: 1.7rem !important; line-height: 1.2; }
  .afiche li > :first-child { font-size: 2.6rem !important; line-height: 1; }
  .afiche li > :last-child { font-size: 1.15rem !important; }
  div:has(> [aria-label='Chat con Santi']) > :not(section), [aria-label='Chat con Santi'] > :not(header) { display: none !important; }
  [aria-label='Chat con Santi'] > header { height: 100% !important; }
  .pared > :first-child { width: 52% !important; }
  .pared > :nth-child(2) { padding: 0 3rem 4.5rem 50% !important; }
  .pared h1 { font-size: 13.5rem !important; }
  .pared p { font-size: 2rem !important; line-height: 1.2; }
  .radiografia { height: calc(100svh - var(--barra)) !important; }
`

const tarjetas = [...catalogo.map(({ slug }) => [slug, `/producto/${slug}`]), ['santi', '/santi'], ['proyecto', '/proyecto']]
  .filter(([nombre]) => soloEstas.length === 0 || soloEstas.includes(nombre))

await build({ logLevel: 'warn' })
const servidor = await preview({ preview: { port: 4199, strictPort: true } })
const navegador = await chromium.launch({ channel: process.env.PW_CHANNEL })
const contexto = await navegador.newContext({ viewport: { width: 1200, height: 630 }, locale: 'es-CL', reducedMotion: 'reduce' })
// El servidor nunca responde: así la ficha se queda con la copia del catálogo y sin avisos.
await contexto.route('**/api/**', () => {})
await mkdir(CARPETA, { recursive: true })

const pagina = await contexto.newPage()
for (const [nombre, ruta] of tarjetas) {
  await pagina.goto(`http://localhost:4199${ruta}`)
  await pagina.addStyleTag({ content: ESTILO })
  await pagina.locator('main h1, main h2').first().waitFor()
  await pagina.waitForFunction(() => document.fonts.status === 'loaded'
    && [...document.querySelectorAll('main img')].filter((foto) => foto.checkVisibility() && foto.getBoundingClientRect().top < innerHeight).every((foto) => foto.complete))
  // En «Cómo está hecho» la línea se corre sola hasta la mitad.
  if (nombre === 'proyecto') await pagina.waitForTimeout(2000)
  await pagina.screenshot({ path: new URL(`${nombre}.jpg`, CARPETA).pathname.slice(process.platform === 'win32' ? 1 : 0), type: 'jpeg', quality: 68 })
}

await navegador.close()
await servidor.close()
console.log(`${tarjetas.length} tarjetas en public/compartir.`)
