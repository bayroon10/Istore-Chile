import { test, expect } from '@playwright/test'
import { entrar, producto, simularApi } from './api-simulada.js'

test.use({ serviceWorkers: 'allow' })

const SONY = 'sony-wh-1000xm5-sony1'

/** Todo lo que el navegador dejó guardado, por dirección. */
const guardado = (page) => page.evaluate(async () => {
  const cajas = await Promise.all((await caches.keys()).map(async (nombre) => (await caches.open(nombre)).keys()))
  return cajas.flat().map(({ url }) => new URL(url).pathname)
})

/** Entra a la tienda y espera a que quede guardada. */
async function primeraVisita(page) {
  await page.goto('/')
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state), { timeout: 30_000 }).toBe('activated')
}

// La API simulada contesta aunque el navegador esté sin internet: hay que cortarla aparte.
const cortar = (route) => route.abort('internetdisconnected')
async function cortarInternet(page) {
  await page.context().setOffline(true)
  await page.route('**/api/**', cortar)
}
async function volverInternet(page) {
  await page.unroute('**/api/**', cortar)
  await page.context().setOffline(false)
}

test('después de la primera visita, la tienda abre sin internet', async ({ page }) => {
  await simularApi(page)
  await primeraVisita(page)
  await expect.poll(async () => (await guardado(page)).some((archivo) => archivo.startsWith('/calle/micro-'))).toBe(true)

  await cortarInternet(page)
  await page.goto('/')
  await expect(page.getByText('Estás sin internet')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sony WH-1000XM5' }).first()).toBeVisible()

  // Una página que nunca se había abierto.
  await page.goto(`/producto/${SONY}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Sony WH-1000XM5' })).toBeVisible()
  await expect(page.getByText('Estás sin internet')).toBeVisible()
  await expect(page.getByText('El stock se confirma cuando vuelva internet')).toBeVisible()
  await expect(page.getByText('Las opiniones se ven cuando vuelva internet.')).toBeVisible()

  await page.goto(`/comparar?p=${SONY},bose-quietcomfort-ultra-bose1`)
  await expect(page.getByText('Sin confirmar')).toHaveCount(2)
  await page.goto('/panel')
  await expect(page.getByRole('heading', { name: 'La semana' })).toBeVisible()

  // Santi responde con lo que sabe sin la IA.
  await page.goto('/santi')
  await page.getByLabel('Mensaje para Santi').fill('compara el Sony WH-1000XM5 con el Bose QuietComfort Ultra')
  await page.getByRole('button', { name: 'Enviar mensaje' }).click()
  await expect(page.getByRole('region', { name: 'Chat con Santi' }).getByRole('table')).toBeVisible()
})

test('cuando vuelve internet, el producto se pone al día solo', async ({ page }) => {
  await simularApi(page, { productos: { [SONY]: producto(46, { name: 'Sony WH-1000XM5', slug: SONY, price: 123450 }) } })
  await primeraVisita(page)
  await cortarInternet(page)
  await page.goto(`/producto/${SONY}`)
  await expect(page.getByText('Estás sin internet')).toBeVisible()

  await volverInternet(page)
  await expect(page.getByText('$123.450').first()).toBeVisible()
  await expect(page.getByText('Estás sin internet')).toHaveCount(0)
})

test('cuando vuelve internet, se reconoce a quien ya había entrado', async ({ page }) => {
  await simularApi(page)
  await entrar(page)
  await page.route('**/api/orders?*', (route) => route.fulfill({ json: { data: [], meta: { current_page: 1, last_page: 1 } } }))
  await primeraVisita(page)
  await cortarInternet(page)
  await page.goto('/mi-cuenta')
  await expect(page.getByRole('heading', { level: 1, name: 'Tu cuenta' })).toBeVisible()

  await volverInternet(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Ana' })).toBeVisible()
})

test('nunca guarda datos de las personas ni respuestas equivocadas', async ({ page }) => {
  await simularApi(page)
  await entrar(page)
  await page.route('**/api/orders?*', (route) => route.fulfill({ json: { data: [], meta: { current_page: 1, last_page: 1 } } }))
  await page.addInitScript(() => localStorage.setItem('istore_session_id', 'mi-bolsa'))
  await primeraVisita(page)
  await page.goto('/mi-cuenta')
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Ana' })).toBeVisible()

  // Un archivo que no existe: el servidor contesta con la portada.
  expect(await page.evaluate(() => fetch('/assets/no-existe-123.js').then((r) => r.headers.get('content-type')))).toContain('html')
  expect(await page.evaluate(() => fetch('/fotos/no-existe.webp').then((r) => r.headers.get('content-type')))).toContain('html')

  const archivos = await guardado(page)
  expect(archivos.length).toBeGreaterThan(20)
  expect(archivos.filter((archivo) => !/^\/$|^\/assets\/.+\.(js|css|woff2)$|^\/(calle|fotos)\/.+\.webp$/.test(archivo))).toEqual([])
  expect(archivos.filter((archivo) => archivo.includes('no-existe'))).toEqual([])
})

test('una versión nueva baja solo lo que cambió y borra lo que ya no usa', async ({ page, context }) => {
  await simularApi(page)
  // Lo que habría dejado la versión anterior: un archivo que ya no existe y otro que sigue igual.
  await page.route('**/sw.js', (route) => route.abort())
  await page.goto('/')
  const igual = await page.evaluate(async () => {
    const [{ src }] = document.querySelectorAll('script[type=module][src]')
    const cache = await caches.open('istore-codigo')
    await cache.put('/assets/viejo-abc.js', new Response('viejo'))
    await cache.put(src, new Response(await (await fetch(src)).text(), { headers: { 'content-type': 'text/javascript', 'x-guardado': 'antes' } }))
    return new URL(src).pathname
  })
  await page.unroute('**/sw.js')
  await primeraVisita(page)

  const archivos = await guardado(page)
  expect(archivos).toContain(igual)
  expect(archivos).not.toContain('/assets/viejo-abc.js')
  expect(await page.evaluate((archivo) => caches.match(archivo).then((r) => r.headers.get('x-guardado')), igual)).toBe('antes')
  expect(context.serviceWorkers()).toHaveLength(1)
})

for (const tipo of ['js', 'css', 'woff2']) {
  test(`si la portada nombra un .${tipo} de otra versión, se conserva la anterior`, async ({ page, context }) => {
    await simularApi(page)
    await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
    await page.goto('/')
    await context.route('**/', (route) => route.fulfill({
      contentType: 'text/html',
      body: tipo === 'js' ? '<script src="/assets/otro.js"></script>' : `<link href="/assets/otro.${tipo}">`,
    }))
    const resultado = await page.evaluate(async () => {
      const cache = await caches.open('istore-codigo')
      await cache.put('/', new Response('anterior'))
      const registro = await navigator.serviceWorker.register('/sw.js')
      const copia = registro.installing
      await new Promise((listo) => {
        copia.onstatechange = () => {
          if (['redundant', 'activated'].includes(copia.state)) listo()
        }
      })
      return [copia.state, await (await cache.match('/')).text()]
    })
    expect(resultado).toEqual(['redundant', 'anterior'])
  })
}

test('con ahorro de datos no guarda nada', async ({ page }) => {
  await simularApi(page)
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
  await page.goto('/', { waitUntil: 'load' })
  await page.waitForTimeout(4000)
  expect(await page.evaluate(() => navigator.serviceWorker.getRegistrations().then((r) => r.length))).toBe(0)
})

test('si el navegador deja instalar la tienda, se ofrece en el pie de página', async ({ page }) => {
  await simularApi(page)
  await page.goto('/privacidad')
  const boton = page.getByRole('button', { name: 'Instalar la tienda' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(boton).toHaveCount(0)

  await page.evaluate(() => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt: async () => { window.ofrecida = true } })))
  await boton.click()
  expect(await page.evaluate(() => window.ofrecida)).toBe(true)
  await expect(boton).toHaveCount(0)
})
