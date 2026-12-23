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
    productos: { 'sony-wh-1000xm5-sony1': producto(46, { name: 'Sony WH-1000XM5', stock: 7 }) },
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir asistente de compras Santi' }).click()
  await page.getByRole('button', { name: 'Compara la RTX 4090 con la 4070' }).click()
  await expect(chat(page).getByText(/RTX 4070 Ti es el más económico, a \$699\.990/)).toBeVisible()

  await preguntar(page, '¿Queda stock del Sony WH-1000XM5?')
  await expect(chat(page).getByText('Sí, quedan 7 unidades de Sony WH-1000XM5.')).toBeVisible()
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
