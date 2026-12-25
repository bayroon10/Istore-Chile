import { productoDeCopia } from '../src/lib/catalogo.js'

export const producto = (id, extra = {}) => ({
  id,
  name: `Producto ${id}`,
  slug: `producto-${id}`,
  description: `Descripción del producto ${id}.`,
  price: 10000 * id,
  compare_price: null,
  stock: 8,
  is_active: true,
  category: { id: 1, name: 'Audio', slug: 'audio' },
  primary_image_url: `https://picsum.photos/seed/p${id}/600/400`,
  images: [],
  rating_avg: null,
  reviews_count: 0,
  ...extra,
})

export const opinion = (id, extra = {}) => ({
  id,
  rating: 5,
  comment: `Opinión número ${id}.`,
  author: 'Camila',
  is_approved: true,
  created_at: '2026-12-17T15:00:00Z',
  updated_at: '2026-12-17T15:00:00Z',
  ...extra,
})

/** El promedio y el total como los calcula el servidor. */
export const resumenDe = (opiniones) => ({
  rating_avg: opiniones.length ? Math.round(opiniones.reduce((suma, { rating }) => suma + rating, 0) / opiniones.length * 100) / 100 : null,
  reviews_count: opiniones.length,
})

const carrito = (items) => ({
  data: {
    items,
    total_items: items.reduce((suma, item) => suma + item.quantity, 0),
    total_price: items.reduce((suma, item) => suma + item.subtotal, 0),
  },
})

/** Los eventos que manda el servidor mientras Santi responde en vivo: `[['texto', { t: 'Hola' }], …]`. */
const comoEventos = (eventos) => eventos.map(([tipo, datos]) => `event: ${tipo}\ndata: ${JSON.stringify(datos)}\n\n`).join('')

/**
 * API simulada: las pruebas no dependen del backend ni de internet.
 * `productos` reemplaza o agrega fichas por slug. `opiniones` son las publicadas de cada slug. `enVivo` entrega los eventos del chat a partir de lo que recibe;
 * sin él, el servidor se comporta como la versión anterior, que responde de una vez con `santi`.
 * Devuelve lo que la página pidió: `agregados` (el slug de cada producto que llega a la bolsa) y `externas` (direcciones de otros sitios, siempre bloqueadas).
 */
export async function simularApi(page, { productos = {}, opiniones = {}, santi, enVivo } = {}) {
  const registro = { agregados: [], externas: [] }
  const items = []

  await page.context().addCookies([{ name: 'XSRF-TOKEN', value: 'prueba', domain: '127.0.0.1', path: '/' }])

  await page.route('**/*', async (route) => {
    const peticion = route.request()
    const url = new URL(peticion.url())
    if (url.hostname !== '127.0.0.1') {
      registro.externas.push(url.href)
      return route.abort()
    }
    if (!url.pathname.startsWith('/api/')) return route.continue()

    if (url.pathname === '/api/categories') {
      return route.fulfill({ json: { data: [{ id: 1, name: 'Audio', slug: 'audio', products_count: 24 }, { id: 2, name: 'Cables', slug: 'cables', products_count: 0 }] } })
    }
    if (url.pathname === '/api/products') {
      // La demora reproduce el caso real: el catálogo llega después del primer render.
      await new Promise((r) => setTimeout(r, 300))
      const pagina = Number(url.searchParams.get('page'))
      const primero = (pagina - 1) * 12 + 1
      return route.fulfill({
        json: {
          data: Array.from({ length: 12 }, (_, i) => producto(primero + i)),
          meta: { current_page: pagina, last_page: 2 },
        },
      })
    }
    if (/^\/api\/products\/[^/]+\/reviews$/.test(url.pathname)) {
      const todas = opiniones[decodeURIComponent(url.pathname.split('/')[3])] ?? []
      const pagina = Number(url.searchParams.get('page') ?? 1)
      return route.fulfill({ json: { data: todas.slice((pagina - 1) * 6, pagina * 6), meta: { current_page: pagina, last_page: Math.max(1, Math.ceil(todas.length / 6)), per_page: 6, total: todas.length }, ...resumenDe(todas) } })
    }
    if (/^\/api\/products\/[^/]+$/.test(url.pathname)) {
      const slug = decodeURIComponent(url.pathname.slice('/api/products/'.length))
      const id = Number(slug.match(/^producto-(\d+)$/)?.[1])
      const ficha = productos[slug] ?? (id ? producto(id) : null)
      return ficha
        ? route.fulfill({ json: { data: ficha } })
        : route.fulfill({ status: 404, json: { message: 'No query results for model.' } })
    }
    if (url.pathname === '/api/cart/items' && peticion.method() === 'POST') {
      const { product_id: id, product_slug: slug, quantity } = peticion.postDataJSON()
      const p = producto(id, slug && { name: productoDeCopia(slug)?.name ?? `Producto ${id}` })
      registro.agregados.push(slug ?? id)
      items.push({ id, product_id: id, quantity, subtotal: p.price * quantity, product_name: p.name, product_image: null, product: { category: 'Audio' } })
      return route.fulfill({ status: 201, json: carrito(items) })
    }
    if (url.pathname === '/api/chatbot/stream' && enVivo) {
      return route.fulfill({ contentType: 'text/event-stream', body: comoEventos(await enVivo(peticion.postDataJSON())) })
    }
    if (url.pathname === '/api/chatbot' && santi) {
      return route.fulfill(await santi(peticion.postDataJSON()))
    }
    if (url.pathname === '/api/cart') {
      return route.fulfill({ json: carrito(items) })
    }
    return route.fulfill({ status: 401, json: { message: 'Unauthenticated.' } })
  })

  return registro
}

export const ANA = { id: 7, name: 'Ana Prueba', email: 'ana@example.com', role: 'customer', is_guest: false }
/** La cuenta que abre el servidor cuando alguien compra sin registrarse. */
export const VISITA = { id: 8, name: 'Visita', email: '5b1c@visita.invalid', role: 'customer', is_guest: true }

/** Hace que la tienda encuentre abierta la cuenta de esa persona. Va después de `simularApi`. */
export const entrar = (page, persona = ANA) => page.route('**/api/cliente/perfil', (route) => route.fulfill({ json: { user: persona } }))

// Stripe simulado: lo mínimo que usa @stripe/react-stripe-js. Rechaza la tarjeta
// tantas veces como diga window.rechazos y anota cada cobro en window.cobros. window.respuesta la reemplaza.
const STRIPE_SIMULADO = `
  window.cobros = [];
  window.Stripe = () => {
    let tarjeta = null;
    const crear = () => (tarjeta = { mount() {}, destroy() {}, update() {}, on() {}, off() {} });
    return {
      elements: () => ({ create: crear, getElement: () => tarjeta, update() {} }),
      createToken() {}, createPaymentMethod() {},
      async confirmCardPayment(secreto, datos) {
        window.cobros.push({ secreto, correo: datos.payment_method.billing_details.email });
        if (window.respuesta) return window.respuesta;
        return window.cobros.length <= window.rechazos
          ? { error: { message: 'Tu tarjeta fue rechazada.' } }
          : { paymentIntent: { status: 'succeeded' } };
      },
    };
  };
`

export async function simularStripe(page, { rechazos = 0 } = {}) {
  await page.addInitScript((n) => { window.rechazos = n }, rechazos)
  await page.route('https://js.stripe.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: STRIPE_SIMULADO }))
}
