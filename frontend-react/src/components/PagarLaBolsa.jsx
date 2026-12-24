import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import VentanaPago from './VentanaPago';

/** Abre el pago de la bolsa. Hace falta una cuenta: si no hay, manda a la página de ingreso, que después vuelve aquí. */
export default function PagarLaBolsa({ alCerrar }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <VentanaPago alCerrar={alCerrar} /> : <Navigate to="/mi-cuenta?volver=pago" replace />;
}
