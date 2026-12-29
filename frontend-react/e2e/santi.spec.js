import { test, expect } from '@playwright/test'
import { producto, simularApi } from './api-simulada.js'

const chat = (page) => page.getByRole('region', { name: 'Chat con Santi' })
const preguntar = async (page, texto) => {
  await page.getByLabel('Mensaje para Santi').fill(texto)
  await page.getByRole('button', { name: 'Enviar mensaje' }).click()
}

test('Santi responde con tarjetas de los productos que nombra y recuerda la conversación', async ({ page }) => {
  const recibidos = []
  await simularApi(page, {
    santi: (cuerpo) => {
      recibidos.push(cuerpo)
      return { json: { reply: 'Te recomiendo los Sony WH-1000XM5 a $299.990.', result_type: 'OK' } }
    },
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Preguntarle a Santi' }).click()
  await page.getByRole('button', { name: 'Audífonos para viajar' }).click()
  await expect(chat(page).getByRole('link', { name: /Sony WH-1000XM5/ })).toBeVisible()

  await preguntar(page, '¿Y son inalámbricos?')
  await expect(chat(page).getByRole('link', { name: /Sony WH-1000XM5/ })).toHaveCount(2)
  expect(recibidos[0]).toEqual({ message: 'Audífonos para viajar', history: [] })
  expect(recibidos[1].history).toEqual([
    { role: 'user', text: 'Audífonos para viajar' },
    { role: 'bot', text: 'Te recomiendo los Sony WH-1000XM5 a $299.990.' },
  ])

  await chat(page).getByRole('link', { name: /Sony WH-1000XM5/ }).first().click()
  await expect(page).toHaveURL('/producto/sony-wh-1000xm5-sony1')
})

for (const [caso, respuesta] of [
  ['la IA falla', { json: { reply: 'Perdona, no pude completar la solicitud.', result_type: 'SAFE_RETRY' } }],
  ['el servidor no responde', { status: 503, json: {} }],
]) {
  test(`si ${caso}, Santi lo dice y busca en el catálogo`, async ({ page }) => {
    const recibidos = []
    await simularApi(page, { santi: (cuerpo) => { recibidos.push(cuerpo); return respuesta } })
    await page.goto('/')
    await page.getByRole('button', { name: 'Abrir asistente de compras Santi' }).click()

    await preguntar(page, 'un mouse por menos de 100 mil')
    await expect(chat(page).getByText('Respuesta automática, sin IA')).toBeVisible()
    await expect(chat(page).getByRole('link')).toHaveCount(1)
    await expect(chat(page).getByRole('link', { name: /Logitech MX Master 3S/ })).toBeVisible()

    // Entiende el seguimiento y no vuelve a esperar a una IA que acaba de fallar.
    await preguntar(page, '¿y el más caro?')
    await expect(chat(page).getByRole('link')).toHaveCount(4)
    await expect(chat(page).getByRole('link').nth(1)).toContainText('Razer DeathAdder V3 Pro')
    expect(recibidos).toHaveLength(1)
  })
}

test('los saludos se responden al tiro, sin gastar IA', async ({ page }) => {
  const recibidos = []
  await simularApi(page, { santi: (cuerpo) => { recibidos.push(cuerpo); return { status: 503, json: {} } } })
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir asistente de compras Santi' }).click()
  await preguntar(page, 'Hola, ¿cómo estás?')
  await expect(chat(page).getByText(/¿Qué andas buscando\?/)).toBeVisible()
  expect(recibidos).toEqual([])
})

test('sin IA, Santi compara y consulta el stock real', async ({ page }) => {
  await simularApi(page, {
    santi: () => ({ status: 503, json: {} }),
    productos: {
      'sony-wh-1000xm5-sony1': producto(46, { name: 'Sony WH-1000XM5', stock: 7 }),
      'das-keyboard-6-pro-das1': producto(37, { name: 'Das Keyboard 6 Pro', stock: 1 }),
    },
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir asistente de compras Santi' }).click()
  await page.getByRole('button', { name: 'Compara la RTX 4090 con la 4070' }).click()
  await expect(chat(page).getByText(/RTX 4070 Ti es el más económico, a \$699\.990/)).toBeVisible()

  await preguntar(page, '¿Queda stock del Sony WH-1000XM5?')
  await expect(chat(page).getByText('Sí, quedan 7 unidades de Sony WH-1000XM5.')).toBeVisible()
  await preguntar(page, '¿Y queda stock del Das Keyboard?')
  await expect(chat(page).getByText('Sí, queda 1 unidad de Das Keyboard 6 Pro.')).toBeVisible()
})

test('sin IA, Santi da la nota de quienes compraron y no inventa si no hay', async ({ page }) => {
  const [sony, mouse] = ['sony-wh-1000xm5-sony1', 'logitech-mx-master-3s-logi1']
  await simularApi(page, {
    santi: () => ({ status: 503, json: {} }),
    productos: {
      [sony]: producto(46, { name: 'Sony WH-1000XM5', rating_avg: 4.13, reviews_count: 8 }),
      [mouse]: producto(26, { name: 'Logitech MX Master 3S' }),
    },
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir asistente de compras Santi' }).click()
  await preguntar(page, '¿Qué opinan del Sony?')
  await expect(chat(page).getByText('Quienes compraron Sony WH-1000XM5 le ponen 4,1 de 5, en 8 opiniones.')).toBeVisible()

  await preguntar(page, '¿Y qué opinan del MX Master?')
  await expect(chat(page).getByText(/Todavía nadie ha opinado de Logitech MX Master 3S/)).toBeVisible()
})

test('sin IA, Santi cuenta en qué van los pedidos de quien inició sesión', async ({ page }) => {
  await simularApi(page)
  let conSesion = true
  const pedido = { order_number: 'IST-20261224-0009', status: 'shipped', shipping: { method: 'Starken' }, shipped_at: '2026-12-23T18:05:00Z' }
  await page.route('**/api/orders?*', (route) => route.fulfill(conSesion
    ? { json: { data: [pedido, { ...pedido, order_number: 'IST-20261201-0002', status: 'delivered', shipping: { method: 'Retiro' }, delivered_at: '2026-12-03T15:00:00Z' }] } }
    : { status: 401, json: { message: 'Unauthenticated.' } }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir asistente de compras Santi' }).click()

  await preguntar(page, '¿en qué va mi pedido?')
  await expect(chat(page).getByText(/Tu último pedido, IST-20261224-0009, va en camino por Starken desde el 23 dic a las/)).toBeVisible()
  await expect(chat(page).getByRole('listitem').filter({ hasText: /IST-20261201-0002 ya lo retiraste el 3 dic a las/ })).toBeVisible()
  await expect(chat(page).getByRole('link', { name: 'Ver mis pedidos' })).toBeVisible()

  // Sin sesión no hay cómo saberlo: explica dónde verlo.
  conSesion = false
  await preguntar(page, '¿y dónde está mi pedido?')
  await expect(chat(page).getByRole('link', { name: 'Ir a tu cuenta' })).toBeVisible()
})

test('se puede dictar un mensaje', async ({ page }) => {
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() { setTimeout(() => { this.onresult({ results: [[{ transcript: 'busco un teclado' }]] }); this.onend() }) }
      stop() {}
      abort() {}
    }
  })
  await simularApi(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir asistente de compras Santi' }).click()
  await page.getByRole('button', { name: 'Dictar mensaje' }).click()
  await expect(page.getByLabel('Mensaje para Santi')).toHaveValue('busco un teclado')
})

test('en el celular el chat cabe en pantalla y se cierra al abrir un producto', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await simularApi(page, { santi: () => ({ json: { reply: 'Mira el LG Gram 17" 2024.', result_type: 'OK' } }) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir asistente de compras Santi' }).click()
  await preguntar(page, 'un notebook liviano')
  await expect(chat(page)).toBeInViewport({ ratio: 1 })

  await chat(page).getByRole('link', { name: /LG Gram/ }).click()
  await expect(chat(page)).toHaveCount(0)
  await expect(page).toHaveURL('/producto/lg-gram-17-2024-lg1')
})

test('Santi arma un setup con el presupuesto y lo lleva completo a la bolsa', async ({ page }) => {
  const recibidos = []
  const registro = await simularApi(page, { santi: (cuerpo) => { recibidos.push(cuerpo); return { status: 503, json: {} } } })
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir asistente de compras Santi' }).click()
  await preguntar(page, 'Ármame un setup para streaming con 800 mil')
  await expect(chat(page).getByText(/setup para streaming con 4 productos por \$789\.960\. Te sobran \$10\.040/)).toBeInViewport()

  // El seguimiento cambia solo el presupuesto.
  await preguntar(page, '¿y con 600 mil?')
  await expect(chat(page).getByText(/setup para streaming con 3 productos/)).toBeVisible()
  expect(recibidos).toEqual([])

  // Si la conversación sigue con la IA, ella sabe qué llevaba el setup.
  await preguntar(page, '¿se ve ordenado en un escritorio chico?')
  await expect.poll(() => recibidos.length).toBeGreaterThan(0)
  expect(recibidos[0].history.at(-1).text).toMatch(/3 productos .* Lleva: .*Elgato Facecam Pro 4K/)

  const llevar = chat(page).getByRole('button', { name: 'Agregar todo a la bolsa' })
  await expect(llevar).toHaveCount(2)
  // A la bolsa llega justo lo que Santi propuso.
  const propuestos = await chat(page).locator('.boleto').last().getByRole('link').evaluateAll((enlaces) => enlaces.map((enlace) => enlace.pathname.split('/').pop()))
  expect(propuestos).toHaveLength(3)
  await llevar.last().click()
  await expect.poll(() => registro.agregados).toEqual(propuestos)
  await expect(page.getByRole('dialog', { name: 'Bolsa de compras' })).toBeVisible()
})

test('si falla un producto del setup, reintentar agrega solo los que faltan', async ({ page }) => {
  const registro = await simularApi(page)
  let intentos = 0
  await page.route('**/api/cart/items', (route) => {
    intentos += 1
    return intentos === 2 ? route.fulfill({ status: 422, json: { message: 'Sin stock' } }) : route.fallback()
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir asistente de compras Santi' }).click()
  await preguntar(page, 'hazme un setup')
  await page.getByRole('button', { name: 'Setup para streaming con 800 mil' }).click()
  await page.getByRole('button', { name: 'Agregar todo a la bolsa' }).click()
  await expect(page.getByRole('alert')).toContainText('No pude agregar')
  await page.getByRole('button', { name: 'Agregar los que faltan' }).click()
  await expect.poll(() => registro.agregados.length).toBe(4)
  expect(new Set(registro.agregados).size).toBe(4)
})

test('se puede conversar por voz: escucha, responde hablando y vuelve a escuchar', async ({ page }) => {
  await page.addInitScript(() => {
    const frases = ['ármame un setup gamer con un millón', 'gracias']
    window.escuchas = 0
    window.leido = []
    window.SpeechRecognition = class {
      start() {
        window.escuchas += 1
        const frase = frases.shift()
        if (frase) setTimeout(() => { this.onresult({ results: [[{ transcript: frase }]] }); this.onend() }, 50)
      }
      stop() { this.onend() }
      abort() { this.onend?.() }
    }
    window.SpeechSynthesisUtterance = class { constructor(texto) { this.text = texto } }
    Object.defineProperty(window, 'speechSynthesis', { value: {
      getVoices: () => [],
      cancel() {},
      speak(frase) { window.leido.push(frase.text); setTimeout(() => frase.onend(), 50) },
    } })
  })
  await simularApi(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir asistente de compras Santi' }).click()
  await page.getByRole('button', { name: 'Hablar', exact: true }).click()

  await expect.poll(() => page.evaluate(() => window.escuchas)).toBe(3)
  const leido = await page.evaluate(() => window.leido)
  expect(leido[0]).toContain('539970 pesos')
  expect(leido[1]).toContain('De nada')
  await expect(page.getByText('Te escucho…')).toBeVisible()

  await page.getByRole('button', { name: 'Terminar' }).click()
  await expect(page.getByRole('button', { name: 'Hablar', exact: true })).toBeVisible()
})

test('si el navegador no tiene servicio de voz, Santi lo explica y se puede escribir', async ({ page }) => {
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() { setTimeout(() => { this.onerror({ error: 'network' }); this.onend() }, 0) }
      abort() {}
      stop() {}
    }
  })
  await simularApi(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir asistente de compras Santi' }).click()
  await page.getByRole('button', { name: 'Hablar', exact: true }).click()

  await expect(page.getByRole('alert')).toContainText('Prueba en Chrome o Edge')
  await expect(page.getByPlaceholder('Escribe un mensaje...')).toBeEnabled()
})
