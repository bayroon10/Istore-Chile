import Swal from 'sweetalert2';

/** Ventana de aviso con el estilo del sitio. */
export const avisar = (opciones) => Swal.fire({
  customClass: { popup: 'aviso' },
  confirmButtonColor: '#15130f',
  cancelButtonColor: '#5b5951',
  ...opciones,
});
