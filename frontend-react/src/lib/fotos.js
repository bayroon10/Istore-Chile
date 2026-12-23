import fotos from '../data/fotos.json' with { type: 'json' };

// Servicios que devuelven una foto al azar o un cuadro de relleno, no el producto.
const FOTO_DE_RELLENO = /picsum\.photos|placehold\.co|via\.placeholder\.com/;

/** true si la tienda tiene una foto propia del producto. */
export const tieneFotoPropia = (src) => Boolean(src?.trim()) && !FOTO_DE_RELLENO.test(src);

/** Foto referencial que viaja con el sitio, en dos tamaños y con la máscara de su muro, o null si no hay para ese producto. */
export function fotoReferencial(nombre) {
  const archivo = fotos[nombre];
  if (!archivo) return null;
  const base = `/fotos/${archivo}`;
  return { archivo, chica: `${base}-400.webp`, grande: `${base}-800.webp`, muro: `${base}-muro.webp` };
}
