import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { simularApi } from './api-simulada.js'

const [producto] = JSON.parse(await readFile('src/data/catalogo.json', 'utf8'))
const PANTALLAS = [['celular', 390, 844], ['tablet', 820, 1000], ['computador', 1366, 768]]

/** Abre la página sin React, que es lo que se ve mientras baja, y después completa. Devuelve dónde estaba cada cosa en las dos. */
async function antesYDespues(page, ruta, piezas) {
  const lugares = async () => {
    await expect(page.locator('main img:visible').first()).toHaveJSProperty('complete', true)
    await page.evaluate(() => document.fonts.ready)
    // Si los estilos llegan tarde, los botones entran con su transición: se mide cuando ya terminó.
    await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished)))
    return Promise.all(piezas.map((pieza) => page.locator(`${pieza}:visible`).first().boundingBox()))
  }
  await page.route('**/assets/index-*.js', (peticion) => peticion.abort())
  await page.goto(ruta)
  const antes = await lugares()
  await page.unroute('**/assets/index-*.js')
  await page.goto(ruta)
  await expect(page.locator('#root > [inert] header')).toHaveCount(0)
  return [antes, await lugares()]
}

test.beforeEach(({ page }) => simularApi(page, { productos: { [producto.slug]: { ...producto, is_active: true } } }))

for (const [pantalla, width, height] of PANTALLAS) {
  test(`la portada y el producto se ven antes de que llegue React, y después nada se mueve (${pantalla})`, async ({ page }) => {
    await page.setViewportSize({ width, height })

    const [antes, despues] = await antesYDespues(page, '/', ['h1', 'main img', 'main nav a', 'main button', '.subida a', 'header a'])
    expect(antes).toEqual(despues)
    expect(antes[0].width).toBeGreaterThan(width / 4)

    const [ficha, fichaCompleta] = await antesYDespues(page, `/producto/${producto.slug}/`, ['h1', 'main img', 'main article a', 'main article ul', 'main article button'])
    expect(ficha).toEqual(fichaCompleta)
  })
}

test('el HTML del producto ya trae su nombre, su foto y su precio', async ({ request }) => {
  const html = await (await request.get(`/producto/${producto.slug}/`)).text()
  const cuerpo = html.slice(html.indexOf('<body>'))
  expect(cuerpo).toContain(producto.name)
  expect(cuerpo).toContain(`$${producto.price.toLocaleString('es-CL')}`)
  expect(cuerpo).toContain('Confirmando el stock')
  expect(cuerpo).toMatch(/<img [^>]*src="\/fotos\//)
})

/** Abre una página, la toca cuando React todavía no llega y después lo deja llegar. */
async function tocarAntesDeReact(page, ruta, lugarDe) {
  let soltar
  const espera = new Promise((listo) => { soltar = listo })
  await page.route('**/assets/index-*.js', async (peticion) => { await espera; return peticion.continue() })
  await page.goto(ruta, { waitUntil: 'commit' })
  // El script que anota el toque corre cuando ya llegaron los estilos: desde ahí todo está en su lugar.
  await page.waitForFunction(() => document.getElementById('root')?.onclick)
  await page.mouse.click(...await lugarDe())
  soltar()
}

const centroDe = (page, boton) => async () => {
  const { x, y, width, height } = await page.locator(`#root > [inert] ${boton}:visible`).first().boundingBox()
  return [x + width / 2, y + height / 2]
}

test('un toque que llega antes que React se cumple cuando la tienda parte', async ({ page }) => {
  await tocarAntesDeReact(page, '/', centroDe(page, 'a[href="#catalogo"]'))
  await expect(page.locator('#catalogo')).toBeInViewport()

  // El servidor demora en guardar. La tienda, que recién parte y pregunta por la bolsa, no la puede dejar vacía de nuevo.
  await page.route('**/api/cart/items', async (peticion) => {
    await new Promise((listo) => { setTimeout(listo, 300) })
    return peticion.fallback()
  })
  await tocarAntesDeReact(page, `/producto/${producto.slug}/`, centroDe(page, 'button:text("Añadir a la bolsa")'))
  await expect(page.locator('header button', { hasText: 'Abrir Bolsa (1)' })).toHaveCount(1)
})

test('un toque donde todavía no hay nada no abre el chat que aparece ahí después', async ({ page }) => {
  await page.goto('/')
  const santi = page.getByRole('button', { name: 'Abrir asistente de compras Santi' })
  const { x, y, width, height } = await santi.boundingBox()

  await tocarAntesDeReact(page, '/', () => [x + width / 2, y + height / 2])
  await expect(santi).toBeVisible()
})

test('una página que no es la portada no muestra la portada mientras carga', async ({ page }) => {
  await page.route('**/assets/index-*.js', (peticion) => peticion.abort())
  for (const ruta of ['/mi-cuenta', '/tienda?checkout=true', '/producto/uno-nuevo', '/?categoria=audio#catalogo']) {
    await page.goto('about:blank')
    await page.goto(ruta)
    await expect(page.locator('header')).toBeVisible()
    await expect(page.locator('main')).toHaveCount(0)
  }
})

test('en el celular se baja solo lo que se va a ver', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const bajadas = []
  page.on('request', (peticion) => bajadas.push(new URL(peticion.url()).pathname))
  await page.goto('/')
  await expect(page.locator('[data-stagger]')).toHaveCount(12)
  await page.waitForLoadState('networkidle')

  expect(new Set(bajadas.filter((foto) => /\/micro-[hv]-\d+/.test(foto))).size).toBe(1)
  expect(bajadas.filter((foto) => foto.includes('paradero'))).toEqual([])

  // La foto de la bolsa vacía llega cuando alguien la abre.
  await page.getByRole('button', { name: 'Abrir bolsa' }).click()
  await expect.poll(() => bajadas.filter((foto) => foto.includes('paradero')).length).toBe(1)
})

test('Santi, «Cómo está hecho» y el panel bajan sus archivos junto con la tienda, sin esperar a que parta', async ({ request }) => {
  for (const [ruta, archivo] of [['santi', 'Santi'], ['proyecto', 'Proyecto'], ['panel', 'PanelDePrueba']]) {
    const html = await (await request.get(`/${ruta}/`)).text()
    const [direccion] = html.match(new RegExp(`(?<=<link rel="modulepreload" href=")/assets/${archivo}-[^"]+`))
    expect((await request.get(direccion)).headers()['content-type']).toContain('javascript')
  }
})
