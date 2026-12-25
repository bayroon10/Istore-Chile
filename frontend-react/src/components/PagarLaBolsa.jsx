import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import VentanaPago from './VentanaPago';

/**
 * Abre el pago de la bolsa, con o sin cuenta. Si había una y la sesión se cerró, manda a entrar de nuevo, porque la bolsa
 * quedó allá. Después vuelve aquí.
 */
export default function PagarLaBolsa({ alCerrar }) {
  const { user, loading } = useAuth();
  const [conCuenta, setConCuenta] = useState(false);
  if (user && !conCuenta) setConCuenta(true);

  if (loading) return null;
  if (conCuenta && !user) return <Navigate to="/mi-cuenta?volver=pago" replace />;
  return <VentanaPago alCerrar={alCerrar} />;
}
