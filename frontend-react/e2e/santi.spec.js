import { test, expect } from '@playwright/test'
import { simularApi } from './api-simulada.js'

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
    await expect(chat(page).getByText(/no puedo conectarme con la IA/)).toBeVisible()
    await expect(chat(page).getByRole('link')).toHaveCount(1)
    await expect(chat(page).getByRole('link', { name: /Logitech MX Master 3S/ })).toBeVisible()

    await preguntar(page, 'hola')
    await expect(chat(page).getByText(/Dime un producto, una marca/)).toBeVisible()
    expect(recibidos[1].history).toEqual([])
  })
}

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
