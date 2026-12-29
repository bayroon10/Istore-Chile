import catalogo from '../../data/catalogo.json' with { type: 'json' };
import { ENVIOS } from '../envios.js';
import { estadoDe } from '../terminal.js';

// Con qué parte el panel de prueba. Los productos son los de la tienda; los clientes, los pedidos y las opiniones son
// inventados, y se fechan hacia atrás desde el momento de la visita.

const HORA = 3_600_000;

const STOCK = { 'nvidia-geforce-rtx-4090-nvidia1': 0, 'framework-laptop-16-amd-framework1': 1 };

// Las etapas de un pedido y en qué parte del tiempo que lleva pasó por cada una: 1 es recién hecho y 0 es ahora.
const ETAPAS = [['paid', 'paid_at', 1], ['processing', 'processing_at', 0.8], ['shipped', 'shipped_at', 0.6], ['delivered', 'delivered_at', 0.3]];

// Estado, hace cuántas horas, cliente, calle, ciudad, región, envío y qué lleva. Del más nuevo al más antiguo.
const PEDIDOS = [
  ['pending', 0.4, 'Matías R.', 'Pasaje Imaginario 45', 'Rancagua', "O'Higgins", 'Chilexpress', { 'benq-pd3220u-32-4k-benq1': 1 }],
  ['paid', 3, 'Benjamín S.', 'Calle Inventada 120', 'Iquique', 'Tarapacá', 'Starken', { 'logitech-g-pro-x-2-headset-logi3': 1 }],
  ['paid', 8, 'Fernanda L.', 'Avenida Ficticia 880', 'La Serena', 'Coquimbo', 'Starken', { 'keychron-q3-pro-qmk-keyc1': 1, 'logitech-mx-master-3s-logi1': 1 }],
  ['processing', 26, 'Antonia V.', 'Escalera Imaginaria 17', 'Valparaíso', 'Valparaíso', 'Starken', { 'lg-gram-17-2024-lg1': 1 }],
  ['paid', 31, 'Camila M.', 'Costanera Inventada 301', 'Valdivia', 'Los Ríos', 'Starken', { 'lenovo-thinkpad-x1-carbon-lenovo1': 1 }],
  ['cancelled', 50, 'Joaquín A.', 'Diagonal Ficticia 56', 'Concepción', 'Biobío', 'Starken', { 'nvidia-geforce-rtx-4090-nvidia1': 1 }],
  ['shipped', 54, 'Diego P.', 'Avenida Inventada 1420', 'Temuco', 'Araucanía', 'Chilexpress', { 'nvidia-geforce-rtx-4090-nvidia1': 1, 'seasonic-prime-tx-1000w-seasonic1': 1 }],
  ['shipped', 74, 'Sofía G.', 'Calle Imaginaria 9', 'Punta Arenas', 'Magallanes', 'Starken', { 'bose-quietcomfort-ultra-bose1': 1 }],
  ['delivered', 99, 'Isidora C.', 'Pasaje Ficticio 233', 'Ñuñoa', 'Metropolitana', 'Retiro', { 'macbook-air-15-m2-macbook2': 1 }],
  ['delivered', 122, 'Tomás B.', 'Calle Inventada 78', 'Antofagasta', 'Antofagasta', 'Starken', { 'nvidia-geforce-rtx-4070-ti-nvidia2': 1 }],
  ['delivered', 141, 'Valentina H.', 'Camino Imaginario 610', 'Puerto Montt', 'Los Lagos', 'Chilexpress', { 'elgato-stream-deck-xl-elgato1': 1, 'elgato-wave3-plus-elgato3': 1 }],
  ['delivered', 245, 'Vicente O.', 'Avenida Ficticia 15', 'Arica', 'Arica y Parinacota', 'Starken', { 'keychron-q3-pro-qmk-keyc1': 1 }],
  ['delivered', 330, 'Josefa N.', 'Calle Inventada 402', 'Chillán', 'Ñuble', 'Starken', { 'audio-technica-ath-m50xbt2-at1': 1 }],
  ['delivered', 410, 'Martín F.', 'Pasaje Imaginario 88', 'Copiapó', 'Atacama', 'Starken', { 'samsung-990-pro-2tb-nvme-samsung2': 2 }],
];

// Quién opina, de qué producto, su nota, hace cuántas horas, si ya se publicó y lo que escribió.
const OPINIONES = [
  ['Vicente O.', 'keychron-q3-pro-qmk-keyc1', 1, 2, false, 'Yo vendo el mismo más barato. Escríbanme al +56 9 0000 0000 y lo vemos por interno.'],
  ['Tomás B.', 'nvidia-geforce-rtx-4070-ti-nvidia2', 4, 5, false, 'Corre todo en 1440p y casi no se escucha. Le bajo una huella porque es enorme: tuve que mover el disco para que cupiera.'],
  ['Josefa N.', 'audio-technica-ath-m50xbt2-at1', 2, 29, false, 'Suenan bien, pero a la hora me aprietan la cabeza. Si usas lentes, pruébalos antes.'],
  ['Isidora C.', 'macbook-air-15-m2-macbook2', 5, 60, true, 'Me aguanta el día completo sin el cargador. Y no extraño el ventilador, porque no tiene.'],
  ['Valentina H.', 'elgato-stream-deck-xl-elgato1', 3, 77, true, 'Los botones son un gusto. El programa para configurarlos me dejó botada dos veces.'],
  ['Martín F.', 'samsung-990-pro-2tb-nvme-samsung2', 5, 300, true, 'Le puse uno a mi computador y otro al de mi hermana. Ahora los dos parten antes de que uno se siente.'],
];

// De qué le hablaron a Santi: cuántas veces respondió, cuántas buscó y no había, y cuántas la IA no contestó.
const TEMAS = [
  ['Audífonos', 38, 2, 1],
  ['Notebooks', 31, 0, 1],
  ['Celulares', 1, 19, 0],
  ['Monitores', 16, 1, 0],
  ['Pedidos', 14, 0, 0],
  ['Teclados', 11, 0, 1],
  ['Envíos y retiro', 10, 0, 0],
  ['Impresoras', 0, 6, 0],
  ['Sillas', 0, 4, 0],
];

/** Un juego nuevo de datos, con las mismas formas que entrega el servidor. */
export default function crearDatos() {
  const haceHoras = (horas) => new Date(Date.now() - horas * HORA).toISOString();
  const productos = catalogo.map((producto) => ({ ...producto, stock: STOCK[producto.slug] ?? producto.stock }));
  const buscar = (slug) => productos.find((producto) => producto.slug === slug);

  // Igual que en el servidor, el número lleva la fecha y cuántos pedidos iban ese día.
  const porDia = {};
  const pedidos = PEDIDOS.toReversed().map(([status, horas, nombre, calle, ciudad, region, metodo, lleva], i) => {
    const id = i + 1;
    const created_at = haceHoras(horas);
    const dia = created_at.slice(0, 10).replaceAll('-', '');
    porDia[dia] = (porDia[dia] ?? 0) + 1;
    const items = Object.entries(lleva).map(([slug, quantity], j) => {
      const { id: product_id, name, price, primary_image_url } = buscar(slug);
      return { id: id * 10 + j, product_id, product_name: name, product_price: price, product_image: primary_image_url, quantity, subtotal: price * quantity };
    });
    const subtotal = items.reduce((suma, item) => suma + item.subtotal, 0);
    const shipping_cost = ENVIOS.find((envio) => envio.metodo === metodo).costo;
    const shipping = { name: nombre, phone: '+56 9 0000 0000', street: calle, city: ciudad, region, method: metodo };
    const etapa = ETAPAS.findIndex(([estado]) => estado === status);
    return {
      id,
      order_number: `IST-${dia}-${String(porDia[dia]).padStart(4, '0')}`,
      status,
      status_label: estadoDe({ status, shipping }).nombre,
      shipping,
      subtotal,
      shipping_cost,
      total: subtotal + shipping_cost,
      items,
      customer: { id, name: nombre },
      ...Object.fromEntries(ETAPAS.map(([, campo, parte], i) => [campo, i <= etapa ? haceHoras(horas * parte) : null])),
      refundable: etapa >= 0,
      refunded_at: null,
      created_at,
    };
  }).reverse();

  const opiniones = OPINIONES.map(([autor, slug, rating, horas, is_approved, comment], i) => ({
    id: i + 1,
    rating,
    comment,
    author: autor.split(' ')[0],
    is_approved,
    created_at: haceHoras(horas),
    updated_at: haceHoras(horas),
    product: buscar(slug),
    order_number: pedidos.find(({ customer }) => customer.name === autor).order_number,
  }));

  const temas = TEMAS.map(([topic, answered, not_found, failed]) => ({ topic, answered, not_found, failed }));

  return { productos, pedidos, opiniones, temas };
}
