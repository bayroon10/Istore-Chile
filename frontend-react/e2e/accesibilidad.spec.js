import { expect, test } from '@playwright/test'
import { entrar, simularApi, simularStripe } from './api-simulada'

const PRODUCTO = '/producto/sony-wh-1000xm5-sony1/'
const PEDIDO = {
  id: 7, order_number: 'IST-20270101-0007', status: 'paid', status_label: 'Pagado', total: 104500, refundable: true, refunded_at: null, pay_until: null,
  shipping: { name: 'Ana Prueba', street: 'Calle 1', city: 'Santiago', method: 'Chilexpress' },
  items: [{ id: 1, product_id: 1, product_name: 'Producto 1', product_price: 10000, product_image: null, quantity: 2, subtotal: 20000 }],
  created_at: '2027-01-01T12:00:00Z', paid_at: '2027-01-01T12:00:00Z', next_stage_at: '2090-01-01T12:00:00Z',
}

const tocar = (nombre) => (page) => page.getByRole('button', { name: nombre }).first().click()
/** Cada pantalla: su dirección y, si hace falta, lo que hay que abrir. */
const PANTALLAS = {
  portada: ['/'],
  producto: [PRODUCTO],
  bolsa: ['/producto/producto-1', tocar('Añadir a la bolsa')],
  pago: ['/tienda?checkout=true'],
  buscador: ['/privacidad', (page) => page.keyboard.press('Control+k')],
  'chat de Santi': [PRODUCTO, tocar('Abrir asistente de compras Santi')],
  'página de Santi': ['/santi/'],
  proyecto: ['/proyecto/'],
  favoritos: ['/favoritos'],
  comparar: ['/comparar'],
  cuenta: ['/mi-cuenta'],
  'cancelar un pedido': ['/mi-cuenta', tocar('Cancelar pedido')],
  'pedir otra contraseña': ['/recuperar'],
  privacidad: ['/privacidad'],
  créditos: ['/creditos'],
  'entrada de administración': ['/admin/login'],
  panel: ['/panel/'],
  'panel, inventario': ['/panel/inventario'],
  'panel, editar producto': ['/panel/inventario', tocar(/^Editar/)],
  'panel, pedidos': ['/panel/pedidos'],
  'panel, opiniones': ['/panel/opiniones'],
}

// Así escribe Playwright lo que oye un lector de pantalla: «- button "Buscar"». Sin las comillas, no tiene nombre.
const SIN_NOMBRE = /^- '?(button|link|textbox|searchbox|combobox|checkbox|radio|spinbutton|slider|switch|tab|img|dialog)\b(?! ["/])/

/** Lo que está a la vista y se puede tocar, pero mide menos de 24 px. Un enlace en medio de una frase puede. */
const muyChicos = () => [...document.querySelectorAll('a, button, input, select, textarea')]
  .filter((pieza) => pieza.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !pieza.closest('[inert]') && getComputedStyle(pieza).display !== 'inline')
  .map((pieza) => {
    // El rótulo de un campo también se toca.
    const partes = [pieza, ...(pieza.labels ?? [])].map((parte) => parte.getBoundingClientRect())
    return { pieza, ancho: Math.round(Math.max(...partes.map(({ width }) => width))), alto: Math.round(Math.max(...partes.map(({ height }) => height))) }
  })
  .filter(({ ancho, alto }) => ancho > 1 && (ancho < 24 || alto < 24))
  .map(({ pieza, ancho, alto }) => `${ancho} × ${alto}: ${pieza.outerHTML.slice(0, 200)}`)

/** Textos cortados por el borde de la pantalla. Lo que se desliza hacia el lado a propósito puede. */
const cortados = () => {
  const alguno = (caja, prueba) => Boolean(caja) && (prueba(getComputedStyle(caja)) || alguno(caja.parentElement, prueba))
  const seDesliza = (caja) => alguno(caja, ({ overflowX }) => /auto|scroll/.test(overflowX))
  // Lo que es solo para el lector de pantalla (`sr-only`) va recortado entero.
  const soloSeOye = (caja) => alguno(caja, ({ clipPath }) => clipPath === 'inset(50%)')
  const nodos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const malos = []
  while (nodos.nextNode()) {
    const texto = nodos.currentNode
    const caja = texto.parentElement
    if (!texto.data.trim() || caja.closest('[inert], [aria-hidden="true"], script, style') || !caja.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const medida = document.createRange()
    medida.selectNodeContents(texto)
    const { left, right } = medida.getBoundingClientRect()
    if ((left < -2 || right > innerWidth + 2) && !seDesliza(caja) && !soloSeOye(caja)) malos.push(`de ${Math.round(left)} a ${Math.round(right)}: «${texto.data.trim().slice(0, 60)}» ${caja.outerHTML.slice(0, 120)}`)
  }
  return malos
}

// Sin animaciones: así no se mide algo que va a medio camino.
test.use({ contextOptions: { reducedMotion: 'reduce' } })

// Anota todo lo que encuentra en vez de parar en lo primero, y le da tiempo a la página de acomodarse.
const revisar = expect.configure({ soft: true, timeout: 8000 })

for (const [pantalla, [ruta, abrir]] of Object.entries(PANTALLAS)) {
  test(`${pantalla}: todo tiene nombre, los títulos van en orden y nada se sale`, async ({ page }) => {
    await simularApi(page)
    await simularStripe(page)
    await entrar(page)
    await page.route(/\/api\/orders\?/, (route) => route.fulfill({ json: { data: [PEDIDO], meta: { current_page: 1, last_page: 1 } } }))
    await page.goto(ruta)
    await expect(page.locator('#root > :not([inert]) h1').first()).toBeVisible()
    if (abrir) {
      await abrir(page)
      await expect(page.getByRole('dialog').or(page.getByRole('region', { name: 'Chat con Santi' })).first()).toBeVisible()
    }

    for (const [ancho, alto] of [[1366, 768], [320, 640]]) {
      await page.setViewportSize({ width: ancho, height: alto })
      await revisar.poll(() => page.evaluate(cortados), `cortado por el borde, a ${ancho} px`).toEqual([])
      await revisar.poll(() => page.evaluate(muyChicos), `muy chico para el dedo, a ${ancho} px`).toEqual([])
      revisar(await page.evaluate(() => document.documentElement.scrollWidth), `se desliza hacia el lado, a ${ancho} px`).toBe(ancho)
      const oido = (await page.locator('body').ariaSnapshot()).split('\n').map((linea) => linea.trim())
      const titulos = oido.map((linea) => linea.match(/^- '?heading .*\[level=(\d)\]/)?.[1]).filter(Boolean).map(Number)
      revisar(oido.filter((linea) => SIN_NOMBRE.test(linea)), `sin nombre, a ${ancho} px`).toEqual([])
      revisar(titulos.filter((nivel, i) => nivel > (titulos[i - 1] ?? 1) + 1), `títulos que se saltan un nivel, a ${ancho} px: ${titulos}`).toEqual([])
    }
  })
}
