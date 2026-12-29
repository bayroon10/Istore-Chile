import { Link } from 'react-router-dom';
import { Panel } from '../hooks/usePanel';
import servidor from '../lib/demo/servidor';
import AdminLayout, { ENLACE } from './AdminLayout';

const DE_PRUEBA = { api: servidor, base: '/panel' };

/** El panel para quien no tiene cuenta: las mismas páginas, con un servidor que vive en la memoria del navegador. */
export default function PanelDePrueba() {
  return (
    <Panel value={DE_PRUEBA}>
      <AdminLayout
        salida={<Link to="/" className={`${ENLACE} hover:bg-asfalto-3`}>Salir</Link>}
        aviso={(
          <p className="bg-fluor px-4 py-2.5 font-medium leading-snug max-sm:text-sm sm:px-6 lg:px-12">
            <b>Panel de prueba.</b> Los pedidos, los clientes, las opiniones y las preguntas son inventados. Cambia lo que quieras: nada llega a la tienda y al recargar todo vuelve a su lugar.
          </p>
        )}
      />
    </Panel>
  );
}
