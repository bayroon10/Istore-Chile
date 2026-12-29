import { Buffer } from 'node:buffer'
import { expect, test } from '@playwright/test'
import { producto, simularApi } from './api-simulada'

const HACE = (horas) => new Date(Date.now() - horas * 3_600_000).toISOString()
const NOMBRES = { pending: 'Pendiente', paid: 'Pagado', processing: 'En preparación', shipped: 'Enviado', delivered: 'Entregado', cancelled: 'Cancelado' }

const pedido = (id, status, nombre, horas) => ({
  id,
  order_number: `IST-20270101-000${id}`,
  status,
  status_label: NOMBRES[status],
  shipping: { name: nombre, phone: '900000000', street: 'Calle Falsa 123', city: 'Temuco', region: 'La Araucanía', method: 'Starken' },
  total: 103990,
  items: [{ id: id * 10, product_id: 1, product_name: 'Producto 1', product_price: 50000, product_image: null, quantity: 2, subtotal: 100000 }],
  customer: { id: 1, name: nombre, email: 'cliente@example.com' },
  created_at: HACE(horas),
  refundable: ['paid', 'processing', 'shipped', 'delivered'].includes(status),
  refunded_at: null,
})

const SEMANA = ['Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab', 'Dom'].map((dia, i) => ({ dia, fecha: `0${i + 1}/01`, ingresos: i === 2 ? 500000 : i === 4 ? 250000 : 0 }))

/** La administración con datos simulados. `envios` guarda lo que el panel manda al servidor. */
async function abrirTerminal(page, ruta = '/admin', { fallarStock = false, temas } = {}) {
  await simularApi(page)
  const envios = []
  const pedidos = [pedido(4, 'shipped', 'Diego Ficticio', 2), pedido(3, 'paid', 'Camila Prueba', 5), pedido(2, 'paid', 'Benjamín Test', 50), pedido(1, 'cancelled', 'Sofía Muestra', 90)]
  const productos = Array.from({ length: 130 }, (_, i) => producto(i + 1, { stock: i < 2 ? i * 3 : 10, primary_image_url: null }))

  await page.route('**/api/**', async (route) => {
    const peticion = route.request()
    const url = new URL(peticion.url())
    const metodo = peticion.method()
    const camino = url.pathname.replace('/api', '')
    if (metodo !== 'GET' && /^\/(products|admin)/.test(camino)) {
      envios.push({ metodo, camino, tipo: peticion.headers()['content-type'] ?? '', token: peticion.headers()['x-xsrf-token'], cuerpo: peticion.postDataBuffer()?.toString('utf8') ?? '' })
    }

    if (camino === '/cliente/perfil') return route.fulfill({ json: { user: { name: 'Admin', role: 'admin' } } })
    if (camino === '/estadisticas') return route.fulfill({ json: { kpis: { total_revenue: 415960, total_orders: 3 } } })
    if (camino === '/admin/stats/sales-trend') return route.fulfill({ json: SEMANA })
    if (camino === '/admin/stats/santi') return temas ? route.fulfill({ json: { data: temas } }) : route.fulfill({ status: 404, json: { message: 'The route api/admin/stats/santi could not be found.' } })
    if (camino === '/admin/reviews') return route.fulfill({ json: { data: [], meta: { current_page: 1, last_page: 1, total: 0 } } })
    if (camino === '/admin/orders') return route.fulfill({ json: { data: pedidos, meta: { current_page: 1, last_page: 1 } } })
    if (/^\/admin\/orders\/\d+\/status$/.test(camino)) {
      const cual = pedidos.find(({ id }) => id === Number(camino.split('/')[3]))
      const { status } = peticion.postDataJSON()
      Object.assign(cual, { status, status_label: NOMBRES[status], refunded_at: status === 'cancelled' && cual.refundable ? HACE(0) : null })
      return route.fulfill({ json: { data: cual } })
    }
    if (camino === '/products' && metodo === 'GET') {
      // El servidor entrega 100 como máximo: el resto está en la segunda página.
      const [pagina, cuantos] = [Number(url.searchParams.get('page')), Number(url.searchParams.get('per_page'))]
      return route.fulfill({ json: { data: productos.slice((pagina - 1) * cuantos, pagina * cuantos), meta: { current_page: pagina, last_page: Math.ceil(productos.length / cuantos) } } })
    }
    if (camino === '/products') return route.fulfill({ status: 201, json: { data: producto(500, { name: 'Parlante nuevo', stock: 9, primary_image_url: null }) } })
    if (/^\/products\/\d+$/.test(camino)) {
      if (fallarStock) return route.fulfill({ status: 500, json: { message: 'Error' } })
      if (metodo === 'PUT') return route.fulfill({ json: { data: { stock: peticion.postDataJSON().stock } } })
      return route.fulfill({ json: { data: producto(Number(camino.split('/')[2]), { price: 7990, primary_image_url: null }) } })
    }
    return route.fallback()
  })

  await page.goto(ruta)
  return envios
}

test('el terminal muestra los pedidos en espera y cifras que vienen del servidor', async ({ page }) => {
  await abrirTerminal(page)

  // Primero lo pagado que lleva más tiempo; lo cancelado no sale.
  const filas = page.getByRole('table').getByRole('row')
  await expect(filas).toHaveCount(4)
  await expect(filas.nth(1)).toContainText('Benjamín Test')
  await expect(filas.nth(2)).toContainText('Camila Prueba')
  await expect(filas.nth(3)).toContainText('En camino')
  await expect(page.getByText('Sofía Muestra')).toHaveCount(0)

  const resumen = page.getByRole('list', { name: 'Resumen' })
  await expect(resumen).toContainText('$415.960vendidos en 3 pedidos')
  await expect(resumen).toContainText('2pedidos por despachar')
  await expect(resumen).toContainText('1.283 unidades')

  const semana = page.getByRole('region', { name: 'La semana' })
  await expect(semana).toContainText('$750.000')
  await expect(semana.getByRole('listitem').filter({ hasText: 'Mié' })).toContainText('$500.000')
  await expect(semana.getByText('Sin ventas')).toHaveCount(5)

  // Este servidor todavía no cuenta las preguntas: esa parte no aparece y el resto sigue igual.
  await expect(page.getByRole('region', { name: 'Le preguntan a Santi' })).toHaveCount(0)

  // El botón de Santi taparía los controles de las tablas.
  await expect(page.getByRole('button', { name: 'Preguntarle a Santi' })).toHaveCount(0)
})

test('el terminal cuenta qué le preguntan a Santi y qué buscan que no hay', async ({ page }) => {
  await abrirTerminal(page, '/admin', { temas: [
    { topic: 'Audífonos', answered: 7, not_found: 1, failed: 2 },
    { topic: 'Celulares', answered: 0, not_found: 5, failed: 0 },
  ] })

  const seccion = page.getByRole('region', { name: 'Le preguntan a Santi' })
  await expect(seccion).toContainText('15 preguntas en 30 días. En 2 la IA no contestó')
  await expect(seccion.getByRole('list', { name: 'Temas' }).getByRole('listitem')).toHaveText(['Audífonos10', 'Celulares5'])
  await expect(seccion.getByRole('list', { name: 'Lo que buscaron y no hay' }).getByRole('listitem')).toHaveText(['Celulares5 veces', 'Audífonos1 vez'])
})

test('desde el tablero se llega al pedido, con sus productos', async ({ page }) => {
  await abrirTerminal(page)
  await page.getByRole('link', { name: /^Benjamín Test/ }).click()

  const boletos = page.getByRole('list', { name: 'Pedidos' }).getByRole('article')
  await expect(boletos).toHaveCount(1)
  await expect(boletos).toContainText('Producto 1')
  await expect(boletos).toContainText('2 unidades')
  await expect(boletos).toContainText('$100.000')
  await expect(page.locator('main')).not.toContainText('NaN')
})

test('un pedido avanza a la parada siguiente y se puede deshacer', async ({ page }) => {
  const envios = await abrirTerminal(page, '/admin/pedidos')
  const boletos = page.getByRole('list', { name: 'Pedidos' }).getByRole('article')
  await expect(boletos).toHaveCount(2)

  await boletos.first().getByRole('button', { name: 'Empezar a preparar' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Benjamín Test: Preparando' })).toBeVisible()
  await expect(boletos.first().getByRole('button', { name: 'Despachar' })).toBeVisible()

  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(boletos.first().getByRole('button', { name: 'Empezar a preparar' })).toBeVisible()
  expect(envios.map(({ camino, cuerpo }) => [camino, JSON.parse(cuerpo).status])).toEqual([
    ['/admin/orders/2/status', 'processing'],
    ['/admin/orders/2/status', 'paid'],
  ])
})

test('cancelar un pedido pagado devuelve la plata: avisa antes y no se puede deshacer', async ({ page }) => {
  const envios = await abrirTerminal(page, '/admin/pedidos')
  const boleto = page.getByRole('list', { name: 'Pedidos' }).getByRole('article').filter({ hasText: 'Camila Prueba' })
  const estado = boleto.getByRole('combobox')

  await estado.selectOption('Cancelado')
  await expect(page.getByRole('dialog', { name: '¿Cancelar y devolver el pago?' })).toContainText('$103.990 vuelven a la tarjeta de Camila Prueba. Esto no se puede deshacer.')
  await page.getByRole('button', { name: 'Volver', exact: true }).click()
  await expect(estado).toHaveValue('paid')
  expect(envios).toEqual([])

  await estado.selectOption('Cancelado')
  await page.getByRole('button', { name: 'Sí, devolver' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Camila Prueba: Cancelado. Devolviste $103.990' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Deshacer' })).toHaveCount(0)

  await page.getByRole('button', { name: /^Cancelados/ }).click()
  await expect(boleto).toContainText('Devolvimos $103.990 a la tarjeta')
  await expect(estado).toHaveCount(0)
})

test('el inventario trae todos los productos y se filtra', async ({ page }) => {
  await abrirTerminal(page, '/admin/inventario')
  const filas = page.getByRole('list', { name: 'Productos' }).getByRole('listitem')
  await expect(filas).toHaveCount(130)

  await page.getByRole('searchbox', { name: 'Buscar en el inventario' }).fill('producto 12')
  await expect(filas).toHaveCount(11)
  await page.getByRole('searchbox', { name: 'Buscar en el inventario' }).fill('')
  await page.getByRole('button', { name: 'Quedan pocos (2)' }).click()
  await expect(filas).toHaveCount(2)
})

test('varios toques al stock se guardan en un solo envío y la fila no se mueve', async ({ page }) => {
  const envios = await abrirTerminal(page, '/admin/inventario?quedan=pocos')
  const filas = page.getByRole('list', { name: 'Productos' }).getByRole('listitem')
  const agregar = filas.nth(1).getByRole('button', { name: 'Agregar una unidad' })
  await agregar.click()
  await agregar.click()
  await agregar.click()

  await expect(filas.nth(1).getByRole('status')).toHaveText('Guardado')
  expect(envios).toHaveLength(1)
  expect(envios[0]).toMatchObject({ metodo: 'PUT', camino: '/products/2', token: 'prueba' })
  expect(JSON.parse(envios[0].cuerpo)).toEqual({ stock: 6, stock_seen: 3 })
  // Con 6 unidades ya no «quedan pocas», pero la fila sigue ahí mientras la ajustas.
  await expect(filas).toHaveCount(2)
  await expect(filas.nth(1).getByRole('textbox')).toHaveValue('6')
})

test('el stock escrito justo antes de cambiar de página también se guarda', async ({ page }) => {
  const envios = await abrirTerminal(page, '/admin/inventario')
  await page.getByRole('textbox', { name: 'Unidades de Producto 3', exact: true }).fill('77')
  await page.getByRole('link', { name: 'Pedidos', exact: true }).click()
  await expect.poll(() => envios.map(({ camino, cuerpo }) => [camino, JSON.parse(cuerpo)])).toEqual([['/products/3', { stock: 77, stock_seen: 10 }]])
})

test('si se vuelve al stock inicial mientras se guarda, la corrección espera su turno', async ({ page }) => {
  await abrirTerminal(page, '/admin/inventario')
  const envios = []
  let soltar
  const espera = new Promise((listo) => { soltar = listo })
  await page.route('**/api/products/3', async (route) => {
    const cuerpo = route.request().postDataJSON()
    envios.push(cuerpo)
    if (envios.length === 1) await espera
    return route.fulfill({ json: { data: { stock: cuerpo.stock } } })
  })
  const fila = page.getByRole('group', { name: 'Stock de Producto 3', exact: true })
  const campo = fila.getByRole('textbox')
  await campo.fill('11')
  await expect.poll(() => envios.length).toBe(1)
  await campo.fill('12')
  await page.waitForTimeout(800)
  expect(envios).toHaveLength(1)
  await campo.fill('10')
  soltar()
  await expect.poll(() => envios).toEqual([{ stock: 11, stock_seen: 10 }, { stock: 10, stock_seen: 11 }])
  await expect(fila.getByRole('status')).toHaveText('Guardado')
  await expect(campo).toHaveValue('10')
})

const cambioStock = { error: 'El stock cambió mientras lo editabas: ahora hay 4 unidades.', code: 'STOCK_CHANGED', stock: 4 }

test('si cambió el stock, la fila muestra el nuevo y espera otra edición', async ({ page }) => {
  const envios = await abrirTerminal(page, '/admin/inventario')
  await page.route('**/api/products/3', (route) => route.fulfill({ status: 409, json: cambioStock }), { times: 1 })
  const fila = page.getByRole('group', { name: 'Stock de Producto 3', exact: true })
  await fila.getByRole('textbox').fill('6')
  await expect(fila.getByRole('status')).toHaveText('El stock cambió')
  await expect(fila.getByRole('textbox')).toHaveValue('4')
  await fila.getByRole('button', { name: 'Agregar una unidad' }).click()
  await expect(fila.getByRole('status')).toHaveText('Guardado')
  expect(envios.map(({ cuerpo }) => JSON.parse(cuerpo))).toEqual([{ stock: 5, stock_seen: 4 }])
})

test('si el stock no se guarda, lo dice y vuelve al número anterior', async ({ page }) => {
  await abrirTerminal(page, '/admin/inventario', { fallarStock: true })
  const fila = page.getByRole('group', { name: 'Stock de Producto 3', exact: true })
  await fila.getByRole('button', { name: 'Quitar una unidad' }).click()
  await expect(fila.getByRole('status')).toHaveText('No se guardó')
  await expect(fila.getByRole('textbox')).toHaveValue('10')
})

test('editar un producto manda solo lo que cambió, con el token de la sesión', async ({ page }) => {
  const envios = await abrirTerminal(page, '/admin/inventario')
  await page.getByRole('button', { name: 'Editar Producto 5', exact: true }).click()
  const ventana = page.getByRole('dialog', { name: 'Editar producto' })
  await expect(ventana.getByRole('textbox', { name: 'Nombre' })).toHaveValue('Producto 5')

  await ventana.getByLabel('Precio', { exact: true }).fill('7990')
  await ventana.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('«Producto 5» quedó actualizado.')).toBeVisible()
  await expect(ventana).toHaveCount(0)

  const [{ metodo, camino, tipo, token, cuerpo }] = envios
  expect({ metodo, camino, token }).toEqual({ metodo: 'POST', camino: '/products/5', token: 'prueba' })
  expect(tipo).toContain('multipart/form-data; boundary=')
  expect(cuerpo).toMatch(/name="_method"\s+PUT/)
  expect(cuerpo).toMatch(/name="price"\s+7990/)
  // Lo demás no viaja: el stock pudo bajar con una venta mientras se editaba.
  expect(cuerpo).not.toContain('name="stock"')
  expect(cuerpo).not.toContain('name="stock_seen"')
})

test('la ficha avisa si cambió el stock y al reintentar usa el que llegó', async ({ page }) => {
  const envios = await abrirTerminal(page, '/admin/inventario')
  let primero
  await page.route('**/api/products/5', (route) => {
    primero = route.request().postData()
    return route.fulfill({ status: 409, json: cambioStock })
  }, { times: 1 })
  await page.getByRole('button', { name: 'Editar Producto 5', exact: true }).click()
  const ventana = page.getByRole('dialog', { name: 'Editar producto' })
  await ventana.getByLabel('Unidades').fill('6')
  const guardar = ventana.getByRole('button', { name: 'Guardar cambios' })
  await guardar.click()
  await expect(ventana.getByRole('status')).toContainText(cambioStock.error)
  expect(primero).toMatch(/name="stock_seen"\s+10/)
  await guardar.click()
  await expect(ventana).toHaveCount(0)
  expect(envios[0].cuerpo).toMatch(/name="stock"\s+6/)
  expect(envios[0].cuerpo).toMatch(/name="stock_seen"\s+4/)
})

test('crear un producto con foto lo agrega a la lista', async ({ page }) => {
  const envios = await abrirTerminal(page, '/admin/inventario')
  await page.getByRole('button', { name: 'Producto nuevo' }).click()
  const ventana = page.getByRole('dialog', { name: 'Producto nuevo' })
  await ventana.getByRole('textbox', { name: 'Nombre' }).fill('Parlante nuevo')
  await ventana.getByLabel('Categoría').selectOption('Audio')
  await ventana.getByLabel('Unidades').fill('9')
  await ventana.getByLabel('Precio', { exact: true }).fill('45990')

  const foto = ventana.getByLabel('Foto del producto')
  await foto.setInputFiles({ name: 'grande.png', mimeType: 'image/png', buffer: Buffer.alloc(2_100_000) })
  await expect(ventana.getByRole('alert')).toHaveText('La foto pesa más de 2 MB.')
  await foto.setInputFiles({ name: 'parlante.png', mimeType: 'image/png', buffer: Buffer.from('foto') })
  await expect(ventana.getByText('parlante.png')).toBeVisible()

  await ventana.getByRole('button', { name: 'Crear producto' }).click()
  await expect(page.getByText('«Parlante nuevo» ya está en la tienda.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Productos' }).getByRole('listitem').first()).toContainText('Parlante nuevo')
  await expect(page.getByText('131 productos y 1.292 unidades en bodega.')).toBeVisible()
  expect(envios).toHaveLength(1)
  expect(envios[0].cuerpo).toMatch(/name="image"; filename="parlante.png"/)
  expect(envios[0].cuerpo).not.toContain('name="stock_seen"')
})

test('borrar un producto pide confirmarlo', async ({ page }) => {
  const envios = await abrirTerminal(page, '/admin/inventario')
  await page.getByRole('button', { name: 'Editar Producto 5', exact: true }).click()
  await page.getByRole('button', { name: 'Borrar producto' }).click()
  expect(envios).toHaveLength(0)

  await page.getByRole('button', { name: 'Confirmar: borrar para siempre' }).click()
  await expect(page.getByText('«Producto 5» se borró.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Productos' }).getByRole('listitem')).toHaveCount(129)
  expect(envios.map(({ metodo, camino }) => [metodo, camino])).toEqual([['DELETE', '/products/5']])
})

test('si el servidor no responde, el terminal deja reintentar', async ({ page }) => {
  await abrirTerminal(page, '/admin/pedidos')
  await page.route('**/api/admin/orders?**', (route) => route.fulfill({ status: 500, json: { message: 'Error' } }), { times: 1 })
  await page.reload()

  await page.getByRole('alert').getByRole('button', { name: 'Reintentar' }).click()
  await expect(page.getByRole('list', { name: 'Pedidos' }).getByRole('article')).toHaveCount(2)
})
