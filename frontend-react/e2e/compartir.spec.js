import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { simularApi } from './api-simulada.js'

const SITIO = 'https://istore-chile.vercel.app'
const catalogo = JSON.parse(await readFile('src/data/catalogo.json', 'utf8'))

/** Lee lo mismo que LinkedIn o WhatsApp: el HTML de cada ruta, sin ejecutar la tienda. La barra final es por vite preview, que sin ella no busca el index.html. */
const vistasPrevias = (page, rutas) => page.evaluate((lista) => Promise.all(lista.map(async (ruta) => {
  const pagina = new DOMParser().parseFromString(await (await fetch(ruta)).text(), 'text/html')
  const dato = (nombre) => pagina.querySelector(`meta[property="${nombre}"]`).content
  const imagen = new Image()
  imagen.src = new URL(dato('og:image')).pathname
  await imagen.decode()
  return {
    pestana: pagina.title,
    titulo: dato('og:title'),
    resumen: dato('og:description'),
    buscador: pagina.querySelector('meta[name="description"]').content,
    direcciones: [dato('og:url'), pagina.querySelector('link[rel="canonical"]')?.href],
    imagen: dato('og:image'),
    medidas: [imagen.naturalWidth, imagen.naturalHeight],
  }
})), rutas)

test.beforeEach(({ page }) => simularApi(page))

test('al compartir un producto se ven su nombre, su resumen y su propia imagen', async ({ page }) => {
  await page.goto('/privacidad')
  const vistas = await vistasPrevias(page, catalogo.map(({ slug }) => `/producto/${slug}/`))

  catalogo.forEach(({ name, slug }, i) => {
    expect(vistas[i]).toEqual({
      pestana: `${name} | iStore Chile`,
      titulo: name,
      resumen: expect.stringMatching(/^.{60,170}[.?!]$/),
      buscador: vistas[i].resumen,
      direcciones: [`${SITIO}/producto/${slug}`, `${SITIO}/producto/${slug}`],
      imagen: `${SITIO}/compartir/${slug}.jpg`,
      medidas: [1200, 630],
    })
  })
  expect(new Set(vistas.map(({ resumen }) => resumen)).size).toBe(catalogo.length)
})

test('Santi, «Cómo está hecho» y el panel de prueba también tienen su propia vista previa', async ({ page }) => {
  await page.goto('/privacidad')
  const [santi, proyecto, panel, portada] = await vistasPrevias(page, ['/santi/', '/proyecto/', '/panel/', '/'])

  expect(santi).toMatchObject({ titulo: 'Conversar con Santi', imagen: `${SITIO}/compartir/santi.jpg`, medidas: [1200, 630] })
  expect(proyecto).toMatchObject({ titulo: 'Cómo está hecho', imagen: `${SITIO}/compartir/proyecto.jpg`, medidas: [1200, 630] })
  expect(panel).toMatchObject({ titulo: 'Prueba el panel', imagen: `${SITIO}/compartir/panel.jpg`, medidas: [1200, 630] })
  expect(portada).toMatchObject({ imagen: `${SITIO}/compartir.jpg`, medidas: [1200, 630] })
})

test('los buscadores reciben todos los productos y no entran a la administración', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text()
  for (const { slug } of catalogo) expect(sitemap).toContain(`<loc>${SITIO}/producto/${slug}</loc>`)
  expect(sitemap).not.toContain('/admin')

  const robots = await (await request.get('/robots.txt')).text()
  expect(robots).toContain('Disallow: /admin')
  expect(robots).toContain(`Sitemap: ${SITIO}/sitemap.xml`)
})

test('«Compartir» abre el menú del dispositivo con el enlace del producto', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => true
    navigator.share = async (enlace) => {
      window.compartido = enlace
      throw new DOMException('Cerrado sin elegir', 'AbortError')
    }
  })
  await page.goto('/producto/producto-3?desde=prueba')
  await page.getByRole('button', { name: 'Compartir' }).click()

  expect(await page.evaluate(() => window.compartido)).toEqual({ title: 'Producto 3', url: 'http://127.0.0.1:4173/producto/producto-3' })
  await expect(page.getByRole('button', { name: 'Compartir' })).toBeVisible()
})

test('si el dispositivo no puede compartir, «Compartir» copia el enlace', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = undefined
    navigator.clipboard.writeText = async (texto) => { window.copiado = texto }
  })
  await page.goto('/producto/producto-3')
  await page.getByRole('button', { name: 'Compartir' }).click()

  await expect(page.getByRole('button', { name: 'Enlace copiado' })).toBeVisible()
  expect(await page.evaluate(() => window.copiado)).toBe('http://127.0.0.1:4173/producto/producto-3')
})
