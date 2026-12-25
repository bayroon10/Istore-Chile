import { test, expect } from '@playwright/test'
import { producto, simularApi } from './api-simulada.js'

const bolsa = (page) => page.getByRole('heading', { name: /tu bolsa/i })
const agregar = (page) => page.getByRole('button', { name: 'Añadir a la bolsa' })

test('la tarjeta del catálogo abre la página del producto', async ({ page }) => {
  await simularApi(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Producto 3', exact: true }).click()

  await expect(page).toHaveURL('/producto/producto-3')
  await expect(page.getByRole('heading', { level: 1, name: 'Producto 3' })).toBeInViewport()
  await expect(page.getByText('Descripción del producto 3.')).toBeVisible()
  await expect(page).toHaveTitle('Producto 3 | iStore Chile')
})

test('el botón de la tarjeta agrega a la bolsa sin salir del catálogo', async ({ page }) => {
  const registro = await simularApi(page)
  await page.goto('/')
  await page.locator('[data-stagger]').filter({ has: page.getByRole('link', { name: 'Producto 1', exact: true }) }).getByRole('button', { name: 'Añadir a la bolsa' }).click()

  await expect(bolsa(page)).toBeInViewport()
  await expect(bolsa(page)).toContainText('(1)')
  await expect(page).toHaveURL('/')
  expect(registro.agregados).toEqual(['producto-1'])
})

test('muestra precio, precio anterior y stock, y agrega a la bolsa', async ({ page }) => {
  const oferta = producto(9, { price: 1499990, compare_price: 1999990, stock: 3 })
  const registro = await simularApi(page, { productos: { 'producto-9': oferta } })
  await page.goto('/producto/producto-9')

  await expect(page.getByText('$1.499.990', { exact: true })).toBeVisible()
  await expect(page.getByText('$1.999.990')).toBeVisible()
  await expect(page.getByText('-25%')).toBeVisible()
  await expect(page.getByText('Quedan 3 unidades')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Producto 9 (ilustración)' })).toBeVisible()

  // Va el slug, que decide, y el número, para el servidor que todavía no conoce el slug.
  const agregado = page.waitForRequest((peticion) => peticion.url().endsWith('/api/cart/items'))
  await agregar(page).click()
  await expect(bolsa(page)).toBeInViewport()
  expect((await agregado).postDataJSON()).toEqual({ product_id: 9, product_slug: 'producto-9', quantity: 1 })
  expect(registro.agregados).toEqual(['producto-9'])
})

test('un producto agotado no se puede agregar', async ({ page }) => {
  await simularApi(page, { productos: { 'producto-1': producto(1, { stock: 0, description: null }) } })
  await page.goto('/producto/producto-1')

  await expect(page.getByRole('button', { name: 'Agotado' })).toBeDisabled()
  await expect(page.getByText('Este producto todavía no tiene descripción.')).toBeVisible()
})

test('un producto inexistente o desactivado muestra un aviso y lleva al catálogo', async ({ page }) => {
  await simularApi(page, { productos: { oculto: producto(1, { is_active: false }) } })

  for (const slug of ['no-existe', 'oculto']) {
    await page.goto(`/producto/${slug}`)
    await expect(page.getByRole('heading', { name: 'Producto no encontrado' })).toBeVisible()
    await expect(page).toHaveTitle('Producto no encontrado | iStore Chile')
  }

  await page.getByRole('link', { name: 'Ver el catálogo' }).click()
  await expect(page.getByPlaceholder('Busca tu equipamiento...')).toBeInViewport()
})

test('un producto de la copia se ve aunque el servidor no responda, sin afirmar su stock', async ({ page }) => {
  await simularApi(page)
  await page.route('**/api/products/sony-wh-1000xm5-sony1', (route) => route.fulfill({ status: 503, json: {} }))
  await page.goto('/producto/sony-wh-1000xm5-sony1')

  await expect(page.getByRole('heading', { level: 1, name: 'Sony WH-1000XM5' })).toBeVisible()
  await expect(page.getByText('El servidor está despertando')).toBeVisible()
  await expect(page.getByText('Confirmando el stock…')).toBeVisible()
  await expect(page.getByText(/En stock/)).toHaveCount(0)
})

test('muestra la carga y permite reintentar si la conexión falla', async ({ page }) => {
  await simularApi(page)
  let responder
  const espera = new Promise((listo) => { responder = listo })
  let intentos = 0
  await page.route('**/api/products/producto-1', async (route) => {
    intentos += 1
    if (intentos > 1) return route.fallback()
    await espera
    return route.fulfill({ status: 500, json: { message: 'Server Error' } })
  })

  await page.goto('/producto/producto-1')
  await expect(page.getByRole('status', { name: 'Cargando producto' })).toBeVisible()
  responder()
  await expect(page.getByRole('heading', { name: 'No pudimos cargar el producto' })).toBeVisible()

  await page.getByRole('button', { name: 'Reintentar' }).click()
  await expect(page.getByRole('heading', { name: 'Producto 1', exact: true })).toBeVisible()
})
