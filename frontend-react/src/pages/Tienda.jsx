import { useSearchParams } from 'react-router-dom';
import Footer from '../components/Footer';
import Portada from '../components/Portada';
import VentanaPago from '../components/VentanaPago';
import ArmaTuSetup from '../components/inicio/ArmaTuSetup';
import Catalogo from '../components/inicio/Catalogo';
import Fachadas from '../components/inicio/Fachadas';
import PorDentro from '../components/inicio/PorDentro';
import PreguntaSanti from '../components/inicio/PreguntaSanti';

export default function Tienda() {
  // La bolsa manda aquí con ?checkout=true. Al cerrar se quita, para que recargar no vuelva a abrir el pago.
  const [parametros, setParametros] = useSearchParams();

  return (
    <>
      {parametros.get('checkout') === 'true' && <VentanaPago alCerrar={() => setParametros({}, { replace: true })} />}
      <Portada />
      <Fachadas />
      <Catalogo />
      <PreguntaSanti />
      <ArmaTuSetup />
      <PorDentro />
      <Footer />
    </>
  );
}
