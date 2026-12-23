import { test, expect } from '@playwright/test'
import { simularApi } from './api-simulada.js'

const pideAStripe = (registro) => registro.externas.some((url) => new URL(url).hostname === 'js.stripe.com')

test('el pie lleva a la política de privacidad', async ({ page }) => {
  await simularApi(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Política de Privacidad' }).click()

  await expect(page).toHaveURL('/privacidad')
  await expect(page.getByRole('heading', { level: 1, name: 'Política de Privacidad' })).toBeInViewport()
  await expect(page.getByText('Esta es una tienda de demostración')).toBeVisible()
  await expect(page).toHaveTitle('Política de Privacidad | iStore Chile')
})

test('Stripe y el panel de administración no se descargan al ver el catálogo', async ({ page }) => {
  const registro = await simularApi(page)
  const archivos = []
  page.on('request', (peticion) => archivos.push(peticion.url()))
  await page.goto('/')
  await expect(page.locator('[data-stagger]')).toHaveCount(12)
  await page.waitForLoadState('networkidle')

  expect(archivos.filter((url) => /CheckoutPago|Dashboard|Inventario|Pedidos/.test(url))).toEqual([])
  expect(pideAStripe(registro)).toBe(false)
})

test('el checkout carga el formulario y Stripe cuando se abre', async ({ page }) => {
  const registro = await simularApi(page)
  await page.goto('/tienda?checkout=true')

  await expect(page.getByText('Pago procesado por Stripe en modo de prueba.')).toBeVisible()
  await expect.poll(() => pideAStripe(registro)).toBe(true)
})

test('el panel de administración carga para un administrador', async ({ page }) => {
  await simularApi(page)
  await page.route('**/api/cliente/perfil', (route) => route.fulfill({ json: { user: { name: 'Admin', role: 'admin' } } }))
  await page.goto('/admin/pedidos')

  await expect(page.getByRole('link', { name: 'Inventario' })).toBeVisible()
})

test('si un archivo diferido no se descarga, se avisa en vez de dejar la página en blanco', async ({ page }) => {
  await simularApi(page)
  await page.route('**/assets/Privacidad-*.js', (route) => route.abort())
  await page.goto('/privacidad')

  await expect(page.getByRole('alert')).toContainText('No pudimos cargar esta sección.')
  await page.getByRole('link', { name: 'Catálogo' }).click()
  await expect(page.locator('[data-stagger]')).toHaveCount(12)
})

test('la página del proyecto explica los recorridos, mide el servidor y abre a Santi', async ({ page }) => {
  await simularApi(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Cómo está hecho' }).click()
  await expect(page).toHaveTitle('Cómo está hecho | iStore Chile')

  await page.getByRole('button', { name: 'Pagas un pedido' }).click()
  await expect(page.getByRole('heading', { name: 'n8n' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Gemini' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Medir ahora' }).click()
  await expect(page.getByText(/El servidor respondió en \d/)).toBeVisible()

  await page.getByRole('button', { name: 'Setup para streaming con 800 mil' }).click()
  await expect(page.getByRole('region', { name: 'Chat con Santi' }).getByText(/setup para streaming con 4 productos/)).toBeVisible()
})
