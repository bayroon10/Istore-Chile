import { expect, test } from '@playwright/test'
import { simularApi } from './api-simulada'

const CORREO = 'camila+tienda@example.com'
const ENLACE = `/recuperar#codigo=abc123&correo=${encodeURIComponent(CORREO)}`
const CAMILA = { id: 7, name: 'Camila Soto', email: CORREO, role: 'customer' }

/** Simula las respuestas de la cuenta y anota lo que la página envía. Sin respuesta para una ruta, contesta que salió bien. */
async function simularCuenta(page, respuestas = {}) {
  await simularApi(page)
  // Lo que la tienda pide al entrar. Sin esto contestaría 401, y la sesión se cerraría.
  await page.route('**/api/orders*', (route) => route.fulfill({ json: { data: [], meta: { last_page: 1 } } }))
  await page.route('**/api/cart/sync', (route) => route.fulfill({ json: { data: { items: [], subtotal: 0 } } }))
  const enviado = {}
  for (const ruta of ['cliente/recuperar', 'cliente/restablecer', 'cliente/contrasena', 'cliente/login']) {
    await page.route(`**/api/${ruta}`, (route) => {
      enviado[ruta] = route.request().postDataJSON()
      return route.fulfill(respuestas[ruta] ?? { json: ruta === 'cliente/login' ? { token: 'prueba', user: CAMILA } : { message: 'Listo.' } })
    })
  }
  return enviado
}

const aviso = (page) => page.getByRole('dialog')

test('desde la cuenta se pide el enlace sin volver a escribir el correo', async ({ page }) => {
  const enviado = await simularCuenta(page)
  await page.goto('/mi-cuenta')
  await page.getByLabel('Correo').fill(CORREO)
  await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click()

  await expect(page).toHaveTitle(/Recuperar contraseña/)
  await expect(page.getByLabel('Correo')).toHaveValue(CORREO)
  await page.getByRole('button', { name: 'Mandar el enlace' }).click()

  await expect(page.getByRole('heading', { name: 'Va en camino' })).toBeFocused()
  await expect(page.getByText(`Si ${CORREO} tiene cuenta, el enlace llega en unos minutos y dura una hora.`)).toBeVisible()
  expect(enviado['cliente/recuperar']).toEqual({ email: CORREO })

  await page.getByRole('button', { name: 'No me llegó' }).click()
  await expect(page.getByLabel('Correo')).toHaveValue(CORREO)
})

test('si la tienda no puede enviar correos, lo dice', async ({ page }) => {
  await simularCuenta(page, { 'cliente/recuperar': { status: 409, json: { error: 'Esta tienda de demostración todavía no envía correos.' } } })
  await page.goto('/recuperar')
  await page.getByLabel('Correo').fill(CORREO)
  await page.getByRole('button', { name: 'Mandar el enlace' }).click()

  await expect(aviso(page)).toContainText('todavía no envía correos')
  await expect(page.getByRole('heading', { name: 'Va en camino' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mandar el enlace', includeHidden: true })).toBeEnabled()
})

test('si el servidor todavía no conoce la función, se explica en español', async ({ page }) => {
  await simularCuenta(page, { 'cliente/recuperar': { status: 404, json: { message: 'The route api/cliente/recuperar could not be found.' } } })
  await page.goto('/recuperar')
  await page.getByLabel('Correo').fill(CORREO)
  await page.getByRole('button', { name: 'Mandar el enlace' }).click()

  await expect(aviso(page)).toContainText('El servidor todavía no tiene esta función.')
})

test('el enlace del correo cambia la contraseña y deja a la persona en su cuenta', async ({ page }) => {
  const enviado = await simularCuenta(page)
  const visitadas = []
  page.on('request', (peticion) => visitadas.push(peticion.url()))
  await page.goto(ENLACE)
  await expect(page.getByText(`Será la contraseña de ${CORREO}.`)).toBeVisible()

  const clave = page.getByLabel('Contraseña nueva')
  await clave.fill('sin-numeros')
  await page.getByRole('button', { name: 'Guardar y entrar' }).click()
  expect(await clave.evaluate((campo) => campo.validity.valid)).toBe(false)
  expect(enviado['cliente/restablecer']).toBeUndefined()

  await clave.fill('nueva-clave-1')
  await page.getByRole('button', { name: 'Guardar y entrar' }).click()

  await expect(aviso(page)).toContainText('Ya estás en tu cuenta.')
  await expect(page).toHaveURL(/\/mi-cuenta$/)
  await page.getByRole('button', { name: 'OK' }).click()
  await expect(page.getByText('Aún no realizas ningún pedido.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Hola, Camila' })).toBeVisible()
  expect(enviado['cliente/restablecer']).toEqual({ email: CORREO, token: 'abc123', password: 'nueva-clave-1' })
  expect(enviado['cliente/login']).toEqual({ email: CORREO, password: 'nueva-clave-1' })
  // El código solo viaja en el cuerpo de la petición: nunca en una dirección, que puede quedar en un registro.
  expect(visitadas.filter((url) => url.includes('abc123'))).toEqual([])
})

test('un enlace vencido lleva a pedir otro, con el correo ya escrito', async ({ page }) => {
  await simularCuenta(page, { 'cliente/restablecer': { status: 409, json: { error: 'Este enlace ya no sirve: venció o ya se usó. Pide otro.' } } })
  await page.goto(ENLACE)
  await page.getByLabel('Contraseña nueva').fill('nueva-clave-1')
  await page.getByRole('button', { name: 'Guardar y entrar' }).click()

  await expect(aviso(page)).toContainText('venció o ya se usó')
  await page.getByRole('button', { name: 'OK' }).click()
  await expect(page.getByRole('heading', { name: '¿Se te olvidó?' })).toBeVisible()
  await expect(page.getByLabel('Correo')).toHaveValue(CORREO)
  await expect(page).toHaveURL(/\/recuperar$/)
})

test('si el servidor falla al guardar, el enlace sigue en la página para reintentar', async ({ page }) => {
  await simularCuenta(page, { 'cliente/restablecer': { status: 502, contentType: 'text/html', body: 'Bad Gateway' } })
  await page.goto(ENLACE)
  await page.getByLabel('Contraseña nueva').fill('nueva-clave-1')
  await page.getByRole('button', { name: 'Guardar y entrar' }).click()

  await expect(aviso(page)).toContainText('El servidor no respondió bien.')
  await page.getByRole('button', { name: 'OK' }).click()
  await expect(page.getByLabel('Contraseña nueva')).toHaveValue('nueva-clave-1')
  await expect(page.getByRole('button', { name: 'Guardar y entrar' })).toBeEnabled()
})

test('si cambió pero no se pudo entrar, la cuenta pide la contraseña nueva', async ({ page }) => {
  await simularCuenta(page, { 'cliente/login': { status: 502, contentType: 'text/html', body: 'Bad Gateway' } })
  await page.goto(ENLACE)
  await page.getByLabel('Contraseña nueva').fill('nueva-clave-1')
  await page.getByRole('button', { name: 'Guardar y entrar' }).click()

  await expect(aviso(page)).toContainText('Ahora entra con la nueva.')
  await page.getByRole('button', { name: 'OK' }).click()
  await expect(page.getByRole('heading', { name: 'Tu cuenta', level: 1 })).toBeVisible()
})

test('con la sesión iniciada se cambia la contraseña desde la cuenta', async ({ page }) => {
  const respuestas = { 'cliente/contrasena': { status: 409, json: { error: 'Esa no es tu contraseña actual.' } } }
  const enviado = await simularCuenta(page, respuestas)
  await page.route('**/api/cliente/perfil', (route) => route.fulfill({ json: { user: CAMILA } }))
  await page.route('**/api/orders**', (route) => route.fulfill({ json: { data: [], meta: { current_page: 1, last_page: 1 } } }))
  await page.goto('/mi-cuenta')

  await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
  const actual = page.getByLabel('Contraseña actual')
  await expect(actual).toBeFocused()
  await actual.fill('no-es-esta')
  await page.getByLabel('Contraseña nueva').fill('nueva-clave-1')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(aviso(page)).toContainText('Esa no es tu contraseña actual.')
  await page.getByRole('button', { name: 'OK' }).click()

  delete respuestas['cliente/contrasena']
  await actual.fill('la-de-antes-1')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(aviso(page)).toContainText('Cerramos la sesión en tus otros equipos.')
  await page.getByRole('button', { name: 'OK' }).click()
  expect(enviado['cliente/contrasena']).toEqual({ actual: 'la-de-antes-1', password: 'nueva-clave-1' })
  await expect(actual).toHaveValue('')

  await page.getByRole('link', { name: 'No recuerdo la actual' }).click()
  await expect(page.getByLabel('Correo')).toHaveValue(CORREO)
})

test('las contraseñas se pueden ver mientras se escriben', async ({ page }) => {
  await simularApi(page)
  await page.goto('/mi-cuenta')
  const clave = page.getByLabel('Contraseña', { exact: true })
  await clave.fill('prueba-123')
  await expect(clave).toHaveAttribute('type', 'password')
  await page.getByRole('button', { name: 'Ver lo que escribo' }).click()
  await expect(clave).toHaveAttribute('type', 'text')
  await expect(clave).toHaveValue('prueba-123')
  await page.getByRole('button', { name: 'Ocultar lo que escribo' }).click()
  await expect(clave).toHaveAttribute('type', 'password')
})
