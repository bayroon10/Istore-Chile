const LADO_MAXIMO = 1024;
const LADO_MINIATURA = 240;
// El servidor recibe hasta 900.000 caracteres.
const LARGO_MAXIMO = 880_000;

function achicar(imagen, lado, calidad) {
  const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  const pincel = lienzo.getContext('2d');
  // El JPEG no tiene transparencia: sin esto, el fondo de un PNG quedaría negro.
  pincel.fillStyle = '#fff';
  pincel.fillRect(0, 0, lienzo.width, lienzo.height);
  pincel.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  return lienzo.toDataURL('image/jpeg', calidad);
}

/** Prepara una foto en el navegador: la reduce y, al volver a dibujarla, le quita la ubicación y los demás datos ocultos. */
export async function prepararFoto(archivo) {
  let imagen;
  try {
    imagen = await createImageBitmap(archivo);
  } catch {
    throw new Error('No pude abrir ese archivo. Prueba con una foto JPG, PNG o WebP.');
  }
  const datos = [0.82, 0.6, 0.4].map((calidad) => () => achicar(imagen, LADO_MAXIMO, calidad).split(',')[1]);
  const elegida = datos.reduce((lista, crear) => (lista && lista.length <= LARGO_MAXIMO ? lista : crear()), null);
  return { datos: elegida, miniatura: achicar(imagen, LADO_MINIATURA, 0.72) };
}
