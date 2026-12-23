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

test('el video de la portada se puede pausar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await simularApi(page)
  await page.goto('/')
  const video = page.locator('video')
  await expect.poll(() => video.evaluate((v) => !v.paused && v.currentTime > 0), { timeout: 20_000 }).toBe(true)
  await page.getByRole('button', { name: 'Pausar el video de fondo' }).click()
  expect(await video.evaluate((v) => v.paused)).toBe(true)
  await expect(page.getByRole('button', { name: 'Reproducir el video de fondo' })).toBeVisible()
})

test('con movimiento reducido no se descarga el video', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await simularApi(page)
  const videos = []
  page.on('request', (r) => r.url().endsWith('.mp4') && videos.push(r.url()))
  await page.goto('/', { waitUntil: 'load' })
  await page.waitForTimeout(800)
  expect(videos).toEqual([])
  await expect(page.locator('video')).toHaveCount(0)
})
