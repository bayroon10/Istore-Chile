import { avisar } from '../lib/aviso';
import { useAuth } from './useAuth';

/** Cierra la sesión. Si el servidor no contesta, la cuenta sigue abierta en este equipo: hay que avisarlo. */
export default function useSalir() {
  const { logout } = useAuth();
  return () => logout().catch((error) => avisar({ title: 'Tu sesión sigue abierta', text: `No pudimos cerrarla. ${error.message}`, icon: 'error' }));
}
