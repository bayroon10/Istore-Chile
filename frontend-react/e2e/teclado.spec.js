import { test, expect } from '@playwright/test'
import { simularApi } from './api-simulada.js'

const conProducto = { items: [{ id: 1, product_id: 1, product_name: 'Producto 1', product_image: null, quantity: 1, subtotal: 10000, product: { stock: 5, is_active: true } }], total_items: 1, total_price: 10000 }

/** Dónde está el teclado: el nombre del botón o enlace, o el de la ventana. */
const foco = (page) => page.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim() || document.activeElement.tagName)

test.beforeEach(async ({ page }) => {
  await simularApi(page)
  await page.route('**/api/cart/items', (route) => route.fulfill({ json: { data: conProducto } }))
})

test('la bolsa se usa completa con el teclado y, al cerrarla, se sigue donde uno estaba', async ({ page }) => {
  await page.goto('/producto/producto-1')
  const agregar = page.getByRole('button', { name: 'Añadir a la bolsa' }).first()
  await agregar.focus()
  await page.keyboard.press('Enter')

  const bolsa = page.getByRole('dialog', { name: 'Bolsa de compras' })
  await expect(bolsa).toBeFocused()

  // Una vuelta completa: nunca llega a lo que quedó tapado.
  const pasos = []
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab')
    pasos.push(await page.evaluate(() => (document.activeElement === document.body ? 'el navegador' : document.activeElement.closest('[role="dialog"]')?.getAttribute('aria-label') ?? document.activeElement.outerHTML)))
  }
  expect(new Set(pasos)).toEqual(new Set(['Bolsa de compras', 'el navegador']))

  await page.keyboard.press('Escape')
  await expect(bolsa).toBeHidden()
  await expect(agregar).toBeFocused()

  await page.getByRole('button', { name: 'Abrir bolsa (1)' }).press('Enter')
  await expect(bolsa).toBeFocused()
  await page.keyboard.press('Tab')
  expect(await foco(page)).toBe('Cerrar bolsa de compras')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Abrir bolsa (1)' })).toBeFocused()
})

test('se puede saltar el menú, y al cambiar de página el teclado parte en lo nuevo', async ({ page }) => {
  await page.goto('/privacidad')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Saltar al contenido' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Saltar al contenido' })).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()

  await page.getByRole('link', { name: 'Favoritos', exact: true }).press('Enter')
  await expect(page).toHaveURL('/favoritos')
  await expect(page.locator('main')).toBeFocused()
  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => document.activeElement.closest('main') !== null)).toBe(true)
})

test('en el celular, con la bolsa abierta no se mueve la página de atrás', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir bolsa' }).click()
  await expect(page.getByText('Tu bolsa está vacía.')).toBeVisible()
  await page.mouse.move(200, 500)
  await page.mouse.wheel(0, 900)
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)

  await page.keyboard.press('Escape')
  await page.mouse.wheel(0, 900)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
})
