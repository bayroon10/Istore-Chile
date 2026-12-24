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

test('al entrar, el servidor recibe la bolsa de la visita y no queda ninguna clave guardada', async ({ page }) => {
  await simularApi(page, conProducto)
  // Lo que dejaba guardado la versión anterior de la tienda.
  await page.addInitScript(() => localStorage.setItem('token_istore', '1|clave-vieja'))
  let visita
  await page.route('**/api/cliente/login', (route) => {
    visita = route.request().headers()['x-session-id']
    return route.fulfill({ json: { user: ANA } })
  })
  await page.route('**/api/orders**', (route) => route.fulfill({ json: { data: [], meta: { current_page: 1, last_page: 1 } } }))
  await page.goto('/producto/producto-1')
  await agregar(page)
  await expect(bolsa(page).getByText('Producto 1')).toBeVisible()
  const codigo = await page.evaluate(() => localStorage.getItem('istore_session_id'))

  await page.goto('/mi-cuenta')
  await page.getByLabel('Correo').fill('ana@example.com')
  await page.getByLabel('Contraseña').fill('prueba-123')
  await page.getByRole('button', { name: 'Entrar' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Ana' })).toBeVisible()
  expect(visita).toBe(codigo)
  const guardado = await page.evaluate(() => [localStorage.getItem('istore_session_id'), localStorage.getItem('token_istore')])
  expect(guardado[0]).not.toBe(codigo)
  expect(guardado[1]).toBeNull()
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
