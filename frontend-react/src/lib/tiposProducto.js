// Reconoce qué es cada producto por su nombre. Lo usan las ilustraciones y la búsqueda de Santi.
const TIPOS_POR_NOMBRE = [
  ['inalambrico', /wireless go/i],
  ['microfono', /\bmic\b|wave:3|\bmv7/i],
  ['interfaz', /scarlett/i],
  ['buds', /\bbuds|airpods/i],
  ['brazo', /monitor arm/i],
  ['tableta', /wacom|intuos/i],
  ['camara', /facecam|webcam/i],
  ['botonera', /stream deck/i],
  ['teclado', /keyboard|keychron/i],
  ['mouse', /mouse|mx master|deathadder|superlight/i],
  ['curvo', /odyssey|curved/i],
  ['ram', /\bddr\d|trident|vengeance/i],
  ['gpu', /geforce|radeon|\brtx\b/i],
  ['disipador', /noctua|cooler/i],
  ['cpu', /ryzen|core i\d|core ultra/i],
  ['ssd', /nvme|\bsn\d{3}|\bssd\b/i],
  ['fuente', /seasonic|\d{3,4}w\b/i],
  ['placa', /maximus|\bz\d90\b|\bb\d50\b/i],
];

const TIPO_POR_CATEGORIA = [
  [/laptop|macbook/i, 'laptop'],
  [/audio/i, 'audifonos'],
  [/perif/i, 'monitor'],
];

/** Tipo del producto ('gpu', 'mouse'…) o null si no se reconoce. */
export function tipoDeProducto(nombre = '', categoria = '') {
  const buscar = (lista, texto, tipo, patron) => lista.find((fila) => fila[patron].test(texto ?? ''))?.[tipo] ?? null;
  return buscar(TIPOS_POR_NOMBRE, nombre, 0, 1) ?? buscar(TIPO_POR_CATEGORIA, categoria, 1, 0);
}

// Un monitor curvo va en el lugar del monitor, y unos audífonos chicos, en el de los audífonos.
const FAMILIAS = { curvo: 'monitor', buds: 'audifonos', inalambrico: 'microfono' };

/** Como `tipoDeProducto`, pero juntando los que cumplen la misma función. */
export function familiaDe({ name, category }) {
  const tipo = tipoDeProducto(name, category?.name);
  return FAMILIAS[tipo] ?? tipo;
}
