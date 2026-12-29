import { Link } from 'react-router-dom';
import Footer from '../components/Footer';
import SeFue from '../components/SeFue';

export default function NoEncontrada() {
  return (
    <>
      <SeFue titulo="Se te pasó la micro" texto="Esta página no existe o cambió de dirección. La próxima parada es el catálogo.">
        <Link to="/#catalogo" className="boton boton-micro">Ir al catálogo</Link>
        <Link to="/" className="boton boton-linea">Volver al inicio</Link>
      </SeFue>
      <Footer />
    </>
  );
}
