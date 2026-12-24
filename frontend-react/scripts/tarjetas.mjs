// Fotografía la imagen que se ve al compartir cada producto, a Santi, «Cómo está hecho» y el panel. Usa las páginas de verdad.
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
  [aria-label='Administración'], [aria-label='Administración'] + p, .salidas time, .salidas thead, .salidas td:first-child, .salidas tr:is(:nth-child(2), :nth-child(3)), .salidas table + p { display: none !important; }
  [aria-label='Pedidos en espera'] { height: calc(100svh - var(--barra)); padding: 2.5rem 3.5rem 0 !important; }
  [aria-label='Pedidos en espera']::before { content: 'Administra la tienda sin cuenta'; display: block; margin-bottom: 1.75rem; color: var(--color-micro); font: 900 5.4rem/0.9 var(--font-letrero); text-transform: uppercase; }
  .salidas { padding: 1.5rem 2.25rem 1rem !important; }
  .salidas table { margin-top: 0.75rem !important; font-size: 1.85rem !important; }
`

const tarjetas = [...catalogo.map(({ slug }) => [slug, `/producto/${slug}`]), ['santi', '/santi'], ['proyecto', '/proyecto'], ['panel', '/panel']]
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
