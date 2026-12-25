import { expect, test } from '@playwright/test'
import { ANA, entrar, producto, simularApi, VISITA } from './api-simulada'

/** Abre el formulario de registro, con el servidor rechazando la cuenta. */
async function registrarse(page, respuesta) {
  await simularApi(page)
  await page.route('**/api/cliente/registro', (route) => route.fulfill(respuesta))
  await page.goto('/mi-cuenta')
  await page.getByRole('button', { name: 'Registrar' }).click()
  await page.getByLabel('Nombre').fill('Camila Prueba')
  await page.getByLabel('Correo').fill('camila@example.com')
  await page.getByLabel('Contraseña').fill('prueba-123')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
}

test('al crear una cuenta se avisa qué contraseña sirve antes de enviarla', async ({ page }) => {
  await simularApi(page)
  const enviados = []
  page.on('request', (peticion) => peticion.url().endsWith('/cliente/registro') && enviados.push(peticion.url()))
  await page.goto('/mi-cuenta')
  await page.getByRole('button', { name: 'Registrar' }).click()
  await page.getByLabel('Nombre').fill('Camila Prueba')
  await page.getByLabel('Correo').fill('camila@example.com')

  const clave = page.getByLabel('Contraseña')
  await expect(clave).toHaveAccessibleDescription('8 caracteres o más, con al menos un número.')
  for (const debil of ['corta1', 'sin-numeros']) {
    await clave.fill(debil)
    await page.getByRole('button', { name: 'Crear cuenta' }).click()
    expect(await clave.evaluate((campo) => campo.validity.valid), debil).toBe(false)
  }
  expect(enviados).toEqual([])
})

/** Abre «Mi cuenta» de alguien que compró sin registrarse. */
async function comoVisita(page) {
  await simularApi(page)
  await entrar(page, VISITA)
  await page.route('**/api/orders**', (route) => route.fulfill({ json: { data: [], meta: { current_page: 1, last_page: 1 } } }))
  await page.goto('/mi-cuenta')
  await expect(page.getByRole('heading', { level: 1, name: 'Tu compra' })).toBeVisible()
  await expect(page.getByText('visita.invalid')).toHaveCount(0)
}

test('quien compró sin cuenta la guarda con sus datos', async ({ page }) => {
  await comoVisita(page)
  const enviados = []
  await page.route('**/api/cliente/visita', (route) => {
    enviados.push([route.request().method(), route.request().postDataJSON()])
    return route.fulfill({ json: { user: ANA } })
  })
  await page.getByRole('button', { name: 'Guardar mi cuenta' }).click()
  await expect(page.getByLabel('Nombre')).toBeFocused()
  await page.keyboard.type('Ana Prueba')
  await page.getByLabel('Correo').fill('ana@example.com')
  await page.getByLabel('Contraseña').fill('prueba-123')
  await page.getByRole('button', { name: 'Guardar con estos datos' }).click()

  await expect(page.getByRole('dialog', { name: 'Cuenta guardada' })).toBeVisible()
  expect(enviados).toEqual([['PUT', { name: 'Ana Prueba', email: 'ana@example.com', password: 'prueba-123' }]])
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Ana' })).toBeVisible()
  await expect(page.getByLabel('Contraseña actual')).toBeVisible()
})

test('a quien compró sin cuenta se le avisa antes de salir', async ({ page }) => {
  await comoVisita(page)
  let salidas = 0
  await page.route('**/api/logout', (route) => {
    salidas += 1
    return route.fulfill({ json: { message: 'Sesión cerrada con éxito' } })
  })
  const salir = page.getByRole('button', { name: 'Cerrar sesión' })
  await salir.click()
  await expect(page.getByRole('dialog', { name: '¿Salir sin guardar tu cuenta?' })).toBeVisible()
  await page.getByRole('button', { name: 'Volver', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(salidas).toBe(0)

  await salir.click()
  await page.getByRole('button', { name: 'Salir igual' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tu cuenta' })).toBeVisible()
  expect(salidas).toBe(1)
})

test('lo que rechaza el servidor se explica en español', async ({ page }) => {
  const enIngles = 'The email has already been taken.'
  await registrarse(page, { status: 422, json: { message: enIngles, errors: { email: [enIngles] } } })

  await expect(page.getByRole('dialog')).toContainText('Ese correo ya tiene una cuenta')
  await expect(page.getByText(enIngles)).toHaveCount(0)
})

test('si el servidor manda una página de error, el aviso se entiende', async ({ page }) => {
  await registrarse(page, { status: 502, contentType: 'text/html', body: '<html><body>Bad Gateway</body></html>' })

  await expect(page.getByRole('dialog')).toContainText('El servidor no respondió bien. Inténtalo de nuevo en unos segundos.')
})

test('con demasiados intentos seguidos se pide esperar', async ({ page }) => {
  await simularApi(page, { productos: { 'producto-1': producto(1) } })
  await page.route('**/api/cart/items', (route) => route.fulfill({ status: 429, json: { message: 'Too Many Attempts.' } }))
  await page.goto('/producto/producto-1')
  await page.getByRole('button', { name: 'Añadir a la bolsa' }).first().click()

  await expect(page.getByRole('dialog', { name: 'No se pudo agregar' })).toContainText('Espera un minuto y prueba otra vez.')
})
