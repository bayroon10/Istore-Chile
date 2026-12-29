import { test, expect } from '@playwright/test'
import { producto, simularApi } from './api-simulada.js'

const sony = producto(46, { name: 'Sony WH-1000XM5', slug: 'sony-prueba' })
const cargada = (img) => expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true)

test('un producto sin foto propia muestra una foto referencial, avisada y con crédito', async ({ page }) => {
  await simularApi(page, { productos: { 'sony-prueba': sony } })
  await page.goto('/producto/sony-prueba')
  const foto = page.getByRole('img', { name: 'Sony WH-1000XM5 (imagen referencial)' }).first()
  await expect(foto).toBeVisible()
  await cargada(foto)

  await page.getByRole('link', { name: 'Imagen referencial hecha con IA' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Créditos de imágenes' })).toBeVisible()
  await expect(page.getByText(/se crearon con inteligencia artificial/)).toBeVisible()
})

test('la foto propia tiene prioridad y, si falla, se usa la referencial', async ({ page }) => {
  await simularApi(page, { productos: { 'sony-prueba': { ...sony, primary_image_url: 'https://res.cloudinary.com/demo/sony.jpg' } } })
  const pedido = page.waitForRequest('https://res.cloudinary.com/demo/sony.jpg')
  await page.goto('/producto/sony-prueba')
  await pedido
  await expect(page.getByRole('img', { name: 'Sony WH-1000XM5 (imagen referencial)' }).first()).toBeVisible()
})

test('si la foto referencial no carga, queda la ilustración', async ({ page }) => {
  await simularApi(page, { productos: { 'sony-prueba': sony } })
  await page.route('**/fotos/sony-xm5-*.webp', (route) => route.abort())
  await page.goto('/producto/sony-prueba')
  await expect(page.getByRole('img', { name: 'Sony WH-1000XM5 (ilustración)' }).first()).toBeVisible()
})

test('todo el catálogo tiene su imagen', async ({ page, request }) => {
  await simularApi(page)
  await page.goto('/creditos')
  const fotos = page.locator('img[src^="/fotos/"]')
  await expect(fotos).toHaveCount(48)
  const chicas = await fotos.evaluateAll((imgs) => imgs.map((i) => i.getAttribute('src')))
  await Promise.all(chicas.flatMap((u) => [u, u.replace('-400', '-800')]).map(async (url) => {
    expect((await request.get(url)).headers()['content-type'], url).toBe('image/webp')
  }))
})

test('sin tarjeta gráfica, la portada muestra igual los productos y lleva a cada parte', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (tipo, ...resto) { return tipo === 'webgl2' ? null : original.call(this, tipo, ...resto) }
  })
  await simularApi(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Tecnología con calle' })).toBeVisible()

  // Quedan las fotos fijas, una debajo de la otra.
  await expect(page.locator('.portada-viva')).toHaveCount(0)
  await page.getByRole('link', { name: 'Súbete' }).click()
  await expect(page.getByRole('heading', { name: 'Toma asiento' })).toBeInViewport()
  await expect(page.locator('#adentro').getByRole('link')).toHaveCount(4)

  await page.getByRole('button', { name: /Toca el timbre/ }).click()
  await expect(page.locator('#catalogo')).toBeInViewport()
})

test.describe('tocar «Súbete» apenas abre la página', () => {
  // El service worker traería la animación por su cuenta.
  test.use({ serviceWorkers: 'block' })

  for (const [caso, llega] of [['sube cuando llega la animación', true], ['baja a la foto fija si la animación se demora', false]]) {
    test(caso, async ({ page }) => {
      await simularApi(page)
      let soltar
      const espera = new Promise((listo) => { soltar = listo })
      await page.route(/viaje-.*\.js/, async (route) => { await espera; return route.continue() })
      await page.goto('/')

      const subete = page.locator('.portada-viva').getByRole('link', { name: 'Súbete' })
      await subete.click()
      await expect(subete.locator('.animate-bounce')).toBeVisible()
      if (llega) soltar()
      // En un equipo lento la animación también puede pasarse del tiempo.
      await expect(page.locator(llega ? '[data-adentro=true], #adentro' : '#adentro').getByRole('heading', { name: 'Toma asiento' })).toBeInViewport()
      await expect.poll(() => page.evaluate(() => window.scrollY / window.innerHeight)).toBeGreaterThan(0.5)
      await expect(page.locator('.animate-bounce')).toHaveCount(0)
    })
  }
})

const FORMAS = [[1440, 900], [1024, 768], [950, 917], [768, 1024], [412, 915], [390, 664], [344, 882], [844, 390]]

for (const [width, height] of FORMAS) {
  test(`la portada muestra enteros sus letreros en una pantalla de ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await simularApi(page)
    await page.goto('/')
    const bienvenida = page.getByRole('region', { name: 'Bienvenida' })
    const piezas = [
      bienvenida.getByRole('heading', { level: 1 }),
      ...['Laptops', 'Componentes', 'Periféricos', 'Audio', 'Súbete'].map((name) => bienvenida.getByRole('link', { name })),
      bienvenida.getByRole('button', { name: /Preguntarle a Santi/ }),
    ]
    await page.evaluate(() => document.fonts.ready)

    // El texto justo, porque el título ocupa todo el ancho aunque sus letras no.
    const cajas = await Promise.all(piezas.map((pieza) => pieza.evaluate((nodo) => {
      const texto = document.createRange()
      texto.selectNodeContents(nodo)
      const { left, right, top, bottom } = (nodo.tagName === 'H1' ? texto : nodo).getBoundingClientRect()
      return { nombre: nodo.textContent.trim(), left, right, top, bottom }
    })))
    for (const { nombre, left, right, bottom } of cajas) {
      expect(left, `${nombre} por la izquierda`).toBeGreaterThanOrEqual(0)
      expect(right, `${nombre} por la derecha`).toBeLessThanOrEqual(width)
      expect(bottom, `${nombre} por abajo`).toBeLessThanOrEqual(height)
    }
    const encimadas = cajas.flatMap((a, i) => cajas.slice(i + 1)
      .filter((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2)
      .map((b) => `${a.nombre} con ${b.nombre}`))
    expect(encimadas).toEqual([])
  })
}

test('con movimiento reducido, la portada es fija y no descarga su animación', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await simularApi(page)
  const animacion = []
  page.on('request', (r) => /viaje-.*\.js/.test(r.url()) && animacion.push(r.url()))
  await page.goto('/', { waitUntil: 'load' })
  await page.waitForTimeout(800)
  expect(animacion).toEqual([])
  await expect(page.locator('canvas')).toHaveCount(0)
  await expect(page.locator('#adentro').getByRole('link')).toHaveCount(4)
})
