import { expect, test } from '@playwright/test'
import { opinion, producto, resumenDe, simularApi } from './api-simulada'

const AHORA = '2026-12-23T12:00:00Z'
const OCHO = [5, 4, 5, 3, 4, 5, 4, 3].map((rating, i) => opinion(i + 1, { rating }))

const entrar = (page, role = 'customer') => page.route('**/api/cliente/perfil', (route) => route.fulfill({ json: { user: { name: 'Ana Prueba', email: 'ana@example.com', role } } }))

/**
 * Un producto con sus opiniones. Con `compro` hay una sesión abierta: true si esa persona lo compró. `mia` es su opinión.
 * `rechazo` es lo que contesta el servidor al enviarla. Devuelve lo que se le mandó.
 */
async function abrirProducto(page, { publicadas = [], compro, mia = null, rechazo, ancla = '' } = {}) {
  const enviadas = []
  const opiniones = { 'producto-1': publicadas }
  const productos = { get 'producto-1'() { return producto(1, resumenDe(publicadas)) } }
  await simularApi(page, { productos, opiniones })
  if (compro !== undefined) {
    await entrar(page)
    await page.route('**/api/products/producto-1/review', (route) => {
      const metodo = route.request().method()
      if (metodo === 'GET') return route.fulfill({ json: { can_review: compro, data: mia } })
      enviadas.push(metodo === 'PUT' ? route.request().postDataJSON() : metodo)
      if (rechazo) return route.fulfill(rechazo)
      // Lo que cambia deja de estar publicado hasta que la tienda lo revise.
      const publicada = publicadas.findIndex(({ id }) => id === mia?.id)
      if (publicada >= 0) publicadas.splice(publicada, 1)
      mia = metodo === 'PUT' ? opinion(90, { ...route.request().postDataJSON(), author: 'Ana', is_approved: false, updated_at: AHORA }) : null
      return mia ? route.fulfill({ json: { data: mia } }) : route.fulfill({ status: 204 })
    })
  }
  await page.goto(`/producto/producto-1${ancla}`)
  return enviadas
}

const muro = (page) => page.getByRole('region', { name: 'Dice la calle' })
const papeles = (page) => muro(page).getByRole('listitem')

test('sin opiniones lo dice, y explica cómo dejar la primera', async ({ page }) => {
  await abrirProducto(page)

  await expect(muro(page).getByText('Preferimos un muro vacío antes que opiniones inventadas.')).toBeVisible()
  await expect(page.getByRole('link', { name: /opini/ })).toHaveCount(0)
  await expect(muro(page).getByRole('heading', { name: 'Se busca' })).toBeVisible()
  await expect(muro(page).getByText('4242 4242 4242 4242').first()).toBeVisible()
  await expect(muro(page).getByRole('radio')).toHaveCount(0)

  await muro(page).getByRole('link', { name: 'Ya lo compré, quiero opinar' }).click()
  await expect(page).toHaveURL('/mi-cuenta')
})

test('muestra el promedio y las opiniones, y al traer más no repite ninguna', async ({ page }) => {
  const publicadas = [...OCHO]
  await abrirProducto(page, { publicadas })

  await page.getByRole('link', { name: 'Nota: 4,1 de 5 (8 opiniones)' }).click()
  await expect(page).toHaveURL(/#opiniones$/)
  await expect(muro(page).getByRole('heading', { name: 'Dice la calle' })).toBeInViewport()
  await expect(muro(page).getByText('8 opiniones de quienes lo compraron')).toBeVisible()
  await expect(papeles(page)).toHaveCount(6)
  await expect(papeles(page).first()).toContainText('Camila, 17 de diciembre de 2026')

  // Alguien opina justo antes de pedir las que faltan: la última que ya se veía pasa a la segunda página.
  publicadas.unshift(opinion(9))
  await muro(page).getByRole('button', { name: 'Ver más (2)' }).click()
  await expect(papeles(page)).toHaveCount(8)
  await expect(papeles(page).filter({ hasText: 'Opinión número 6.' })).toHaveCount(1)
  await expect(papeles(page).filter({ hasText: 'Opinión número 7.' })).toBeFocused()
  await expect(muro(page).getByRole('button', { name: /Ver más/ })).toHaveCount(0)
})

test('mientras el servidor no responde, no afirma que nadie ha opinado', async ({ page }) => {
  await simularApi(page)
  await page.route('**/api/products/sony-wh-1000xm5-sony1', () => {})
  await page.goto('/producto/sony-wh-1000xm5-sony1')
  await expect(muro(page).getByText('Buscando opiniones…')).toBeVisible()
  await expect(muro(page).getByText(/Todavía nada/)).toHaveCount(0)
})

test('si las opiniones no cargan, el resto de la página sigue y se puede reintentar', async ({ page }) => {
  await simularApi(page, { productos: { 'producto-1': producto(1, resumenDe(OCHO)) }, opiniones: { 'producto-1': OCHO } })
  await page.route('**/api/products/producto-1/reviews', (route) => route.fulfill({ status: 500, json: {} }), { times: 1 })
  await page.goto('/producto/producto-1')
  await expect(muro(page).getByRole('alert')).toContainText('No pudimos cargar las opiniones.')
  await expect(page.getByRole('heading', { name: 'Producto 1', level: 1 })).toBeVisible()
  await muro(page).getByRole('button', { name: 'Reintentar' }).click()
  await expect(papeles(page)).toHaveCount(6)
})

test('quien compró elige su nota, la envía, la cambia y la borra', async ({ page }) => {
  const enviadas = await abrirProducto(page, { compro: true })
  const texto = page.getByRole('textbox', { name: 'Lo bueno y lo malo' })

  await expect(muro(page).getByRole('radio')).toHaveCount(5)
  await expect(texto).toHaveCount(0)
  await muro(page).getByRole('radio', { name: '4 Muy bueno' }).check()
  await texto.fill('Suena bien, pero aprieta.')
  await page.getByRole('button', { name: 'Enviar opinión' }).click()

  await expect(muro(page).getByRole('heading', { name: 'Tu opinión' })).toBeFocused()
  await expect(muro(page).getByText('En revisión')).toBeVisible()
  await expect(muro(page).getByRole('img', { name: 'Nota: 4 de 5' })).toBeVisible()
  // Nadie más la ve todavía.
  await expect(muro(page).getByText('Preferimos un muro vacío antes que opiniones inventadas.')).toBeVisible()

  await muro(page).getByRole('button', { name: 'Cambiar' }).click()
  await expect(texto).toHaveValue('Suena bien, pero aprieta.')
  await muro(page).getByRole('radio', { name: '2 Más o menos' }).check()
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(muro(page).getByRole('img', { name: 'Nota: 2 de 5' })).toBeVisible()

  await muro(page).getByRole('button', { name: 'Borrar' }).click()
  await page.getByRole('button', { name: 'Sí, borrar' }).click()
  await expect(muro(page).getByRole('radio', { checked: true })).toHaveCount(0)
  await expect(muro(page).getByRole('heading', { name: '¿Cómo te salió?' })).toBeVisible()
  expect(enviadas).toEqual([
    { rating: 4, comment: 'Suena bien, pero aprieta.' },
    { rating: 2, comment: 'Suena bien, pero aprieta.' },
    'DELETE',
  ])
})

test('la nota se puede elegir con el teclado', async ({ page }) => {
  await abrirProducto(page, { compro: true })
  await muro(page).getByRole('radio', { name: '1 Malo' }).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(muro(page).getByRole('radio', { name: '3 Bueno' })).toBeChecked()
  await expect(muro(page).getByRole('radio', { name: '3 Bueno' })).toBeFocused()
})

test('si el servidor la rechaza, dice por qué y no pierde lo escrito', async ({ page }) => {
  await abrirProducto(page, { compro: true, rechazo: { status: 429, json: {} } })
  await muro(page).getByRole('radio', { name: '5 Bacán' }).check()
  await page.getByRole('textbox', { name: 'Lo bueno y lo malo' }).fill('Me encantó.')
  await page.getByRole('button', { name: 'Enviar opinión' }).click()
  await expect(muro(page).getByRole('alert')).not.toBeEmpty()
  await expect(page.getByRole('textbox', { name: 'Lo bueno y lo malo' })).toHaveValue('Me encantó.')
  await expect(page.getByRole('button', { name: 'Enviar opinión' })).toBeEnabled()
})

test('quien no lo compró no puede opinar', async ({ page }) => {
  await abrirProducto(page, { compro: false })
  await expect(muro(page).getByRole('heading', { name: 'Se busca' })).toBeVisible()
  await expect(muro(page).getByRole('radio')).toHaveCount(0)
  await expect(muro(page).getByRole('link', { name: /Ya lo compré/ })).toHaveCount(0)
})

test('al cambiar una opinión publicada, sale del muro y el promedio se actualiza', async ({ page }) => {
  const mia = opinion(3, { rating: 1, comment: 'Se me rompió.', author: 'Ana' })
  await abrirProducto(page, { publicadas: [opinion(1), opinion(2), mia], compro: true, mia })
  await expect(muro(page).getByText('3 opiniones de quienes lo compraron')).toBeVisible()
  await expect(muro(page).getByText('Publicada', { exact: true })).toBeVisible()

  await muro(page).getByRole('button', { name: 'Cambiar' }).click()
  await muro(page).getByRole('radio', { name: '3 Bueno' }).check()
  await page.getByRole('button', { name: 'Guardar cambios' }).click()

  await expect(muro(page).getByText('2 opiniones de quienes lo compraron')).toBeVisible()
  await expect(muro(page).getByRole('img', { name: 'Nota: 5 de 5' }).first()).toBeVisible()
  await expect(papeles(page).filter({ hasText: 'Se me rompió.' })).toHaveCount(0)
})

test('desde un pedido pagado se llega al cartel de cada producto', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await abrirProducto(page, { publicadas: OCHO, compro: true })
  const item = (id, extra) => ({ id, product_id: id, product_name: `Producto ${id}`, product_price: 10000, product_image: null, quantity: 1, subtotal: 10000, product_slug: `producto-${id}`, my_rating: null, ...extra })
  const pedido = (id, status, items) => ({ id, order_number: `IST-${id}`, status, status_label: status, shipping: {}, total: 10000, pay_until: null, items, created_at: AHORA })
  await page.route(/\/api\/orders(\?.*)?$/, (route) => route.fulfill({ json: { data: [
    pedido(1, 'paid', [item(1), item(2, { my_rating: 4 }), item(3, { product_slug: null })]),
    pedido(2, 'cancelled', [item(4)]),
  ], meta: { current_page: 1, last_page: 1 } } }))
  await page.goto('/mi-cuenta')

  // El producto 3 ya no está en la tienda y el pedido del 4 se canceló: de esos no se opina.
  await expect(page.getByRole('link', { name: /^Opinar|opinión de/ })).toHaveCount(2)
  await expect(page.getByRole('link', { name: 'Nota: 4 de 5 Tu opinión de Producto 2' })).toHaveAttribute('href', '/producto/producto-2#opinar')

  // Las opiniones de los demás van antes del cartel y llegan después: igual se llega a él.
  await page.getByRole('link', { name: 'Opinar de Producto 1' }).click()
  await expect(papeles(page)).toHaveCount(6)
  await expect(muro(page).getByRole('heading', { name: '¿Cómo te salió?' })).toBeInViewport()
})

test('en el catálogo la nota aparece solo en lo que ya tiene opiniones', async ({ page }) => {
  await simularApi(page)
  await page.route(/\/api\/products\?/, (route) => route.fulfill({ json: { data: [producto(1, { rating_avg: 3.67, reviews_count: 3 }), producto(2)], meta: { current_page: 1, last_page: 1 } } }))
  await page.goto('/')
  await expect(page.getByRole('article').filter({ hasText: 'Producto 1' }).getByText('(3 opiniones)')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Nota: 3,7 de 5' })).toHaveCount(1)
})

// ── PANEL ──────────────────────────────────────────────────────────

const conCompra = (id, extra = {}) => opinion(id, { product: producto(id), order_number: `IST-00${id}`, is_approved: false, ...extra })

/** El panel de opiniones. Cada cambio deja otra fecha, como en el servidor. */
async function abrirPanel(page, opiniones, alCambiar) {
  await simularApi(page)
  await entrar(page, 'admin')
  const enviadas = []
  await page.route('**/api/admin/reviews**', (route) => {
    const peticion = route.request()
    const url = new URL(peticion.url())
    const id = Number(url.pathname.split('/')[4])
    if (peticion.method() === 'GET') {
      const data = opiniones.filter(({ is_approved: publicada }) => url.searchParams.get('status') !== 'pending' || !publicada)
      return route.fulfill({ json: { data, meta: { current_page: 1, last_page: 1, total: data.length } } })
    }
    enviadas.push({ metodo: peticion.method(), id, ...(peticion.method() === 'PUT' && peticion.postDataJSON()) })
    const respuesta = alCambiar?.(opiniones)
    if (respuesta) return route.fulfill(respuesta)
    const i = opiniones.findIndex((o) => o.id === id)
    if (peticion.method() === 'DELETE') { opiniones.splice(i, 1); return route.fulfill({ status: 204 }) }
    opiniones[i] = { ...opiniones[i], is_approved: peticion.postDataJSON().is_approved, updated_at: `2026-12-23T12:00:0${enviadas.length}Z` }
    return route.fulfill({ json: { data: opiniones[i] } })
  })
  await page.goto('/admin/opiniones')
  return enviadas
}

test('en el panel se publica una opinión y se puede deshacer', async ({ page }) => {
  const enviadas = await abrirPanel(page, [
    conCompra(2, { author: 'Leo', updated_at: '2026-12-20T10:00:00Z' }),
    conCompra(1, { author: 'Ana', updated_at: '2026-12-19T10:00:00Z' }),
    conCompra(3, { is_approved: true }),
  ])
  const menu = page.getByRole('navigation', { name: 'Administración' })
  const lista = page.getByRole('list', { name: 'Opiniones' }).getByRole('article')
  await expect(menu.getByRole('link', { name: 'Opiniones 2 por revisar' })).toBeVisible()

  // Primero la que lleva más tiempo esperando, con la compra que la respalda.
  await expect(lista).toHaveCount(2)
  await expect(lista.first()).toContainText('Ana')
  await expect(lista.first().getByRole('link', { name: 'Pedido IST-001' })).toHaveAttribute('href', '/admin/pedidos?pedido=IST-001')

  await page.getByRole('button', { name: 'Publicar la opinión de Ana' }).click()
  await expect(page.getByRole('status')).toContainText('Ya está en la tienda')
  await expect(lista).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Publicadas (2)' })).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Opiniones 1 por revisar' })).toBeVisible()

  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(lista).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Deshacer' })).toHaveCount(0)
  // Cada cambio lleva la fecha de la versión que se estaba viendo.
  expect(enviadas).toEqual([
    { metodo: 'PUT', id: 1, is_approved: true, updated_at: '2026-12-19T10:00:00Z' },
    { metodo: 'PUT', id: 1, is_approved: false, updated_at: '2026-12-23T12:00:01Z' },
  ])
})

test('en el panel, borrar pide confirmación', async ({ page }) => {
  const enviadas = await abrirPanel(page, [conCompra(1, { author: 'Ana' })])
  await page.getByRole('button', { name: 'Borrar la opinión de Ana' }).click()
  await page.getByRole('button', { name: 'Volver', exact: true }).click()
  expect(enviadas).toEqual([])

  await page.getByRole('button', { name: 'Borrar la opinión de Ana' }).click()
  await page.getByRole('button', { name: 'Sí, borrar' }).click()
  await expect(page.getByText('Todo revisado')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Opiniones', exact: true })).toBeVisible()
  expect(enviadas).toEqual([{ metodo: 'DELETE', id: 1 }])
})

test('si la opinión cambió mientras se leía, no se publica y se ve la nueva', async ({ page }) => {
  await abrirPanel(page, [conCompra(1, { comment: 'Muy bueno.' })], (opiniones) => {
    opiniones[0] = { ...opiniones[0], comment: 'Otra cosa.', updated_at: AHORA }
    return { status: 409, json: { error: 'Esta opinión cambió mientras la leías. Recarga la página para ver cómo quedó.' } }
  })
  await page.getByRole('button', { name: /^Publicar/ }).click()
  await expect(page.getByRole('status')).toContainText('Ahora la ves como quedó.')
  await expect(page.getByRole('article')).toContainText('Otra cosa.')
  await expect(page.getByRole('button', { name: 'Por revisar (1)' })).toBeVisible()
})
