import { test, expect } from '@playwright/test'

const producto = (id, extra = {}) => ({
  id,
  name: `Producto ${id}`,
  price: 10000 * id,
  compare_price: null,
  stock: 5,
  category: { name: 'Audio', slug: 'audio' },
  primary_image_url: `https://picsum.photos/seed/p${id}/600/400`,
  ...extra,
})

// API simulada: las pruebas no dependen del backend ni de internet.
test.beforeEach(async ({ page }) => {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.hostname !== '127.0.0.1') return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()

    if (url.pathname === '/api/categories') {
      return route.fulfill({ json: { data: [{ id: 1, name: 'Audio', slug: 'audio' }] } })
    }
    if (url.pathname === '/api/products') {
      // La demora reproduce el caso real: el catálogo llega después del primer render.
      await new Promise((r) => setTimeout(r, 300))
      const pagina = Number(url.searchParams.get('page'))
      const primero = (pagina - 1) * 12 + 1
      return route.fulfill({
        json: {
          data: Array.from({ length: 12 }, (_, i) => producto(primero + i)),
          meta: { current_page: pagina, last_page: 2 },
        },
      })
    }
    if (url.pathname === '/api/cart') {
      return route.fulfill({ json: { data: { items: [], total_items: 0, total_price: 0 } } })
    }
    return route.fulfill({ status: 401, json: { message: 'Unauthenticated.' } })
  })
})

const tarjetas = (page) => page.locator('[data-stagger]')

test('los productos se ven cuando llegan del servidor', async ({ page }) => {
  await page.goto('/')
  await expect(tarjetas(page)).toHaveCount(12)
  await tarjetas(page).first().scrollIntoViewIfNeeded()
  await expect(tarjetas(page).first()).toHaveCSS('opacity', '1')
  await expect(tarjetas(page).last()).toHaveCSS('opacity', '1')
})

test('los productos de «Cargar más» también se ven', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /cargar más/i }).click()
  await expect(tarjetas(page)).toHaveCount(24)
  await expect(tarjetas(page).last()).toHaveCSS('opacity', '1')
})

test('los productos se ven después de filtrar por categoría', async ({ page }) => {
  await page.goto('/')
  await expect(tarjetas(page)).toHaveCount(12)
  await page.getByRole('button', { name: 'AUDIO', exact: true }).click()
  await expect(tarjetas(page).first()).toHaveCSS('opacity', '1')
})

test('una foto de relleno se reemplaza por el ícono de la categoría', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('img', { name: 'Producto 1 (sin foto)', exact: true })).toBeVisible()
  await expect(page.locator('img[src*="picsum.photos"]')).toHaveCount(0)
})

test('el pie no tiene enlaces muertos', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('footer a[href^="javascript:"], footer a[href="#"]')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Ver código en GitHub' })).toBeVisible()
})
