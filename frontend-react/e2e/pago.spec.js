import { test, expect } from '@playwright/test'
import { entrar, producto, simularApi, simularStripe, VISITA } from './api-simulada.js'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** Responde como OrderController::checkout, incluida la validación de Idempotency-Key. */
async function abrirCheckout(page, { rechazos = 0, fallasDelServidor = 0, total = 104500, secreto = 'pi_1_secret_2' } = {}) {
  const pedidos = []
  await simularApi(page)
  await simularStripe(page, { rechazos })
  await entrar(page)
  await page.route('**/api/cart', (route) => route.fulfill({ json: { data: { items: [], total_items: 1, total_price: 100000 } } }))
  await page.route('**/api/orders/checkout', (route) => {
    const clave = route.request().headers()['idempotency-key']
    const cuerpo = route.request().postDataJSON()
    pedidos.push({ clave, cuerpo })
    if (!UUID_V4.test(clave ?? '')) return route.fulfill({ status: 422, json: { message: 'Falta Idempotency-Key.' } })
    if (pedidos.length <= fallasDelServidor) return route.fulfill({ status: 400, json: { error: 'No se pudo procesar la solicitud' } })
    return route.fulfill({
      status: 201,
      json: { message: 'Orden creada exitosamente.', client_secret: secreto, data: { id: 7, order_number: 'IST-7', total } },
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
  // Al terminar, el servidor comprueba el cobro con Stripe: así la cuenta ya lo muestra pagado.
  const comprobacion = page.waitForRequest((peticion) => peticion.method() === 'POST' && peticion.url().endsWith('/api/orders/7/payment'))
  await page.getByRole('button', { name: 'Confirmar — $104.500' }).click()

  await expect(page.getByText('¡Pago Exitoso!')).toBeVisible()
  expect(await page.evaluate(() => window.cobros)).toEqual([{ secreto: 'pi_1_secret_2', correo: 'ana@example.com' }])
  await comprobacion
  await expect(page).toHaveURL('/mi-cuenta?order_id=7')
  expect(pedidos).toHaveLength(1)
  expect(pedidos[0].cuerpo).toMatchObject({ shipping_name: 'Ana Prueba', shipping_method: 'Chilexpress' })
})

test('si cambia el total, se confirma el nuevo sin crear otro pedido', async ({ page }) => {
  const pedidos = await abrirCheckout(page, { total: '110000' })
  await page.getByRole('button', { name: 'Confirmar — $104.500' }).click()
  await expect(page.getByRole('dialog', { name: 'El total cambió' })).toContainText('$110.000')
  expect(await page.evaluate(() => window.cobros)).toEqual([])
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await page.getByRole('button', { name: 'Confirmar — $110.000' }).click()
  await expect(page.getByText('¡Pago Exitoso!')).toBeVisible()
  expect(await page.evaluate(() => window.cobros)).toHaveLength(1)
  expect(pedidos).toHaveLength(1)
})

test('si el pedido ya estaba pagado, se abre la cuenta sin cobrar', async ({ page }) => {
  await abrirCheckout(page, { secreto: null })
  await page.evaluate(() => window.addEventListener('pagehide', () => sessionStorage.setItem('cobros', JSON.stringify(window.cobros))))
  await page.getByRole('button', { name: /confirmar/i }).click()
  await expect(page).toHaveURL('/mi-cuenta?order_id=7')
  expect(await page.evaluate(() => sessionStorage.getItem('cobros'))).toBe('[]')
})

test('no se puede cerrar mientras se crea el pedido o se cobra', async ({ page }) => {
  await abrirCheckout(page)
  let soltar
  const espera = new Promise((listo) => { soltar = listo })
  await page.route('**/api/orders/checkout', async (route) => {
    await espera
    return route.fallback()
  })
  await page.evaluate(() => { window.respuesta = new Promise(() => {}) })
  await page.getByRole('button', { name: /confirmar/i }).click()
  await expect(page.getByRole('button', { name: 'Cancelar' })).toBeDisabled()
  soltar()
  await expect(page.getByRole('button', { name: 'Pagar después' })).toBeDisabled()
  expect(await page.evaluate(() => window.cobros)).toHaveLength(1)
})

test('mientras Stripe confirma el pago se avisa y se abre la cuenta', async ({ page }) => {
  await abrirCheckout(page)
  await page.evaluate(() => { window.respuesta = { paymentIntent: { status: 'processing' } } })
  await page.getByRole('button', { name: /confirmar/i }).click()
  await expect(page.getByRole('dialog', { name: 'Stripe todavía está confirmando el pago' })).toBeVisible()
  await expect(page).toHaveURL('/mi-cuenta?order_id=7')
})

test('se paga sin crear una cuenta y sin escribir nada', async ({ page, context }) => {
  await simularApi(page)
  await simularStripe(page)
  const otra = await context.newPage()
  await simularApi(otra)
  await otra.goto('/mi-cuenta')
  await expect(otra.getByLabel('Contraseña')).toBeVisible()
  await entrar(otra, VISITA)
  await otra.route('**/api/orders?*', (route) => route.fulfill({ json: { data: [] } }))
  const pedidas = []
  await page.route('**/api/cliente/visita', (route) => {
    pedidas.push(`visita con la bolsa ${route.request().headers()['x-session-id']}`)
    return route.fulfill({ status: 201, json: { user: VISITA } })
  })
  await page.route('**/api/orders/checkout', (route) => {
    pedidas.push(`pedido de ${route.request().postDataJSON().shipping_name}`)
    // El primero falla: al reintentar no se abre otra cuenta.
    if (pedidas.length === 2) return route.fulfill({ status: 500, json: {} })
    return route.fulfill({ status: 201, json: { client_secret: 'pi_1_secret_2', data: { id: 7, order_number: 'IST-7', total: 13990 } } })
  })
  await page.goto('/producto/producto-1')
  await page.getByRole('button', { name: 'Añadir a la bolsa' }).first().click()
  const bolsa = page.getByRole('dialog', { name: 'Bolsa de compras' })
  await expect(bolsa.getByText('Producto 1')).toBeVisible()
  const codigo = await page.evaluate(() => localStorage.getItem('istore_session_id'))
  await bolsa.getByRole('button', { name: 'Pagar ahora' }).click()

  await page.getByLabel('Nombre completo').fill('Camila Prueba')
  await page.getByRole('button', { name: 'Rellenar con datos inventados' }).click()
  await expect(page.getByLabel('Dirección')).toHaveValue('Calle Inventada 123')
  expect(pedidas).toEqual([])
  await page.getByRole('button', { name: /^Confirmar/ }).click()
  await expect(page.getByRole('dialog', { name: 'No se pudo hacer el pedido' })).toBeVisible()
  await expect(otra.getByRole('heading', { level: 1, name: 'Tu compra' })).toBeVisible()
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await page.getByRole('button', { name: /^Confirmar/ }).click()

  await expect(page.getByText('¡Pago Exitoso!')).toBeVisible()
  expect(pedidas).toEqual([`visita con la bolsa ${codigo}`, 'pedido de Camila Prueba', 'pedido de Camila Prueba'])
  expect(await page.evaluate(() => window.cobros)).toEqual([{ secreto: 'pi_1_secret_2', correo: 'ana@example.com' }])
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

test('si el pedido se anuló por el tiempo, no se ofrece reintentar', async ({ page }) => {
  await abrirCheckout(page)
  await page.evaluate(() => { window.respuesta = { error: { message: 'Canceled.', payment_intent: { status: 'canceled' } } } })
  await page.getByRole('button', { name: /confirmar/i }).click()

  await expect(page.getByRole('dialog', { name: 'Este pedido se anuló' })).toContainText('los productos volvieron a la tienda')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page).toHaveURL('/mi-cuenta')
})

test('al cerrar el pago se quita de la dirección, para que recargar no lo abra de nuevo', async ({ page }) => {
  await abrirCheckout(page)
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('dialog', { name: 'Checkout Seguro' })).toHaveCount(0)
  await expect(page).toHaveURL('/tienda')
})

test('si no quedan más unidades, la bolsa lo explica', async ({ page }) => {
  await simularApi(page, { productos: { 'producto-1': producto(1) } })
  await page.goto('/producto/producto-1')
  await page.getByRole('button', { name: 'Añadir a la bolsa' }).first().click()
  await page.route('**/api/cart/items/1', (route) => route.fulfill({ status: 409, json: { error: 'Solo queda 1 unidad de «Producto 1».' } }))
  await page.getByRole('button', { name: 'Aumentar cantidad de Producto 1' }).click()

  await expect(page.getByRole('dialog', { name: 'No se pudo cambiar' })).toContainText('Solo queda 1 unidad de «Producto 1».')
})

test('si algo se agota mientras pagas, vuelves a la bolsa y se arregla con un toque', async ({ page }) => {
  await abrirCheckout(page)
  const bolsa = { cantidad: 3, stock: 1 }
  const contestar = (route) => route.fulfill({
    json: { data: {
      items: [{ id: 1, product_id: 1, quantity: bolsa.cantidad, subtotal: 50000 * bolsa.cantidad, product_name: 'Producto 1', product: { id: 1, stock: bolsa.stock, is_active: true } }],
      total_items: bolsa.cantidad,
      total_price: 50000 * bolsa.cantidad,
    } },
  })
  await page.route('**/api/cart', contestar)
  await page.route('**/api/cart/items/1', (route) => {
    bolsa.cantidad = route.request().postDataJSON().quantity
    return contestar(route)
  })
  await page.route('**/api/orders/checkout', (route) => route.fulfill({ status: 409, json: { error: 'Solo queda 1 unidad de «Producto 1». Ajusta tu bolsa para seguir.', code: 'BAG_CHANGED' } }))
  await page.getByRole('button', { name: /confirmar/i }).click()

  await expect(page.getByRole('dialog', { name: 'Tu bolsa cambió' })).toContainText('Solo queda 1 unidad de «Producto 1».')
  await page.getByRole('button', { name: 'Ver mi bolsa' }).click()
  await expect(page.getByRole('dialog', { name: 'Checkout Seguro' })).toHaveCount(0)
  const ventana = page.getByRole('dialog', { name: 'Bolsa de compras' })
  await expect(ventana.getByText('Solo queda 1.')).toBeVisible()
  await expect(ventana.getByRole('button', { name: 'Pagar ahora' })).toBeDisabled()

  await ventana.getByRole('button', { name: 'Dejar 1' }).click()
  await expect(ventana.getByText('Solo queda 1.')).toHaveCount(0)
  await expect(ventana.getByRole('button', { name: 'Pagar ahora' })).toBeEnabled()
})

test('en una pantalla baja se puede llegar al inicio y al final del formulario', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 })
  await abrirCheckout(page)
  for (const elemento of [page.getByRole('button', { name: /confirmar/i }), page.getByRole('heading', { name: 'Checkout Seguro' })]) {
    await elemento.scrollIntoViewIfNeeded()
    await expect(elemento).toBeInViewport({ ratio: 1 })
  }
})
