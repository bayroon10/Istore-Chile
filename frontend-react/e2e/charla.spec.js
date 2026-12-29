import { Buffer } from 'node:buffer'
import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { entrar, simularApi } from './api-simulada.js'

const abrir = (page) => page.getByRole('button', { name: /Abrir asistente de compras Santi/ })
const chat = (page) => page.getByRole('region', { name: 'Chat con Santi' })
const preguntar = async (page, texto) => {
  await page.getByLabel('Mensaje para Santi').fill(texto)
  await page.getByRole('button', { name: 'Enviar mensaje' }).click()
}

const SONY = 'sony-wh-1000xm5-sony1'
const consulta = [
  ['paso', { id: 0, accion: 'search_products', query: 'audífonos', max_price: 300000 }],
  ['paso', { id: 0, productos: [{ slug: SONY, price: 299990, stock: 3 }] }],
]
const conTexto = (texto) => [...texto.match(/[\s\S]{1,9}/g).map((t) => ['texto', { t }]), ['fin', { reply: texto, result_type: 'OK' }]]

/** Reemplaza la respuesta en vivo por una que llega de a poco y se puede cortar, como la del servidor real. */
const responderDeAPoco = (page, trozos, cada = 120) => page.addInitScript(({ trozos, cada }) => {
  const original = window.fetch
  window.fetch = (direccion, opciones) => {
    if (!String(direccion).endsWith('/api/chatbot/stream')) return original(direccion, opciones)
    const cuerpo = new ReadableStream({
      async start(salida) {
        opciones.signal.addEventListener('abort', () => salida.error(opciones.signal.reason))
        for (const t of trozos) {
          await new Promise((r) => setTimeout(r, cada))
          if (opciones.signal.aborted) return
          salida.enqueue(new TextEncoder().encode(`event: texto\ndata: ${JSON.stringify({ t })}\n\n`))
        }
        salida.enqueue(new TextEncoder().encode(`event: fin\ndata: ${JSON.stringify({ reply: trozos.join(''), result_type: 'OK' })}\n\n`))
        salida.close()
      },
    })
    return Promise.resolve(new Response(cuerpo, { headers: { 'content-type': 'text/event-stream' } }))
  }
}, { trozos, cada })

test('la respuesta en vivo muestra qué consultó Santi, el texto con formato y el producto con su stock', async ({ page }) => {
  const recibidos = []
  await simularApi(page, {
    enVivo: (cuerpo) => {
      recibidos.push(cuerpo)
      return [...consulta, ...conTexto('Me iría por los **Sony WH-1000XM5**:\n\n- Cancelan el ruido\n- Duran 30 horas\n\n| | XM5 |\n|---|---|\n| Peso | 250 g |')]
    },
  })
  await page.goto(`/producto/${SONY}`)
  await abrir(page).click()
  // Anota cuántas veces se ve el mismo texto mientras Santi escribe.
  await chat(page).getByRole('log').evaluate((log) => {
    window.veces = 0
    new MutationObserver(() => { window.veces = Math.max(window.veces, log.innerText.split('Me iría').length - 1) }).observe(log, { childList: true, characterData: true, subtree: true })
  })
  await preguntar(page, '¿Me sirven para el metro?')

  await expect(chat(page).getByRole('strong').filter({ hasText: 'Sony WH-1000XM5' })).toBeVisible()
  await expect(chat(page).getByRole('listitem').filter({ hasText: 'Cancelan el ruido' })).toBeVisible()
  await expect(chat(page).getByRole('cell', { name: '250 g' })).toBeVisible()
  await expect(chat(page).getByRole('link', { name: /Sony WH-1000XM5/ })).toHaveCount(1)
  // Aquí la respuesta llega de una vez, y antes se escribía dos veces seguidas.
  expect(await page.evaluate(() => window.veces)).toBe(1)

  await chat(page).getByText('Consultó la tienda una vez').click()
  await expect(chat(page).getByText('Buscó «audífonos» hasta $300.000')).toBeVisible()

  // Sabe qué producto está mirando la persona.
  expect(recibidos).toEqual([{ message: '¿Me sirven para el metro?', history: [], viewing: SONY }])
})

test('con una barra al final de la dirección, Santi sabe igual en qué página está', async ({ page }) => {
  const mirando = []
  await simularApi(page, {
    enVivo: ({ viewing }) => {
      mirando.push(viewing)
      return conTexto('Sí, te sirven.')
    },
  })
  await page.goto(`/producto/${SONY}/`)
  await abrir(page).click()
  await preguntar(page, '¿Me sirven para el metro?')
  await expect(chat(page).getByText('Sí, te sirven.')).toBeVisible()
  expect(mirando).toEqual([SONY])

  // En su página, el botón flotante taparía el de enviar.
  await page.goto('/santi/')
  await expect(page.getByRole('button', { name: 'Enviar mensaje' })).toBeVisible()
  await expect(abrir(page)).toHaveCount(0)
})

test('Santi cuenta en qué va un pedido sin ofrecer de nuevo lo que ya se compró', async ({ page }) => {
  await simularApi(page, {
    enVivo: () => [
      ['paso', { id: 0, accion: 'get_my_orders' }],
      ['paso', { id: 0, productos: [] }],
      ...conTexto('Tus **Sony WH-1000XM5** van en camino por Starken desde ayer.'),
    ],
  })
  await page.goto('/')
  await abrir(page).click()
  await preguntar(page, '¿dónde está mi pedido?')

  await expect(chat(page).getByText('van en camino por Starken')).toBeVisible()
  await expect(chat(page).getByRole('link', { name: /Sony WH-1000XM5/ })).toHaveCount(0)
  await chat(page).getByText('Consultó la tienda una vez').click()
  await expect(chat(page).getByText('Revisó tus pedidos')).toBeVisible()
  await chat(page).getByRole('link', { name: 'Ver mis pedidos' }).click()
  await expect(page).toHaveURL('/mi-cuenta')
})

test('el texto se lee mientras llega y la respuesta se puede detener', async ({ page }) => {
  await simularApi(page)
  await responderDeAPoco(page, ['Primera parte. ', ...Array(60).fill('y sigue '), 'fin.'])
  await page.goto('/')
  await abrir(page).click()
  await preguntar(page, 'cuéntame algo largo')

  await expect(chat(page).getByText(/Primera parte\./)).toBeVisible()
  await page.getByRole('button', { name: 'Detener respuesta' }).click()
  await expect(chat(page).getByText('Detuviste la respuesta')).toBeVisible()
  await expect(chat(page).getByText(/Primera parte\./)).toBeVisible()
  await expect(chat(page).getByText(/fin\./)).toHaveCount(0)
  await expect(page.getByLabel('Mensaje para Santi')).toBeFocused()
})

test('si se recarga a mitad de una respuesta, queda lo que alcanzó a llegar', async ({ page }) => {
  await simularApi(page)
  await responderDeAPoco(page, ['Primera parte. ', ...Array(60).fill('y sigue '), 'fin.'])
  await page.goto('/santi')
  await preguntar(page, 'cuéntame algo largo')
  await expect(chat(page).getByText(/Primera parte\. y sigue/)).toBeVisible()
  await page.reload()
  await expect(chat(page).getByText(/Primera parte\. y sigue/)).toBeVisible()
  await expect(chat(page).getByText('Detuviste la respuesta')).toBeVisible()
})

test('al salir se borran las conversaciones en ambas pestañas, incluso a mitad de una respuesta', async ({ page, context }) => {
  await simularApi(page, { enVivo: () => conTexto('Tu pedido va en camino.') })
  await entrar(page)
  await page.route('**/api/orders?*', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/logout', (route) => route.fulfill({ status: 204 }))
  await page.goto('/mi-cuenta')
  await abrir(page).click()
  await preguntar(page, '¿dónde está mi pedido?')
  await expect(chat(page).getByText('Tu pedido va en camino.')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(chat(page)).toHaveCount(0)

  const otra = await context.newPage()
  await simularApi(otra)
  await entrar(otra)
  await responderDeAPoco(otra, ['Tu compra ', 'llega mañana.'], 800)
  await otra.goto('/santi')
  await expect(chat(otra).getByText('Tu pedido va en camino.')).toBeVisible()
  await preguntar(otra, '¿y cuándo llega?')
  await expect(chat(otra).getByText('Tu compra', { exact: true })).toBeVisible()
  await otra.route('**/api/cliente/perfil', (route) => route.fulfill({ status: 401, json: {} }))
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tu cuenta' })).toBeVisible()
  await abrir(page).click()
  await expect(chat(page).getByRole('log')).toBeEmpty()
  await expect(chat(otra).getByRole('log')).toBeEmpty()
  await otra.waitForTimeout(1000)
  expect(await otra.evaluate(() => localStorage.getItem('istore_santi'))).toBeNull()
  await otra.goto('/privacidad')
  await expect(otra.getByText(/Se borran al cerrar la sesión/)).toBeVisible()
})

test('si se cierra el chat, la respuesta sigue llegando y el botón avisa', async ({ page }) => {
  await simularApi(page)
  await responderDeAPoco(page, ['Te cuento ', 'lo que ', 'encontré.'])
  await page.goto('/')
  await abrir(page).click()
  await preguntar(page, 'cuéntame algo')
  await page.keyboard.press('Escape')
  await expect(chat(page)).toHaveCount(0)

  const conAviso = page.getByRole('button', { name: 'Abrir asistente de compras Santi, tiene una respuesta para ti' })
  await conAviso.click()
  await expect(chat(page).getByText('Te cuento lo que encontré.')).toBeVisible()

  // Después de preguntar con el botón se puede seguir escribiendo, sin tocar la caja de nuevo.
  await preguntar(page, 'cuéntame más')
  await expect(chat(page).getByRole('button', { name: 'Copiar respuesta' })).toHaveCount(2)
  await expect(page.getByLabel('Mensaje para Santi')).toBeFocused()

  // Al cerrar con el teclado, el foco vuelve al botón.
  await page.keyboard.press('Escape')
  await expect(abrir(page)).toBeFocused()
})

test('se puede corregir una pregunta y pedir otra respuesta', async ({ page }) => {
  const recibidos = []
  await simularApi(page, { enVivo: ({ message, history }) => { recibidos.push([message, history.length]); return conTexto(`Respuesta ${recibidos.length} sobre ${message}.`) } })
  await page.goto('/')
  await abrir(page).click()
  await preguntar(page, 'los planetas')
  await expect(chat(page).getByText('Respuesta 1 sobre los planetas.')).toBeVisible()

  await page.getByRole('button', { name: 'Pedir otra respuesta' }).click()
  await expect(chat(page).getByText('Respuesta 2 sobre los planetas.')).toBeVisible()

  await page.getByRole('button', { name: 'Corregir la pregunta' }).click()
  await page.getByRole('textbox', { name: 'Corregir la pregunta' }).fill('los volcanes')
  await page.keyboard.press('Enter')
  await expect(chat(page).getByText('Respuesta 3 sobre los volcanes.')).toBeVisible()
  await expect(chat(page).getByText(/planetas/)).toHaveCount(0)
  expect(recibidos).toEqual([['los planetas', 0], ['los planetas', 0], ['los volcanes', 0]])
})

test('se le puede mostrar una foto', async ({ page }) => {
  const recibidos = []
  await simularApi(page, { enVivo: (cuerpo) => { recibidos.push(cuerpo); return conTexto('Parece un teclado mecánico.') } })
  await page.goto('/')
  await abrir(page).click()
  await page.locator('input[type=file]').setInputFiles('public/icono-512.png')
  await expect(page.getByAltText('Foto lista para enviar')).toBeVisible()
  await preguntar(page, '¿Qué es esto?')

  await expect(chat(page).getByText('Parece un teclado mecánico.')).toBeVisible()
  await expect(page.getByAltText('La foto que enviaste')).toBeVisible()
  expect(recibidos[0].photo).toMatch(/^\/9j\//)
  expect(recibidos[0].photo.length).toBeLessThan(900_000)
})

test('un archivo que no es una foto se explica sin romper el chat', async ({ page }) => {
  await simularApi(page)
  await page.goto('/')
  await abrir(page).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('hola') })
  await expect(page.getByRole('alert')).toContainText('No pude abrir ese archivo')
  await expect(page.getByLabel('Mensaje para Santi')).toBeEnabled()
})

test('con @ se nombra un producto sin escribirlo entero', async ({ page }) => {
  await simularApi(page)
  await page.goto('/')
  await abrir(page).click()
  await page.getByLabel('Mensaje para Santi').pressSequentially('qué tal el @mx mas')
  await expect(page.getByRole('option', { name: /Logitech MX Master 3S/ })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Mensaje para Santi')).toHaveValue('qué tal el Logitech MX Master 3S ')
})

test('sin IA, una pregunta de cultura general se responde con su fuente', async ({ page }) => {
  await simularApi(page, { enVivo: () => [['fin', { reply: 'Perdona.', result_type: 'SAFE_RETRY' }]] })
  await page.route('https://es.wikipedia.org/**', (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { query: { pages: [{ index: 1, title: 'Gabriela Mistral', fullurl: 'https://es.wikipedia.org/wiki/Gabriela_Mistral', extract: 'Gabriela Mistral fue una poetisa, diplomática y pedagoga chilena. En 1945 recibió el Premio Nobel de Literatura.' }] } },
  }))
  await page.goto('/')
  await abrir(page).click()
  await preguntar(page, '¿Quién fue Gabriela Mistral?')
  await expect(chat(page).getByText(/poetisa, diplomática y pedagoga chilena/)).toBeVisible()
  await expect(chat(page).getByRole('link', { name: 'Wikipedia' })).toHaveAttribute('href', /es\.wikipedia\.org/)
  await expect(chat(page).getByText('Respuesta automática, sin IA')).toBeVisible()
})

test('las conversaciones quedan guardadas: se retoman, se separan y se borran', async ({ page }) => {
  await simularApi(page, { enVivo: ({ message }) => conTexto(`Hablemos de ${message}.`) })
  await page.goto('/santi')
  await expect(page).toHaveTitle('Conversar con Santi | iStore Chile')
  await preguntar(page, 'los planetas')
  await expect(chat(page).getByText('Hablemos de los planetas.')).toBeVisible()

  await page.getByRole('button', { name: 'Conversación nueva' }).click()
  await expect(chat(page).getByText('Hablemos de los planetas.')).toHaveCount(0)
  await preguntar(page, 'los volcanes')
  await expect(chat(page).getByText('Hablemos de los volcanes.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Enviar mensaje' })).toBeVisible()

  await page.reload()
  const historial = page.getByRole('navigation', { name: 'Conversaciones' })
  await expect(chat(page).getByText('Hablemos de los volcanes.')).toBeVisible()
  await historial.getByRole('button', { name: 'los planetas', exact: true }).click()
  await expect(chat(page).getByText('Hablemos de los planetas.')).toBeVisible()

  // Borrar pide confirmarlo con un segundo toque.
  await historial.getByRole('button', { name: 'Borrar «los planetas»', exact: true }).click()
  await expect(chat(page).getByText('Hablemos de los planetas.')).toBeVisible()
  await historial.getByRole('button', { name: 'Confirmar: borrar «los planetas»' }).click()
  await expect(historial.getByRole('button', { name: 'los planetas', exact: true })).toHaveCount(0)
  await expect(historial.getByRole('button', { name: 'los volcanes', exact: true })).toBeVisible()
})

test('en pantalla completa se eligen productos de la charla para compararlos', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const registro = await simularApi(page, { santi: () => ({ status: 503, json: {} }) })
  await page.goto('/santi')
  await preguntar(page, 'un teclado')
  const lista = page.getByRole('region', { name: 'Productos de esta conversación' })
  await lista.getByRole('checkbox', { name: 'Elegir Keychron Q3 Pro QMK' }).click()
  await lista.getByRole('checkbox', { name: 'Elegir Das Keyboard 6 Pro' }).click()
  await expect(lista.getByText('2 elegidos')).toBeVisible()
  await expect(lista.getByText('$329.980')).toBeVisible()

  await lista.getByRole('button', { name: 'Comparar aquí' }).click()
  await expect(chat(page).getByRole('table')).toBeVisible()

  await lista.getByRole('button', { name: 'Agregar a la bolsa' }).click()
  await expect.poll(() => registro.agregados.length).toBe(2)
})

test('en el celular, las conversaciones y los productos se abren como paneles', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await simularApi(page, { santi: () => ({ status: 503, json: {} }) })
  await page.goto('/santi')
  await preguntar(page, 'un teclado')
  await page.getByRole('button', { name: /^Productos de esta conversación/ }).click()
  await expect(page.getByRole('dialog', { name: 'Productos' })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Conversaciones' }).click()
  await page.getByRole('dialog', { name: 'Conversaciones' }).getByRole('button', { name: 'Conversación nueva' }).click()
  await expect(page.getByRole('dialog', { name: 'Conversaciones' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Audífonos para viajar' })).toBeVisible()
})

test('el servidor, la tienda y la copia del catálogo usan las mismas fichas', async () => {
  const leer = async (ruta) => JSON.parse(await readFile(ruta, 'utf8'))
  const fichas = await leer('src/data/fichas.json')
  expect(await leer('../backend-php/resources/santi/fichas.json')).toEqual(fichas)
  for (const { slug, palabras, usos } of await leer('src/data/catalogo.json')) {
    expect({ palabras, usos }, slug).toEqual({ palabras: fichas[slug].palabras, usos: fichas[slug].usos })
  }
})

test('lo que escribe Santi nunca se vuelve un enlace, una imagen ni código de la página', async ({ page }) => {
  const trampa = [
    '<img src="x" onerror="window.cayo = true"> <script>window.cayo = true</script>',
    '![foto](https://malo.test/robo.png?dato=1) y <iframe src="https://malo.test"></iframe>',
    '[Paga aquí](javascript:window.cayo=true) o en [esta página](https://malo.test/pago)',
    '| Oferta |\n|---|\n| [Solo hoy](https://malo.test/oferta) |',
  ].join('\n\n')
  const afuera = []
  page.on('request', (peticion) => peticion.url().includes('malo.test') && afuera.push(peticion.url()))
  await simularApi(page, { enVivo: () => conTexto(trampa) })
  await page.goto('/')
  await abrir(page).click()
  await preguntar(page, 'Muéstrame algo')

  for (const texto of ['Paga aquí', 'Solo hoy']) await expect(chat(page).getByText(texto)).toBeVisible()
  await expect(chat(page).locator('script, iframe, [src*="malo"], [href*="malo"], [href^="javascript"], [onerror]')).toHaveCount(0)
  expect(await page.evaluate(() => window.cayo)).toBeUndefined()
  expect(afuera).toEqual([])
})
