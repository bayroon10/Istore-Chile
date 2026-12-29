import { Buffer } from 'node:buffer'
import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { simularApi } from './api-simulada.js'

/** El panel de prueba, sin cuenta. `alServidor` guarda lo que no debería salir de la página: cambios y peticiones a la administración. */
async function abrirPanel(page, ruta = '/panel') {
  await simularApi(page)
  const alServidor = []
  page.on('request', (peticion) => {
    const { pathname } = new URL(peticion.url())
    if (pathname.startsWith('/api/') && (peticion.method() !== 'GET' || /^\/api\/(admin|estadisticas|reports)/.test(pathname))) alServidor.push(`${peticion.method()} ${pathname}`)
  })
  await page.goto(ruta)
  return alServidor
}

const irA = (page, seccion) => page.getByRole('navigation', { name: 'Administración' }).getByRole('link', { name: seccion }).click()
const boletos = (page) => page.getByRole('list', { name: 'Pedidos' }).getByRole('article')
const productos = (page) => page.getByRole('list', { name: 'Productos' }).getByRole('listitem')
const stockDe = (page, nombre) => page.getByRole('textbox', { name: `Unidades de ${nombre}`, exact: true })

test('cualquiera recorre el panel de prueba sin cuenta, y nada sale de la página', async ({ page }) => {
  const alServidor = await abrirPanel(page)

  await expect(page.getByText('Los pedidos, los clientes, las opiniones y las preguntas son inventados.')).toBeVisible()
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(7)
  await expect(page.getByRole('region', { name: 'La semana' }).getByRole('listitem')).toHaveCount(7)
  await expect(page.getByRole('list', { name: 'Lo que buscaron y no hay' }).getByRole('listitem').first()).toHaveText('Celulares19 veces')

  await irA(page, 'Inventario')
  await expect(productos(page)).toHaveCount(48)
  await irA(page, 'Pedidos')
  await expect(boletos(page)).toHaveCount(4)
  await irA(page, 'Opiniones')
  await expect(page.getByRole('list', { name: 'Opiniones' }).getByRole('listitem')).toHaveCount(3)
  // Los enlaces no salen del panel de prueba.
  await page.getByRole('link', { name: /^Pedido IST-/ }).first().click()
  await expect(page).toHaveURL(/\/panel\/pedidos\?pedido=IST-/)
  await expect(boletos(page)).toHaveCount(1)

  await page.getByRole('link', { name: 'Salir' }).click()
  await expect(page).toHaveURL('/')
  expect(alServidor).toEqual([])
})

test('lo que cambias en una sección se nota en las otras, y al recargar vuelve a empezar', async ({ page }) => {
  const alServidor = await abrirPanel(page, '/panel/pedidos')
  await boletos(page).filter({ hasText: 'Camila M.' }).getByRole('button', { name: 'Empezar a preparar' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Camila M.: Preparando' })).toBeVisible()

  await irA(page, 'Inventario')
  await stockDe(page, 'MacBook Air 15" M2').fill('2')
  await irA(page, 'Terminal')
  await expect(page.getByRole('row').filter({ hasText: 'Camila M.' })).toContainText('Preparando')
  const resumen = page.getByRole('list', { name: 'Resumen' })
  await expect(resumen).toContainText('6productos por reponer')

  await page.reload()
  await expect(page.getByRole('row').filter({ hasText: 'Camila M.' })).toContainText('Por preparar')
  await expect(resumen).toContainText('5productos por reponer')
  expect(alServidor).toEqual([])
})

test('cada etapa queda con su fecha, y al deshacer se borra', async ({ page }) => {
  await abrirPanel(page, '/panel/pedidos')
  const boleto = boletos(page).filter({ hasText: 'Camila M.' })
  const etapa = (nombre) => boleto.getByRole('list').first().getByRole('listitem').filter({ hasText: nombre })
  await expect(etapa('Pagado').locator('time')).toHaveCount(1)
  await expect(etapa('Preparando').locator('time')).toHaveCount(0)

  await boleto.getByRole('button', { name: 'Empezar a preparar' }).click()
  await expect(etapa('Preparando').locator('time')).toHaveCount(1)
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(boleto.getByRole('button', { name: 'Empezar a preparar' })).toBeVisible()
  await expect(etapa('Preparando').locator('time')).toHaveCount(0)

  // Uno que se retira en la tienda usa otras palabras.
  await page.getByRole('button', { name: /^Entregados/ }).click()
  const retirado = boletos(page).filter({ hasText: 'Isidora C.' })
  await retirado.getByRole('combobox').selectOption({ label: 'Listo para retirar' })
  await expect(page.getByRole('status').filter({ hasText: 'Isidora C.: Por retirar' })).toBeVisible()
  await page.getByRole('button', { name: /^Por entregar/ }).click()
  await retirado.getByRole('button', { name: 'Marcar retirado' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Isidora C.: Retirado' })).toBeVisible()
})

test('las cifras del panel de prueba cuadran con sus pedidos', async ({ page }) => {
  await abrirPanel(page)
  const resumen = page.getByRole('list', { name: 'Resumen' })
  await expect(resumen).toContainText('vendidos en 12 pedidos')
  const enPesos = async (zona) => Number((await zona.innerText()).match(/\$[\d.]+/)[0].replace(/\D/g, ''))
  const semana = page.getByRole('region', { name: 'La semana' })
  const antes = await enPesos(semana)

  await irA(page, 'Pedidos')
  await page.getByRole('button', { name: 'Sin pagar (1)' }).click()
  const total = await enPesos(boletos(page))
  await boletos(page).getByRole('button', { name: 'Marcar pagado' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Matías R.: Por preparar' })).toBeVisible()

  await irA(page, 'Terminal')
  await expect(resumen).toContainText('vendidos en 13 pedidos')
  expect(await enPesos(semana)).toBe(antes + total)
})

test('un pedido cancelado se reactiva solo si quedan unidades, igual que en el servidor', async ({ page }) => {
  await abrirPanel(page, '/panel/pedidos')
  const reactivar = async () => {
    await page.getByRole('searchbox', { name: 'Buscar un pedido' }).fill('Joaquín')
    await page.getByRole('button', { name: 'Todos (1)' }).click()
    await boletos(page).getByRole('combobox').selectOption('Pagado')
  }
  await reactivar()
  await expect(page.getByText('No se pudo cambiar. «NVIDIA GeForce RTX 4090» se agotó. No alcanza para reactivar este pedido.')).toBeVisible()

  await irA(page, 'Inventario')
  await page.getByRole('group', { name: 'Stock de NVIDIA GeForce RTX 4090' }).getByRole('button', { name: 'Agregar una unidad' }).click()
  await irA(page, 'Pedidos')
  await reactivar()
  await expect(page.getByRole('status').filter({ hasText: 'Joaquín A.: Por preparar' })).toBeVisible()

  await irA(page, 'Inventario')
  await expect(stockDe(page, 'NVIDIA GeForce RTX 4090')).toHaveValue('0')
})

test('en el panel de prueba también se devuelve la plata, y vuelven las unidades', async ({ page }) => {
  await abrirPanel(page, '/panel/pedidos')
  const boleto = boletos(page).filter({ hasText: 'Camila M.' })
  const total = (await boleto.locator('.letrero').innerText()).trim()
  await boleto.getByRole('combobox').selectOption('Cancelado')
  await page.getByRole('button', { name: 'Sí, devolver' }).click()
  await expect(page.getByRole('status').filter({ hasText: `Camila M.: Cancelado. Devolviste ${total}` })).toBeVisible()

  await irA(page, 'Terminal')
  await expect(page.getByRole('list', { name: 'Resumen' })).toContainText('vendidos en 11 pedidos')
  await irA(page, 'Inventario')
  await expect(stockDe(page, 'Lenovo ThinkPad X1 Carbon')).toHaveValue('13')
})

test('en el panel de prueba se crean, editan y borran productos', async ({ page }) => {
  const alServidor = await abrirPanel(page, '/panel/inventario')
  await page.getByRole('button', { name: 'Producto nuevo' }).click()
  const ventana = page.getByRole('dialog')
  await ventana.getByRole('textbox', { name: 'Nombre' }).fill('Parlante de feria')
  await ventana.getByLabel('Categoría').selectOption('Audio')
  await ventana.getByLabel('Unidades').fill('3')
  await ventana.getByLabel('Precio', { exact: true }).fill('45990')
  const punto = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
  await ventana.getByLabel('Foto del producto').setInputFiles({ name: 'parlante.png', mimeType: 'image/png', buffer: punto })
  await ventana.getByRole('button', { name: 'Crear producto' }).click()

  await expect(page.getByText('49 productos')).toBeVisible()
  await expect(productos(page).first()).toContainText('Parlante de feria')
  await expect(productos(page).first().getByRole('img', { name: 'Parlante de feria' })).toHaveJSProperty('naturalWidth', 1)

  await page.getByRole('button', { name: 'Editar Parlante de feria' }).click()
  await ventana.getByRole('textbox', { name: 'Nombre' }).fill('   ')
  await ventana.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(ventana.getByRole('status')).toHaveText('Revisa los datos marcados.')
  await ventana.getByRole('textbox', { name: 'Nombre' }).fill('Parlante de micro')
  await ventana.getByLabel('Precio', { exact: true }).fill('39990')
  await ventana.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(productos(page).first()).toContainText('Parlante de micro')
  await expect(productos(page).first()).toContainText('$39.990')

  await page.getByRole('button', { name: 'Editar Parlante de micro' }).click()
  await page.getByRole('button', { name: 'Borrar producto' }).click()
  await page.getByRole('button', { name: 'Confirmar: borrar para siempre' }).click()
  await expect(page.getByText('48 productos')).toBeVisible()
  expect(alServidor).toEqual([])
})

test('el Excel del panel de prueba sale con los cambios de la visita', async ({ page }) => {
  const alServidor = await abrirPanel(page, '/panel/inventario')
  await stockDe(page, 'MacBook Air 15" M2').fill('4321')
  await expect(page.getByRole('group', { name: 'Stock de MacBook Air 15" M2' }).getByRole('status')).toHaveText('Guardado')

  const descarga = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar Excel' }).click()
  expect((await descarga).suggestedFilename()).toBe('Inventario_iStore.xlsx')
  // El archivo va sin comprimir, así que sus filas se leen tal cual.
  const planilla = await readFile(await (await descarga).path(), 'utf8')
  expect(planilla.startsWith('PK')).toBe(true)
  expect(planilla.match(/<row>/g)).toHaveLength(49)
  const [fila] = planilla.match(/<row>(?:(?!<\/row>).)*MacBook Air.*?<\/row>/)
  expect(fila.replace(/<[^>]+>/g, '|').split('|').filter(Boolean)).toEqual(['11', 'MacBook Air 15" M2', 'Laptops', '1499990', '4321'])
  expect(alServidor).toEqual([])
})

test('en el panel de prueba se publican y se borran opiniones', async ({ page }) => {
  const alServidor = await abrirPanel(page, '/panel/opiniones')
  const menu = page.getByRole('navigation', { name: 'Administración' })
  await page.getByRole('button', { name: 'Publicar la opinión de Tomás' }).click()
  await expect(page.getByText('Ya está en la tienda')).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Opiniones 2 por revisar' })).toBeVisible()

  // La que trae un teléfono es de las que no se publican.
  await page.getByRole('button', { name: 'Borrar la opinión de Vicente' }).click()
  await page.getByRole('button', { name: 'Sí, borrar' }).click()
  await expect(page.getByText('Opinión borrada')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Por revisar (1)' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Publicadas (4)' })).toBeVisible()
  expect(alServidor).toEqual([])
})

test('la portada, el pie y la entrada de administración llevan al panel de prueba', async ({ page }) => {
  await simularApi(page)
  await page.goto('/')
  await page.getByRole('region', { name: 'Así funciona por dentro' }).getByRole('link', { name: 'Probar el panel' }).click()
  await expect(page).toHaveURL('/panel')
  await expect(page.getByRole('heading', { name: 'Salidas' })).toBeVisible()

  await page.goto('/privacidad')
  await page.getByRole('navigation', { name: 'El proyecto' }).getByRole('link', { name: 'Probar el panel' }).click()
  await expect(page).toHaveURL('/panel')

  // Sin cuenta de administración, el panel de verdad deja en la entrada.
  await page.goto('/admin/pedidos')
  await expect(page).toHaveURL('/admin/login')
  await page.getByRole('link', { name: 'Probar el panel' }).click()
  await expect(page).toHaveURL('/panel')
})

test('Santi lleva al panel de prueba cuando le preguntan cómo se administra la tienda', async ({ page }) => {
  await simularApi(page, { santi: () => ({ status: 503, json: {} }) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir asistente de compras Santi' }).click()
  await page.getByLabel('Mensaje para Santi').fill('¿Cómo se administra esta tienda?')
  await page.getByRole('button', { name: 'Enviar mensaje' }).click()

  await page.getByRole('region', { name: 'Chat con Santi' }).getByRole('link', { name: 'Probar el panel' }).click()
  await expect(page).toHaveURL('/panel')
  // Ahí el chat taparía los controles de las tablas.
  await expect(page.getByRole('region', { name: 'Chat con Santi' })).toHaveCount(0)
})
