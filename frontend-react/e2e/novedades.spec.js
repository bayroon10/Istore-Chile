import { test, expect } from '@playwright/test'
import { simularApi } from './api-simulada.js'

const buscador = (page) => page.getByRole('dialog', { name: 'Buscar en la tienda' })
const campo = (page) => page.getByLabel('Buscar en toda la tienda')

test.beforeEach(async ({ page }) => {
  await simularApi(page)
  // Sin servidor se usan los productos de la copia, que tienen nombre y precio reales.
  await page.route('**/api/products?*', (route) => route.fulfill({ status: 503, json: {} }))
})

test('los favoritos se guardan y siguen al recargar', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Guardar Sony WH-1000XM5 en favoritos' }).click()
  await page.getByRole('link', { name: 'Favoritos (1)' }).click()
  await expect(page.getByRole('link', { name: 'Sony WH-1000XM5', exact: true })).toBeVisible()

  await page.reload()
  await page.getByRole('button', { name: 'Guardar Sony WH-1000XM5 en favoritos' }).click()
  await expect(page.getByText('Toca el corazón de un producto')).toBeVisible()
})

test('una lista de favoritos dañada no rompe la tienda', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('istore_favoritos', '{"mal":'))
  await page.goto('/favoritos')
  await expect(page.getByText('Toca el corazón de un producto')).toBeVisible()
})

test('compara hasta tres productos y la comparación se puede compartir', async ({ page }) => {
  await page.goto('/')
  const elegir = (nombre) => page.getByRole('button', { name: `Comparar ${nombre}`, exact: true })
  await elegir('Sony WH-1000XM5').click()
  await elegir('Bose QuietComfort Ultra').click()
  await elegir('Apple AirPods Pro 2').click()
  await expect(elegir('Sennheiser Momentum 4')).toBeDisabled()

  await page.getByRole('region', { name: 'Productos para comparar' }).getByRole('link', { name: 'Comparar' }).click()
  await expect(page).toHaveURL('/comparar?p=sony-wh-1000xm5-sony1,bose-quietcomfort-ultra-bose1,apple-airpods-pro-2-apple1')
  await expect(page.getByRole('row', { name: /Precio/ })).toContainText('$249.990El más económico')
  await expect(page.getByRole('row', { name: /Stock/ })).toContainText('Confirmando…')

  await page.getByRole('button', { name: 'Pedirle a Santi que los compare' }).click()
  await expect(page.getByRole('region', { name: 'Chat con Santi' })).toContainText('Apple AirPods Pro 2 es el más económico')
})

test('el comparador recuerda lo elegido aunque se entre sin los productos en la dirección', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Comparar Sony WH-1000XM5', exact: true }).click()
  await page.getByRole('button', { name: 'Comparar Bose QuietComfort Ultra', exact: true }).click()

  await page.goto('/comparar')
  await expect(page.getByRole('heading', { level: 1, name: 'Frente a frente' })).toBeVisible()
  await expect(page.getByRole('row', { name: /Precio/ })).toContainText('$299.990El más económico')
})

test('el buscador se abre con Ctrl + K y se maneja con el teclado', async ({ page }) => {
  // Lo aprieta justo cuando aparece el primer producto. En un equipo lento, un Ctrl + K tan temprano se perdía.
  await page.addInitScript(() => new MutationObserver((_, vigia) => {
    if (!document.querySelector('[data-stagger]')) return
    vigia.disconnect()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))
  }).observe(document, { childList: true, subtree: true }))
  await page.goto('/')
  await campo(page).fill('macbook')
  await campo(page).press('ArrowDown')
  await expect(buscador(page).getByRole('status')).toHaveText(/^MacBook Pro 16.* 2 de \d$/)
  await campo(page).press('Enter')
  await expect(page).toHaveURL('/producto/macbook-pro-16-m3-max-macbook1')
  await expect(buscador(page)).toBeHidden()
  await expect(page.locator('main')).toBeFocused()

  await page.getByRole('button', { name: 'Buscar en la tienda' }).click()
  await campo(page).fill('hola')
  await buscador(page).getByRole('button', { name: /Preguntarle a Santi/ }).click()
  await expect(page.getByRole('region', { name: 'Chat con Santi' })).toContainText('¿Qué andas buscando?')
})

test('la página de un producto sugiere otros parecidos', async ({ page }) => {
  await page.route('**/api/products/*', (route) => route.fulfill({ status: 503, json: {} }))
  await page.goto('/producto/sony-wh-1000xm5-sony1')
  await expect(page.getByRole('heading', { name: 'También te puede interesar' })).toBeVisible()
  await page.getByRole('link', { name: /Bose QuietComfort Ultra|Sennheiser Momentum 4|Beyerdynamic/ }).first().click()
  await expect(page).not.toHaveURL(/sony-wh-1000xm5/)
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
})

test('la bolsa se cierra con Escape y al tocar fuera', async ({ page }) => {
  await page.goto('/')
  const bolsa = page.getByRole('heading', { name: /tu bolsa/i })
  await page.getByRole('button', { name: 'Abrir bolsa' }).click()
  await expect(bolsa).toBeInViewport()
  await page.keyboard.press('Escape')
  await expect(bolsa).not.toBeInViewport()
  await page.getByRole('button', { name: 'Abrir bolsa' }).click()
  await page.mouse.click(50, 400)
  await expect(bolsa).not.toBeInViewport()
})
