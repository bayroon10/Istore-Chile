import { estadoDe } from '../terminal.js';
import crearDatos from './datos.js';
import crearExcel from './excel.js';

// El servidor del panel de prueba. Recibe las mismas peticiones que Laravel y responde con las mismas reglas, pero vive
// en la memoria del navegador: no manda nada a ninguna parte y al recargar la página vuelve a empezar.

const DEMORA = 180;
const COBRADOS = ['paid', 'processing', 'shipped', 'delivered'];
const FECHAS = ['paid_at', 'processing_at', 'shipped_at', 'delivered_at'];
const DIAS = ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'];

const { productos, pedidos, opiniones, temas } = crearDatos();
const categorias = [...new Map(productos.map(({ category }) => [category.id, category])).values()];

const falla = (status, mensaje, data) => Object.assign(new Error(mensaje), { status, data });

function buscar(lista, id) {
  const encontrado = lista.find((elemento) => elemento.id === id);
  if (!encontrado) throw falla(404, 'Eso ya no está en la tienda.');
  return encontrado;
}

function quitar(lista, id) {
  lista.splice(lista.indexOf(buscar(lista, id)), 1);
}

function paginar(lista, parametros) {
  const porPagina = Number(parametros.get('per_page') ?? 15);
  const pagina = Number(parametros.get('page') ?? 1);
  return {
    data: lista.slice((pagina - 1) * porPagina, pagina * porPagina),
    meta: { current_page: pagina, last_page: Math.max(1, Math.ceil(lista.length / porPagina)), per_page: porPagina, total: lista.length },
  };
}

const sumar = (lista) => lista.reduce((suma, { total }) => suma + total, 0);
const cobrados = () => pedidos.filter(({ status }) => COBRADOS.includes(status));

function semana() {
  return DIAS.map((_, i) => {
    const dia = new Date();
    dia.setDate(dia.getDate() - 6 + i);
    return {
      dia: DIAS[dia.getDay()],
      fecha: dia.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit' }).replace('-', '/'),
      ingresos: sumar(cobrados().filter(({ created_at: fecha }) => new Date(fecha).toDateString() === dia.toDateString())),
    };
  });
}

// Lo que cada cliente pagó con su tarjeta. Si el equipo da un pedido por pagado, no hay plata que devolver.
const conTarjeta = new Set(cobrados().map(({ id }) => id));

const cuantoQueda = ({ name, stock }) => (stock <= 0 ? `«${name}» se agotó.` : stock === 1 ? `Solo queda 1 unidad de «${name}».` : `Solo quedan ${stock} unidades de «${name}».`);

/** Un pedido cancelado devuelve sus unidades y el pago. Uno que se reactiva las toma otra vez, si alcanzan. */
function cambiarEstado(id, status) {
  const pedido = buscar(pedidos, id);
  if (pedido.status === status) return pedido;
  if (pedido.refunded_at) throw falla(409, 'El pago de este pedido ya se devolvió, así que no se puede reactivar.');

  const lleva = pedido.items
    .map(({ product_id: producto, quantity }) => [productos.find((p) => p.id === producto), quantity])
    .filter(([producto]) => producto);
  if (pedido.status === 'cancelled') {
    const falta = lleva.find(([{ stock }, cuantas]) => stock < cuantas);
    if (falta) throw falla(409, `${cuantoQueda(falta[0])} No alcanza para reactivar este pedido.`);
    lleva.forEach(([producto, cuantas]) => { producto.stock -= cuantas; });
  } else if (status === 'cancelled') {
    lleva.forEach(([producto, cuantas]) => { producto.stock += cuantas; });
    if (COBRADOS.includes(pedido.status) && conTarjeta.has(id)) pedido.refunded_at = new Date().toISOString();
  }
  Object.assign(pedido, { status, status_label: estadoDe(pedido, status).nombre, refundable: COBRADOS.includes(status) });

  // Si volvió atrás, las etapas que ya no tiene pierden su fecha. La del pago queda.
  const etapa = COBRADOS.indexOf(status);
  if (etapa >= 0) {
    FECHAS.forEach((campo, i) => { if (i > etapa) pedido[campo] = null; });
    const ahora = new Date().toISOString();
    pedido.paid_at ??= ahora;
    pedido[FECHAS[etapa]] ??= ahora;
  }
  return pedido;
}

/** Lo que trae el formulario de un producto. Al editar llegan solo los campos que cambiaron. */
function leerFormulario(formulario) {
  const cambios = {};
  for (const [campo, valor] of formulario) {
    if (campo === 'category_id') cambios.category = buscar(categorias, Number(valor));
    else if (campo === 'image') cambios.primary_image_url = URL.createObjectURL(valor);
    else if (campo === 'price' || campo === 'compare_price' || campo === 'stock') cambios[campo] = valor === '' ? null : Number(valor);
    else if (campo !== '_method') cambios[campo] = valor.trim();
  }
  if (cambios.name === '') throw falla(422, 'Falta completar un dato.', { errors: { name: ['The name field is required.'] } });
  return cambios;
}

function crearProducto(formulario) {
  const id = Math.max(0, ...productos.map((producto) => producto.id)) + 1;
  const producto = { id, slug: `producto-de-prueba-${id}`, compare_price: null, primary_image_url: null, ...leerFormulario(formulario) };
  productos.unshift(producto);
  return producto;
}

/** Si la opinión cambió desde que se leyó, no se publica algo que nadie revisó. */
function revisarOpinion(id, { is_approved, updated_at }) {
  const opinion = buscar(opiniones, id);
  if (opinion.updated_at !== updated_at) throw falla(409, 'Esta opinión cambió mientras la leías. Recarga la página para ver cómo quedó.');
  return Object.assign(opinion, { is_approved, updated_at: new Date().toISOString() });
}

const RUTAS = {
  'GET /estadisticas': () => ({ kpis: { total_revenue: sumar(cobrados()), total_orders: cobrados().length } }),
  'GET /admin/stats/sales-trend': semana,
  'GET /admin/stats/santi': () => ({ data: temas }),
  'GET /categories': () => ({ data: categorias }),

  'GET /products': ({ parametros }) => paginar(productos, parametros),
  'POST /products': ({ cuerpo }) => ({ data: crearProducto(cuerpo) }),
  'POST /products/:id': ({ id, cuerpo }) => ({ data: Object.assign(buscar(productos, id), leerFormulario(cuerpo)) }),
  'PUT /products/:id': ({ id, cuerpo: { stock } }) => ({ data: Object.assign(buscar(productos, id), { stock }) }),
  'DELETE /products/:id': ({ id }) => quitar(productos, id),

  'GET /admin/orders': ({ parametros }) => paginar(pedidos, parametros),
  'PUT /admin/orders/:id/status': ({ id, cuerpo }) => ({ data: cambiarEstado(id, cuerpo.status) }),

  'GET /admin/reviews': ({ parametros }) => paginar(opiniones.filter(({ is_approved: publicada }) => parametros.get('status') !== 'pending' || !publicada), parametros),
  'PUT /admin/reviews/:id': ({ id, cuerpo }) => ({ data: revisarOpinion(id, cuerpo) }),
  'DELETE /admin/reviews/:id': ({ id }) => quitar(opiniones, id),
};

const esperar = () => new Promise((listo) => { setTimeout(listo, DEMORA); });

async function pedir(metodo, direccion, cuerpo) {
  await esperar();
  const [camino, consulta] = direccion.split('?');
  const responder = RUTAS[`${metodo} ${camino.replace(/\/\d+/, '/:id')}`];
  if (!responder) throw falla(404, 'El panel de prueba no tiene esta función.');
  // Una copia, como la que llegaría por la red: cambiarla no cambia lo que guarda el servidor.
  return structuredClone(responder({ id: Number(camino.match(/\/(\d+)/)?.[1]), cuerpo, parametros: new URLSearchParams(consulta) }));
}

/** La misma planilla que entrega el servidor de verdad: `App\Exports\ProductsExport`. */
async function planilla() {
  await esperar();
  const filas = productos.toSorted((a, b) => a.id - b.id).map(({ id, name, category, price, stock }) => [id, name, category?.name ?? 'Sin Categoría', price, stock]);
  return crearExcel([['ID', 'Nombre del Producto', 'Categoría', 'Precio ($)', 'Stock Actual'], ...filas], { hoja: 'Inventario', anchos: [6, 44, 16, 13, 13] });
}

/** Cómo van los pedidos y la semana en este momento, sin esperar. */
export const mirar = () => structuredClone({ pedidos, semana: semana() });

export default {
  get: (direccion) => pedir('GET', direccion),
  post: (direccion, cuerpo) => pedir('POST', direccion, cuerpo),
  put: (direccion, cuerpo) => pedir('PUT', direccion, cuerpo),
  delete: (direccion) => pedir('DELETE', direccion),
  archivo: planilla,
};
