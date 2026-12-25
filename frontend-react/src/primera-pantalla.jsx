import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import Navbar from './components/Navbar';
import { PortadaQuieta } from './components/Portada';
import { PrimeraVista } from './components/producto/Ficha';
import { AuthContext } from './hooks/useAuth';
import { CartContext } from './hooks/useCart';
import { productoDeCopia } from './lib/catalogo';

/**
 * Lo primero que se ve de una página, en HTML y con los mismos componentes de la tienda. Se dibuja al compilar, para que
 * la pantalla no quede en blanco mientras baja React. Es `inert` porque todavía no responde: React la reemplaza entera.
 */
export function dibujar(ruta) {
  const producto = productoDeCopia(ruta.replace('/producto/', ''));
  return renderToStaticMarkup(
    <StaticRouter location={ruta}>
      <AuthContext value={{ user: null }}>
        <CartContext value={{ totalItems: 0 }}>
          <div inert className="min-h-screen">
            <Navbar />
            <main className="pt-(--barra)">
              {ruta === '/' && <PortadaQuieta />}
              {producto && <PrimeraVista producto={producto} porConfirmar />}
            </main>
          </div>
        </CartContext>
      </AuthContext>
    </StaticRouter>,
  );
}
