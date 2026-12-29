import { expect, test } from '@playwright/test'
import { simularApi, simularStripe } from './api-simulada'

const NOMBRES = { pending: 'Pendiente', paid: 'Pagado', processing: 'En preparación', cancelled: 'Cancelado' }
const EN_40_MINUTOS = new Date(Date.now() + 40 * 60_000)

const pedido = (status, extra = {}) => ({
  id: 7,
  order_number: 'IST-20270101-0007',
  status,
  status_label: NOMBRES[status],
  shipping: { name: 'Ana Prueba', phone: '912345678', street: 'Calle 1', city: 'Santiago', region: 'Metropolitana', method: 'Chilexpress' },
  total: 104500,
  pay_until: status === 'pending' ? EN_40_MINUTOS.toISOString() : null,
  refundable: ['paid', 'processing'].includes(status),
  refunded_at: null,
  items: [
    { id: 1, product_id: 1, product_name: 'Producto 1', product_price: 10000, product_image: null, quantity: 2, subtotal: 20000 },
    { id: 2, product_id: null, product_name: 'Producto borrado', product_price: 80000, product_image: null, quantity: 1, subtotal: 80000 },
  ],
  created_at: '2027-01-01T12:00:00Z',
  ...extra,
})

/** La cuenta con un solo pedido. `respuestas` dice qué contesta el servidor a cada acción y deja anotado lo que se le pidió. */
async function abrirCuenta(page, inicial, respuestas = {}, { rechazos, email = 'ana@example.com' } = {}) {
  await simularApi(page)
  await simularStripe(page, { rechazos })
  const pedidas = []
  let actual = inicial
  await page.route('**/api/cliente/perfil', (route) => route.fulfill({ json: { user: { name: 'Ana Prueba', email, role: 'customer' } } }))
  await page.route(/\/api\/orders(\/7)?(\?.*)?$/, (route) => route.fulfill({ json: route.request().url().includes('/7') ? { data: actual } : { data: [actual], meta: { current_page: 1, last_page: 1 } } }))
  await page.route('**/api/orders/7/*', (route) => {
    const accion = new URL(route.request().url()).pathname.split('/').at(-1)
    pedidas.push(accion)
    const { queda, ...respuesta } = respuestas[accion](pedidas)
    actual = queda ?? actual
    return route.fulfill({ json: { data: actual }, ...respuesta })
  })
  await page.goto('/mi-cuenta')
  return pedidas
}

test('un pedido pendiente dice hasta cuándo se guarda y se puede cancelar', async ({ page }) => {
  const pedidas = await abrirCuenta(page, pedido('pending'), { cancel: () => ({ queda: pedido('cancelled') }) })
  const hora = EN_40_MINUTOS.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  await expect(page.getByText(`Te guardamos estos productos hasta las ${hora}.`)).toBeVisible()

  // Si se arrepiente, no pasa nada.
  await page.getByRole('button', { name: 'Cancelar pedido' }).click()
  await page.getByRole('button', { name: 'Volver', exact: true }).click()
  expect(pedidas).toEqual([])

  await page.getByRole('button', { name: 'Cancelar pedido' }).click()
  await page.getByRole('button', { name: 'Sí, cancelar' }).click()
  await expect(page.getByRole('article').getByText('Cancelado')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pagar ahora' })).toHaveCount(0)
  expect(pedidas).toEqual(['cancel'])
})

test('un pedido pagado se cancela y la plata vuelve a la tarjeta', async ({ page }) => {
  const pedidas = await abrirCuenta(page, pedido('paid'), { cancel: () => ({ queda: pedido('cancelled', { refunded_at: '2027-01-02T15:30:00-03:00' }) }) })

  await page.getByRole('button', { name: 'Cancelar pedido' }).click()
  await expect(page.getByRole('dialog', { name: '¿Cancelar este pedido?' })).toContainText('te devolvemos los $104.500 a la misma tarjeta')
  await page.getByRole('button', { name: 'Volver', exact: true }).click()
  expect(pedidas).toEqual([])

  await page.getByRole('button', { name: 'Cancelar pedido' }).click()
  await page.getByRole('button', { name: 'Sí, cancelar' }).click()
  const boleto = page.getByRole('article')
  await expect(boleto.getByText('Cancelado')).toBeVisible()
  await expect(boleto.getByText(/^Devolvimos \$104\.500 a la tarjeta el \d+/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancelar pedido' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Pedir otra vez' })).toBeVisible()
  expect(pedidas).toEqual(['cancel'])
})

test('lo que ya se está preparando no se cancela desde la cuenta', async ({ page }) => {
  await abrirCuenta(page, pedido('processing'))
  await expect(page.getByRole('list', { name: 'Estado: En preparación' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancelar pedido' })).toHaveCount(0)
})

test('un pedido pendiente se paga sin llenar los datos de nuevo', async ({ page }) => {
  const pedidas = await abrirCuenta(page, pedido('pending'), {
    payment: (veces) => (veces.length === 1
      ? { json: { client_secret: 'cs_7', data: pedido('pending') } }
      : { queda: pedido('paid'), json: { client_secret: null, data: pedido('paid') } }),
  })
  await page.getByRole('button', { name: 'Pagar ahora' }).click()

  const ventana = page.getByRole('dialog', { name: 'Paga tu pedido' })
  await expect(ventana).toBeFocused()
  await expect(ventana.getByRole('textbox')).toHaveCount(0)
  await ventana.getByRole('button', { name: 'Pagar — $104.500' }).click()

  await expect(page).toHaveURL('/mi-cuenta?order_id=7')
  await expect(page.getByText('Este es el pedido que pagaste.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Estado: Pagado' })).toBeVisible()
  expect(pedidas).toEqual(['payment', 'payment'])
})

test('el pago se puede dejar para después y el teclado vuelve al botón', async ({ page }) => {
  await abrirCuenta(page, pedido('pending'), { payment: () => ({ json: { client_secret: 'cs_7', data: pedido('pending') } }) }, { rechazos: 1 })
  await page.getByRole('button', { name: 'Pagar ahora' }).click()
  await page.getByRole('button', { name: 'Pagar — $104.500' }).click()
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Reintentar — $104.500' })).toBeVisible()

  await page.getByRole('button', { name: 'Pagar después' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Pagar ahora' })).toBeFocused()
})

test('si Stripe ya lo cobró, aparece pagado sin abrir el pago', async ({ page }) => {
  await abrirCuenta(page, pedido('pending'), { payment: () => ({ queda: pedido('paid'), json: { client_secret: null, data: pedido('paid') } }) })
  await page.getByRole('button', { name: 'Pagar ahora' }).click()

  await expect(page.getByRole('dialog', { name: 'Ya está pagado' })).toBeVisible()
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Estado: Pagado' })).toBeVisible()
})

test('si no se puede cancelar, dice por qué y muestra cómo quedó el pedido', async ({ page }) => {
  const motivo = 'Stripe ya recibió el pago de este pedido. Si todavía quieres cancelarlo, inténtalo otra vez y te lo devolvemos.'
  await abrirCuenta(page, pedido('pending'), { cancel: () => ({ queda: pedido('paid'), status: 409, json: { error: motivo } }) })
  await page.getByRole('button', { name: 'Cancelar pedido' }).click()
  await page.getByRole('button', { name: 'Sí, cancelar' }).click()

  await expect(page.getByRole('dialog', { name: 'No se pudo cancelar' })).toContainText(motivo)
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Estado: Pagado' })).toBeVisible()
})

test('el seguimiento dice qué día pasó por cada etapa y a dónde va', async ({ page }) => {
  await abrirCuenta(page, pedido('shipped', { status_label: 'Enviado', paid_at: '2027-01-01T15:05:00Z', processing_at: null, shipped_at: '2027-01-03T20:40:00Z', delivered_at: '2027-01-02T10:00:00Z' }))
  await expect(page.getByText('Envío por Chilexpress a Calle 1, Santiago')).toBeVisible()

  const etapas = page.getByRole('list', { name: 'Estado: Enviado' }).getByRole('listitem')
  const enSantiago = (fecha) => new RegExp(new Date(fecha).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }))
  await expect(etapas.nth(0)).toHaveText(/^Pagado1 ene /)
  await expect(etapas.nth(0)).toHaveText(enSantiago('2027-01-01T15:05:00Z'))
  // Sin fecha, no se inventa una. Y la de una etapa a la que todavía no llega no se muestra.
  await expect(etapas.nth(1)).toHaveText('Preparando')
  await expect(etapas.nth(2)).toHaveText(/^En camino3 ene /)
  await expect(etapas.nth(2)).toHaveAttribute('aria-current', 'step')
  await expect(etapas.nth(3)).toHaveText('Entregado')
})

test('un pedido que se retira en la tienda no va en camino', async ({ page }) => {
  const shipping = { ...pedido('paid').shipping, method: 'Retiro' }
  await abrirCuenta(page, pedido('shipped', { status_label: 'Listo para retirar', shipping, shipped_at: '2027-01-03T20:40:00Z' }))
  await expect(page.getByText('Retiro en la tienda')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Estado: Listo para retirar' }).getByRole('listitem').filter({ hasText: 'Listo para retirar' })).toHaveAttribute('aria-current', 'step')
  await expect(page.getByRole('article')).not.toContainText('En camino')
})

test('un pedido cancelado se puede pedir otra vez con las mismas unidades', async ({ page }) => {
  await abrirCuenta(page, pedido('cancelled'))
  const agregado = page.waitForRequest((peticion) => peticion.url().endsWith('/api/cart/items'))
  await page.getByRole('button', { name: 'Pedir otra vez' }).click()

  expect((await agregado).postDataJSON()).toEqual({ product_id: 1, quantity: 2 })
  await expect(page.getByRole('dialog', { name: 'No está todo' })).toContainText('Producto borrado')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Tu bolsa (2)' })).toBeVisible()
})

test('el detalle de un pedido pagado se manda al correo de la cuenta', async ({ page }) => {
  let fallas = 1
  const enCamino = []
  const pedidas = await abrirCuenta(page, pedido('paid', { receipt_email: 'ana@example.com' }), {
    receipt: () => (fallas-- > 0 ? { status: 409, json: { error: 'No pudimos mandar el correo. Inténtalo de nuevo en un momento.' } } : { json: { message: 'Detalle enviado.' } }),
  })
  const boton = page.getByRole('button', { name: /^Enviar a mi correo el pedido IST-20270101-0007$/ })

  await boton.click()
  await expect(page.getByRole('dialog', { name: 'No salió el correo' })).toContainText('Inténtalo de nuevo en un momento.')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByText('Te lo mandamos')).toHaveCount(0)

  // Mientras se manda no se pide otra vez, y el teclado sigue en el botón.
  await page.route('**/api/orders/7/receipt', async (route) => { await new Promise((responder) => { enCamino.push(responder) }); return route.fallback() })
  await boton.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: /^Enviando… / })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect.poll(() => enCamino.length).toBe(1)
  enCamino[0]()
  await expect(page.getByRole('status')).toHaveText('Te lo mandamos a ana@example.com. Si no lo ves, revisa el correo no deseado.')
  await expect(boton).toBeFocused()
  expect(pedidas).toEqual(['receipt', 'receipt'])
})

test('un correo largo no deja la cuenta más ancha que el celular', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  const email = 'maria.fernanda.gonzalez.valenzuela@universidad-de-ejemplo.example.com'
  await abrirCuenta(page, pedido('paid', { receipt_email: email }), { receipt: () => ({ json: { message: 'Detalle enviado.' } }) }, { email })
  await page.getByRole('button', { name: /^Enviar a mi correo/ }).click()
  await expect(page.getByText(`Te lo mandamos a ${email}.`)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})

test('sin un correo al que mandarlo, no se ofrece', async ({ page }) => {
  await abrirCuenta(page, pedido('paid', { receipt_email: null }))
  await expect(page.getByRole('list', { name: 'Estado: Pagado' })).toBeVisible()
  await expect(page.getByRole('button', { name: /mi correo/ })).toHaveCount(0)
})

test('un pedido cancelado no tiene detalle que mandar', async ({ page }) => {
  await abrirCuenta(page, pedido('cancelled'))
  await expect(page.getByRole('button', { name: 'Pedir otra vez' })).toBeVisible()
  await expect(page.getByRole('button', { name: /mi correo/ })).toHaveCount(0)
})

test('el botón del correo lleva a su pedido, aunque no sea el último', async ({ page }) => {
  await abrirCuenta(page, pedido('paid'))
  const lista = [11, 10, 9, 8, 7].map((id) => pedido('paid', { id, order_number: `IST-20270101-${String(id).padStart(4, '0')}` }))
  await page.route(/\/api\/orders\?/, (route) => route.fulfill({ json: { data: lista, meta: { current_page: 1, last_page: 1 } } }))

  await page.goto('/mi-cuenta?order_id=8')
  await expect(page.getByText('Este es el pedido que pagaste.')).toBeInViewport()
  await expect(page.getByRole('heading', { name: 'Pedido IST-20270101-0008' })).toBeInViewport()

  // El más nuevo ya está a la vista: la página no se mueve.
  await page.goto('/mi-cuenta?order_id=11')
  await expect(page.getByText('Este es el pedido que pagaste.')).toBeVisible()
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('un pedido sin plazo no ofrece pagar', async ({ page }) => {
  await abrirCuenta(page, pedido('pending', { pay_until: null }))
  await expect(page.getByRole('article').getByText('Pendiente')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pagar ahora' })).toHaveCount(0)
})

test('si no llegan los pedidos, se avisa en vez de decir que no hay', async ({ page }) => {
  await simularApi(page)
  let fallas = 1
  await page.route('**/api/cliente/perfil', (route) => route.fulfill({ json: { user: { name: 'Ana Prueba', email: 'ana@example.com', role: 'customer' } } }))
  await page.route(/\/api\/orders\?/, (route) => (fallas-- > 0 ? route.fulfill({ status: 502, body: 'Bad Gateway' }) : route.fulfill({ json: { data: [pedido('paid')], meta: { last_page: 1 } } })))
  await page.goto('/mi-cuenta')

  await expect(page.getByRole('alert')).toContainText('No pudimos cargar tus pedidos')
  await expect(page.getByText('Aún no realizas ningún pedido.')).toHaveCount(0)
  await page.getByRole('button', { name: 'Reintentar' }).click()
  await expect(page.getByRole('heading', { name: 'Pedido IST-20270101-0007' })).toBeVisible()
})

test.describe('un pedido pagado avanza solo', () => {
  test.use({ timezoneId: 'America/Santiago' })

  const a = (minuto) => `2027-01-04T15:0${minuto}:00Z`
  const PARADAS = [
    pedido('paid', { paid_at: a(0), next_stage_at: a(2) }),
    pedido('processing', { paid_at: a(0), processing_at: a(2), next_stage_at: a(3) }),
    pedido('shipped', { status_label: 'Enviado', paid_at: a(0), processing_at: a(2), shipped_at: a(3), next_stage_at: a(5) }),
  ]
  const recorrido = (page, etapa) => page.getByRole('list', { name: `Estado: ${etapa}` })
  const volverALaPestana = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

  test('si dos consultas llegan al revés, el pedido no vuelve a pendiente', async ({ page }) => {
    await abrirCuenta(page, pedido('pending'))
    await expect(page.getByRole('article').getByText('Pendiente')).toBeVisible()
    let soltar
    const espera = new Promise((listo) => { soltar = listo })
    let consultas = 0
    await page.route(/\/api\/orders\?/, async (route) => {
      const primera = ++consultas === 1
      if (primera) await espera
      return route.fulfill({ json: { data: [primera ? pedido('pending') : pedido('paid')] } })
    })
    await volverALaPestana(page)
    await expect.poll(() => consultas).toBe(1)
    await volverALaPestana(page)
    await expect(recorrido(page, 'Pagado')).toBeVisible()
    const vieja = page.waitForResponse(/\/api\/orders\?/)
    soltar()
    await (await vieja).finished()
    await page.waitForTimeout(300)
    await expect(recorrido(page, 'Pagado')).toBeVisible()
  })

  test('los fallos seguidos duplican la espera hasta cinco minutos y un acierto la reinicia', async ({ page }) => {
    await page.clock.install({ time: new Date(a(4)) })
    await abrirCuenta(page, PARADAS[0])
    await expect(recorrido(page, 'Pagado')).toBeVisible()
    let consultas = 0
    await page.route(/\/api\/orders\?/, (route) => {
      consultas += 1
      return consultas < 8 ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: { data: [PARADAS[1]] } })
    })
    for (const segundos of [10, 10, 20, 40, 80, 160, 300, 300, 10]) {
      const antes = consultas
      await page.clock.fastForward((segundos - 3) * 1000)
      await page.waitForTimeout(100)
      expect(consultas).toBe(antes)
      const respuesta = page.waitForResponse(/\/api\/orders\?/)
      await page.clock.fastForward(4000)
      await (await respuesta).finished()
      await page.waitForTimeout(100)
    }
    await expect(recorrido(page, 'En preparación')).toBeVisible()
  })

  test('con la pestaña oculta espera hasta que volvamos', async ({ page }) => {
    await page.clock.install({ time: new Date(a(4)) })
    await abrirCuenta(page, PARADAS[0])
    await expect(recorrido(page, 'Pagado')).toBeVisible()
    let consultas = 0
    await page.route(/\/api\/orders\?/, (route) => {
      consultas += 1
      return route.fulfill({ json: { data: [PARADAS[1]] } })
    })
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.clock.fastForward('03:00')
    await page.waitForTimeout(300)
    expect(consultas).toBe(0)
    await page.evaluate(() => { delete document.visibilityState })
    await volverALaPestana(page)
    await expect(recorrido(page, 'En preparación')).toBeVisible()
    expect(consultas).toBe(1)
  })

  test('se mueve cuando le toca, aunque una consulta falle, y al volver a la pestaña', async ({ page }) => {
    await page.clock.install({ time: new Date(a(0)) })
    await abrirCuenta(page, PARADAS[0])
    let va = 0
    let consultas = 0
    await page.route(/\/api\/orders\?/, (route) => {
      consultas += 1
      return va === null ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: { data: [PARADAS[va]], meta: { current_page: 1, last_page: 1 } } })
    })
    await page.reload()
    await expect(recorrido(page, 'Pagado')).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: 'Próxima parada: Preparando, a las 12:02.' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Cancelar pedido' })).toBeVisible()
    await page.clock.fastForward('01:30')
    expect(consultas).toBe(1)

    va = null
    await page.clock.fastForward('00:40')
    await expect.poll(() => consultas).toBe(2)
    await expect(recorrido(page, 'Pagado')).toBeVisible()

    va = 1
    await page.clock.fastForward('00:11')
    await expect(recorrido(page, 'En preparación')).toBeVisible()
    await expect(page.getByText('Próxima parada: En camino, a las 12:03.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Cancelar pedido' })).toHaveCount(0)

    va = 2
    await volverALaPestana(page)
    await expect(recorrido(page, 'Enviado').getByRole('listitem').nth(2)).toHaveAttribute('aria-current', 'step')
  })

  test('con el reloj del equipo muy atrasado no se queda preguntando sin parar', async ({ page }) => {
    await page.clock.install({ time: new Date('2020-01-01T12:00:00Z') })
    await abrirCuenta(page, PARADAS[0])
    await expect(recorrido(page, 'Pagado')).toBeVisible()
    let consultas = 0
    await page.route(/\/api\/orders\?/, (route) => {
      consultas += 1
      return route.fulfill({ json: { data: [PARADAS[0]], meta: { current_page: 1, last_page: 1 } } })
    })
    await page.clock.runFor('00:20')
    await page.waitForTimeout(300)
    expect(consultas).toBe(0)
  })

  test('una lista que venía en camino no tapa lo que se acaba de cancelar', async ({ page }) => {
    await abrirCuenta(page, PARADAS[0], { cancel: () => ({ queda: pedido('cancelled', { refunded_at: a(1) }) }) })
    await expect(recorrido(page, 'Pagado')).toBeVisible()
    let soltar
    const espera = new Promise((listo) => { soltar = listo })
    await page.route(/\/api\/orders\?/, async (route) => {
      await espera
      return route.fulfill({ json: { data: [PARADAS[0]], meta: { current_page: 1, last_page: 1 } } })
    })
    const vieja = page.waitForResponse(/\/api\/orders\?/)
    await volverALaPestana(page)

    await page.getByRole('button', { name: 'Cancelar pedido' }).click()
    await page.getByRole('button', { name: 'Sí, cancelar' }).click()
    await expect(page.getByRole('article').getByText('Cancelado')).toBeVisible()
    soltar()
    await (await vieja).finished()
    await page.waitForTimeout(300)
    await expect(page.getByRole('article').getByText('Cancelado')).toBeVisible()
  })
})
