import { test, expect } from '@playwright/test'
import { simularApi } from './api-simulada.js'

test.beforeEach(({ page }) => simularApi(page))

const tarjetas = (page) => page.locator('[data-stagger]')
// Los productos simulados se llaman «Producto N»; los de la copia guardada tienen su nombre real.
const delServidor = (page) => tarjetas(page).filter({ hasText: /Producto \d+/ })

test('los productos se ven cuando llegan del servidor', async ({ page }) => {
  await page.goto('/')
  await expect(delServidor(page)).toHaveCount(12)
  await tarjetas(page).first().scrollIntoViewIfNeeded()
  await expect(tarjetas(page).first()).toHaveCSS('opacity', '1')
  await expect(tarjetas(page).last()).toHaveCSS('opacity', '1')
})

test('los productos de «Cargar más» también se ven', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /cargar más/i }).click()
  await expect(delServidor(page)).toHaveCount(24)
  await expect(tarjetas(page).last()).toHaveCSS('opacity', '1')
})

test('los productos se ven después de filtrar por categoría', async ({ page }) => {
  await page.goto('/')
  await expect(delServidor(page)).toHaveCount(12)
  await page.getByRole('button', { name: 'AUDIO', exact: true }).click()
  await expect(tarjetas(page).first()).toHaveCSS('opacity', '1')
})

test('una foto de relleno se reemplaza por una ilustración del producto', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('img', { name: 'Producto 1 (ilustración)', exact: true })).toBeVisible()
  await expect(page.locator('img[src*="picsum.photos"]')).toHaveCount(0)
})

test('el catálogo se ve al instante y se actualiza solo cuando el servidor despierta', async ({ page }) => {
  let despierto = false
  await page.route('**/api/products?*', (route) => (despierto ? route.fallback() : route.fulfill({ status: 503, json: {} })))
  await page.goto('/')

  await expect(page.getByText('El servidor está despertando')).toBeVisible()
  await expect(tarjetas(page)).toHaveCount(48)
  await page.getByLabel('Buscar productos').fill('macbook')
  await expect(tarjetas(page)).toHaveCount(2)
  await page.getByLabel('Buscar productos').fill('')

  despierto = true
  await expect(delServidor(page)).toHaveCount(12, { timeout: 15000 })
  await expect(page.getByText('El servidor está despertando')).toHaveCount(0)
})

test('el buscador entiende cómo pide las cosas la gente, aunque los nombres estén en inglés', async ({ page }) => {
  await page.route('**/api/products?*', (route) => route.fulfill({ status: 503, json: {} }))
  await page.goto('/')
  const buscador = page.getByLabel('Buscar productos')
  // El servidor busca igual: ProductControllerTest tiene estas mismas búsquedas.
  for (const [busqueda, cuantos, uno] of [
    ['teclado', 2, 'Keychron Q3 Pro QMK'],
    ['audifono', 8, 'Sony WH-1000XM5'],
    ['mouse logitech', 2, 'Logitech MX Master 3S'],
    ['notebooks gamer', 4, 'Razer Blade 15 Advanced'],
    ['monitores para diseño', 2, 'BenQ PD3220U'],
    ['ram', 2, 'Corsair Vengeance'],
  ]) {
    await buscador.fill(busqueda)
    await expect(tarjetas(page), busqueda).toHaveCount(cuantos)
    await expect(tarjetas(page).filter({ hasText: uno }), busqueda).toHaveCount(1)
  }
})

test('una respuesta atrasada no reemplaza los resultados del filtro nuevo', async ({ page }) => {
  let soltar
  const espera = new Promise((r) => { soltar = r })
  await page.route('**/api/products?*', async (route) => {
    if (route.request().url().includes('category=')) return route.fallback()
    await espera
    return route.fulfill({ json: { data: [], meta: { current_page: 1, last_page: 1 } } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'AUDIO', exact: true }).click()
  await expect(delServidor(page)).toHaveCount(12)
  const atrasada = page.waitForResponse((r) => r.url().includes('/api/products?') && !r.url().includes('category='))
  soltar()
  await (await atrasada).finished()
  await expect(delServidor(page)).toHaveCount(12)
})

test('ordenar y ver ofertas se pide al servidor', async ({ page }) => {
  await page.goto('/')
  await expect(delServidor(page)).toHaveCount(12)
  const pedido = page.waitForRequest((r) => r.url().includes('sort=price_asc') && r.url().includes('on_sale=1'))
  await page.getByLabel('Ordenar productos').selectOption('price_asc')
  await page.getByRole('button', { name: 'En oferta' }).click()
  await pedido
  await expect(delServidor(page)).toHaveCount(12)
})

test('sin servidor, la copia también se ordena y filtra', async ({ page }) => {
  await page.route('**/api/products?*', (route) => route.fulfill({ status: 503, json: {} }))
  await page.goto('/')
  await page.getByLabel('Ordenar productos').selectOption('price_asc')
  await expect(tarjetas(page).first()).toContainText('Logitech MX Master 3S')
  await page.getByRole('button', { name: 'En oferta' }).click()
  await expect(tarjetas(page).first()).toContainText('Logitech G Pro X Superlight 2')
})

test('las categorías sin productos no se ofrecen', async ({ page }) => {
  await page.goto('/')
  await expect(delServidor(page)).toHaveCount(12)
  // El servidor simulado solo tiene Audio, así que ya no se ven las categorías de la copia.
  await expect(page.getByRole('button', { name: 'LAPTOPS', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'AUDIO', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'CABLES', exact: true })).toHaveCount(0)
})

test('el pie no tiene enlaces muertos', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('footer a[href^="javascript:"], footer a[href="#"]')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Ver código en GitHub' })).toBeVisible()
})
