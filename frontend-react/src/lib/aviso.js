let descarga = null;

/** La ventana de avisos pesa bastante y casi nadie la necesita al entrar, así que se baja aparte. */
function traerVentana() {
  descarga ??= import('sweetalert2').then((modulo) => modulo.default).catch((error) => {
    descarga = null;
    throw error;
  });
  return descarga;
}

/** Deja la ventana lista cuando la página ya cargó: así también se puede avisar que se cortó internet. */
export function prepararAvisos() {
  window.addEventListener('load', () => setTimeout(() => traerVentana().catch(() => {}), 1500), { once: true });
}

/** Ventana de aviso con el estilo del sitio. Si no se pudo bajar, usa la del navegador. */
export async function avisar(opciones) {
  const Swal = await traerVentana().catch(() => null);
  if (!Swal) {
    const mensaje = [opciones.title, opciones.text].filter(Boolean).join('\n\n');
    if (opciones.showCancelButton) return { isConfirmed: window.confirm(mensaje) };
    window.alert(mensaje);
    return { isConfirmed: true };
  }
  return Swal.fire({
    customClass: { popup: 'aviso' },
    confirmButtonColor: '#15130f',
    cancelButtonColor: '#5b5951',
    ...opciones,
  });
}
