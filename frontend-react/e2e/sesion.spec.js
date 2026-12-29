import { expect, test } from '@playwright/test'
import { ANA, entrar, producto, simularApi } from './api-simulada'

const conProducto = { productos: { 'producto-1': producto(1) } }
const agregar = (page) => page.getByRole('button', { name: 'Añadir a la bolsa' }).first().click()
const bolsa = (page) => page.getByRole('dialog', { name: 'Bolsa de compras' })
const aviso = (page, name) => page.getByRole('dialog', { name })
const lleva = (cuantos) => ({ json: { data: { items: [], total_items: cuantos, total_price: 10000 * cuantos } } })

/** Anota las peticiones a la API y a la sesión, como «POST /api/cart/items». */
function anotar(page) {
  const pedidas = []
  page.on('request', (peticion) => {
    const { pathname } = new URL(peticion.url())
    if (/^\/(api|sanctum)\//.test(pathname)) pedidas.push(`${peticion.method()} ${pathname}`)
  })
  return pedidas
}

test('quien solo mira no abre una sesión, y agregar a la bolsa es una sola petición', async ({ page }) => {
  await simularApi(page, conProducto)
  await page.context().clearCookies()
  const pedidas = anotar(page)

  await page.goto('/producto/producto-1')
  await expect(page.getByRole('heading', { level: 1, name: 'Producto 1' })).toBeVisible()
  await agregar(page)
  await expect(bolsa(page).getByText('Producto 1')).toBeVisible()

  expect(pedidas.filter((una) => /sanctum|perfil|cart/.test(una))).toEqual(['POST /api/cart/items'])
})

test('mientras busca tu cuenta no muestra el formulario para entrar', async ({ page }) => {
  await simularApi(page)
  await entrar(page)
  let responder
  const espera = new Promise((listo) => { responder = listo })
  await page.route('**/api/cliente/perfil', async (route) => {
    await espera
    return route.fulfill({ json: { user: ANA } })
  })
  await page.route('**/api/orders**', (route) => route.fulfill({ json: { data: [], meta: { current_page: 1, last_page: 1 } } }))
  await page.goto('/mi-cuenta')

  await expect(page.getByText('Buscando tu cuenta...')).toBeVisible()
  await expect(page.getByLabel('Contraseña')).toHaveCount(0)
  responder()
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Ana' })).toBeVisible()
})

test('al entrar y salir, la otra pestaña consulta el perfil sin repetir el aviso', async ({ page, context }) => {
  const otra = await context.newPage()
  let persona = ANA
  let consultas = 0
  const pedidos = []
  for (const pestana of [page, otra]) {
    await simularApi(pestana)
    await pestana.route('**/api/cliente/perfil', (route) => {
      consultas += 1
      return persona ? route.fulfill({ json: { user: persona } }) : route.fulfill({ status: 401, json: {} })
    })
    await pestana.route('**/api/orders?*', (route) => {
      if (pestana === page) pedidos.push(persona.id)
      return route.fulfill({ json: { data: [] } })
    })
  }
  await page.goto('/mi-cuenta')
  await expect(page.getByText('Aún no realizas ningún pedido.')).toBeVisible()
  persona = null
  await otra.goto('/mi-cuenta')
  await otra.route('**/api/cliente/login', (route) => {
    persona = { ...ANA, id: 9, name: 'Camila', email: 'camila@example.com' }
    return route.fulfill({ json: { user: persona } })
  })
  await otra.getByLabel('Correo').fill('camila@example.com')
  await otra.getByLabel('Contraseña').fill('prueba-123')
  await otra.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Hola, Camila' })).toBeVisible()
  await expect(page.getByText('Aún no realizas ningún pedido.')).toBeVisible()
  expect(pedidos).toEqual([7, 9])

  await otra.route('**/api/logout', (route) => {
    persona = null
    return route.fulfill({ status: 204 })
  })
  await otra.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tu cuenta' })).toBeVisible()
  await page.waitForTimeout(300)
  expect(consultas).toBe(4)
})

test('quien prefiere pagar con su cuenta entra una vez y vuelve al pago', async ({ page, context }) => {
  await simularApi(page, conProducto)
  const otra = await context.newPage()
  await simularApi(otra)
  await otra.goto('/mi-cuenta')
  await expect(otra.getByLabel('Contraseña')).toBeVisible()
  await entrar(otra)
  await otra.route('**/api/orders?*', (route) => route.fulfill({ json: { data: [] } }))
  // Lo que dejaba guardado la versión anterior de la tienda.
  await page.addInitScript(() => localStorage.setItem('token_istore', '1|clave-vieja'))
  let visita
  await page.route('**/api/cliente/registro', (route) => {
    visita = route.request().headers()['x-session-id']
    return route.fulfill({ status: 201, json: { user: ANA } })
  })
  await page.goto('/producto/producto-1')
  await agregar(page)
  const codigo = await page.evaluate(() => localStorage.getItem('istore_session_id'))
  await bolsa(page).getByRole('button', { name: 'Pagar ahora' }).click()

  await page.getByRole('link', { name: 'Ya tengo cuenta' }).click()
  await expect(page).toHaveURL('/mi-cuenta?volver=pago')
  await expect(page.getByText('Entra y seguimos con tu compra.')).toBeVisible()
  await page.getByRole('link', { name: 'Prefiero pagar sin cuenta' }).click()
  await page.getByRole('link', { name: 'Ya tengo cuenta' }).click()
  await page.getByRole('button', { name: 'Registrar' }).click()
  await page.getByLabel('Nombre').fill('Ana Prueba')
  await page.getByLabel('Correo').fill('ana@example.com')
  await page.getByLabel('Contraseña').fill('prueba-123')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()

  await expect(otra.getByRole('heading', { name: 'Hola, Ana' })).toBeVisible()
  await expect(page).toHaveURL('/tienda?checkout=true')
  await expect(page.getByLabel('Nombre completo')).toHaveValue('Ana Prueba')
  await expect(page.getByRole('dialog', { name: 'Checkout Seguro' }).getByLabel('Correo')).toHaveValue('ana@example.com')
  // El servidor junta la bolsa con ese código. En el navegador no queda ninguna clave de la cuenta.
  expect(visita).toBe(codigo)
  expect(await page.evaluate(() => [localStorage.getItem('token_istore'), localStorage.getItem('istore_session_id')])).not.toContain(codigo)
  expect(await page.evaluate(() => localStorage.getItem('token_istore'))).toBeNull()
})

test('si la sesión se cerró mientras compraba, lo dice y pide entrar de nuevo', async ({ page }) => {
  await simularApi(page)
  await entrar(page)
  await page.route('**/api/cart', (route) => route.fulfill(lleva(1)))
  await page.route('**/api/orders/checkout', (route) => route.fulfill({ status: 401, json: { message: 'No estás autenticado.' } }))
  await page.route('https://js.stripe.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: 'window.Stripe = () => ({ elements: () => ({ create: () => ({ mount() {}, destroy() {}, update() {}, on() {}, off() {} }), getElement: () => ({}), update() {} }), createToken() {}, createPaymentMethod() {}, confirmCardPayment() {} })' }))
  await page.goto('/tienda?checkout=true')
  for (const [campo, valor] of Object.entries({ telefono: '912345678', direccion: 'Calle 1', ciudad: 'Santiago' })) await page.locator(`[name="${campo}"]`).fill(valor)
  await page.getByRole('button', { name: /confirmar/i }).click()

  await expect(aviso(page, 'No se pudo hacer el pedido')).toContainText('Tu sesión se cerró. Entra de nuevo a tu cuenta para continuar.')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page).toHaveURL('/mi-cuenta?volver=pago')
})

test('si el servidor olvidó la sesión, la tienda pide otra y el cambio se hace igual', async ({ page }) => {
  await simularApi(page, conProducto)
  await page.route('**/sanctum/csrf-cookie', (route) => route.fulfill({ status: 204, headers: { 'set-cookie': 'XSRF-TOKEN=nueva; Path=/' } }))
  const claves = []
  await page.route('**/api/cart/items', (route) => {
    claves.push(route.request().headers()['x-xsrf-token'])
    return claves.length === 1 ? route.fulfill({ status: 419, json: { message: 'CSRF token mismatch.' } }) : route.fallback()
  })
  await page.goto('/producto/producto-1')
  await agregar(page)

  await expect(bolsa(page).getByText('Producto 1')).toBeVisible()
  expect(claves).toEqual(['prueba', 'nueva'])
})

test('si no se pudo cerrar la sesión, la tienda no dice que se cerró', async ({ page }) => {
  await simularApi(page)
  await entrar(page)
  await page.route('**/api/orders**', (route) => route.fulfill({ json: { data: [], meta: { current_page: 1, last_page: 1 } } }))
  let responde = false
  await page.route('**/api/logout', (route) => (responde ? route.fulfill({ json: { message: 'Sesión cerrada con éxito' } }) : route.abort()))
  await page.goto('/mi-cuenta')
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()

  await expect(aviso(page, 'Tu sesión sigue abierta')).toBeVisible()
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Ana' })).toBeVisible()

  responde = true
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tu cuenta' })).toBeVisible()
})

test('si la bolsa no carga, no dice que está vacía y se puede reintentar', async ({ page }) => {
  await simularApi(page)
  let despierto = false
  await page.route('**/api/cart', (route) => (despierto ? route.fallback() : route.fulfill({ status: 502, body: 'Bad Gateway' })))
  await page.goto('/')
  await page.getByRole('button', { name: /bolsa/i }).first().click()

  await expect(bolsa(page).getByRole('alert')).toHaveText('No pudimos cargar tu bolsa. El servidor puede estar despertando.')
  await expect(bolsa(page).getByText('Tu bolsa está vacía.')).toHaveCount(0)
  despierto = true
  await bolsa(page).getByRole('button', { name: 'Reintentar' }).click()
  await expect(bolsa(page).getByText('Tu bolsa está vacía.')).toBeVisible()
})

test('una respuesta atrasada no borra lo que se acaba de agregar', async ({ page }) => {
  await simularApi(page, conProducto)
  let soltar
  const espera = new Promise((listo) => { soltar = listo })
  await page.route('**/api/cart', async (route) => {
    await espera
    await route.fulfill(lleva(0))
  })
  await page.goto('/producto/producto-1')
  await agregar(page)
  await expect(bolsa(page).getByRole('heading', { name: 'Tu bolsa (1)' })).toBeVisible()

  const atrasada = page.waitForResponse('**/api/cart')
  soltar()
  await atrasada
  await expect(bolsa(page).getByRole('heading', { name: 'Tu bolsa (1)' })).toBeVisible()
})
