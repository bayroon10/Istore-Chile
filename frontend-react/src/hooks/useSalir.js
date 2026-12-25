import { avisar } from '../lib/aviso';
import { useAuth } from './useAuth';

/** Quien compró sin crear una cuenta no puede volver a entrar: se le pregunta antes. */
const preguntar = () => avisar({
  title: '¿Salir sin guardar tu cuenta?',
  text: 'Compraste sin crear una. Si sales, no vas a poder ver tus pedidos otra vez.',
  icon: 'warning',
  showCancelButton: true,
  confirmButtonText: 'Salir igual',
  cancelButtonText: 'Volver',
});

/** Cierra la sesión. Si el servidor no contesta, la cuenta sigue abierta en este equipo: hay que avisarlo. */
export default function useSalir() {
  const { user, logout } = useAuth();
  return async () => {
    if (user?.is_guest && !(await preguntar()).isConfirmed) return;
    await logout().catch((error) => avisar({ title: 'Tu sesión sigue abierta', text: `No pudimos cerrarla. ${error.message}`, icon: 'error' }));
  };
}
