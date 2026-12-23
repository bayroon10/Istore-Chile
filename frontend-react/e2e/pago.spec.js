import { test, expect } from '@playwright/test'
import { simularApi } from './api-simulada.js'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// Stripe simulado: lo mínimo que usa @stripe/react-stripe-js. Rechaza la tarjeta
// tantas veces como diga window.rechazos y anota cada cobro en window.cobros.
const STRIPE_SIMULADO = `
  window.cobros = [];
  window.Stripe = () => {
    let tarjeta = null;
    const crear = () => (tarjeta = { mount() {}, destroy() {}, update() {}, on() {}, off() {} });
    return {
      elements: () => ({ create: crear, getElement: () => tarjeta, update() {} }),
      createToken() {}, createPaymentMethod() {},
      async confirmCardPayment(secreto, datos) {
        window.cobros.push({ secreto, correo: datos.payment_method.billing_details.email });
        return window.cobros.length <= window.rechazos
          ? { error: { message: 'Tu tarjeta fue rechazada.' } }
          : { paymentIntent: { status: 'succeeded' } };
      },
    };
  };
`

/** Responde como OrderController::checkout, incluida la validación de Idempotency-Key. */
async function abrirCheckout(page, { rechazos = 0, fallasDelServidor = 0 } = {}) {
  const pedidos = []
  await simularApi(page)
  await page.addInitScript((n) => { window.rechazos = n }, rechazos)
  await page.route('https://js.stripe.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: STRIPE_SIMULADO }))
  await page.route('**/api/cart', (route) => route.fulfill({ json: { data: { items: [], total_items: 1, total_price: 100000 } } }))
  await page.route('**/api/orders/checkout', (route) => {
    const clave = route.request().headers()['idempotency-key']
    const cuerpo = route.request().postDataJSON()
    pedidos.push({ clave, cuerpo })
    if (!UUID_V4.test(clave ?? '')) return route.fulfill({ status: 422, json: { message: 'Falta Idempotency-Key.' } })
    if (pedidos.length <= fallasDelServidor) return route.fulfill({ status: 400, json: { error: 'No se pudo procesar la solicitud' } })
    return route.fulfill({
      status: 201,
      json: { message: 'Orden creada exitosamente.', client_secret: 'pi_1_secret_2', data: { id: 7, order_number: 'IST-7', total: 104500 } },
    })
  })

  await page.goto('/tienda?checkout=true')
  await page.getByLabel('Método de envío').selectOption('Chilexpress')
  for (const [campo, valor] of Object.entries({ nombre: 'Ana Prueba', email: 'ana@example.com', telefono: '912345678', direccion: 'Calle 1', ciudad: 'Santiago' })) {
    await page.locator(`[name="${campo}"]`).fill(valor)
  }
  return pedidos
}

test('el pago crea el pedido, lo cobra con envío incluido y lleva a la cuenta', async ({ page }) => {
  const pedidos = await abrirCheckout(page)
  await page.getByRole('button', { name: 'Confirmar — $104.500' }).click()

  await expect(page.getByText('¡Pago Exitoso!')).toBeVisible()
  expect(await page.evaluate(() => window.cobros)).toEqual([{ secreto: 'pi_1_secret_2', correo: 'ana@example.com' }])
  await expect(page).toHaveURL('/mi-cuenta?order_id=7')
  expect(pedidos).toHaveLength(1)
  expect(pedidos[0].cuerpo).toMatchObject({ shipping_name: 'Ana Prueba', shipping_method: 'Chilexpress' })
})

test('si rechazan la tarjeta, se reintenta el cobro sin crear otro pedido', async ({ page }) => {
  const pedidos = await abrirCheckout(page, { rechazos: 1 })
  await page.getByRole('button', { name: /confirmar/i }).click()
  await expect(page.getByText(/Tu tarjeta fue rechazada/)).toBeVisible()
  await page.getByRole('button', { name: 'OK', exact: true }).click()

  await expect(page.locator('[name="direccion"]')).toBeDisabled()
  await page.getByRole('button', { name: 'Reintentar — $104.500' }).click()
  await expect(page.getByText('¡Pago Exitoso!')).toBeVisible()
  expect(pedidos).toHaveLength(1)
})

test('si falla el servidor, el reintento usa la misma clave', async ({ page }) => {
  const pedidos = await abrirCheckout(page, { fallasDelServidor: 1 })
  await page.getByRole('button', { name: /confirmar/i }).click()
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await page.getByRole('button', { name: /confirmar/i }).click()

  await expect(page.getByText('¡Pago Exitoso!')).toBeVisible()
  expect(pedidos).toHaveLength(2)
  expect(pedidos[1].clave).toBe(pedidos[0].clave)
})

test('en una pantalla baja se puede llegar al inicio y al final del formulario', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 })
  await abrirCheckout(page)
  for (const elemento of [page.getByRole('button', { name: /confirmar/i }), page.getByRole('heading', { name: 'Checkout Seguro' })]) {
    await elemento.scrollIntoViewIfNeeded()
    await expect(elemento).toBeInViewport({ ratio: 1 })
  }
})
