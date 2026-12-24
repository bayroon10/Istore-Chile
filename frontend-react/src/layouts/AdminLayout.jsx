import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { usePanel } from '../hooks/usePanel';

const SECCIONES = [['', 'Terminal'], ['/inventario', 'Inventario'], ['/pedidos', 'Pedidos'], ['/opiniones', 'Opiniones']];
export const ENLACE = 'relative flex min-h-11 shrink-0 cursor-pointer items-center rounded-chapa px-2 font-bold transition-colors sm:px-4';

function Salir() {
  const { logout } = useAuth();

  const salir = async () => {
    await logout().catch(() => {});
    window.location.href = '/admin/login';
  };

  return <button onClick={salir} className={`${ENLACE} hover:bg-asfalto-3`}>Salir</button>;
}

/**
 * El marco de la administración: las secciones van bajo la barra de la tienda. Junto a «Opiniones» se ve cuántas
 * faltan por revisar, y esa página recibe con qué actualizarlo. El panel de prueba cambia la salida y agrega su aviso.
 */
export default function AdminLayout({ salida, aviso }) {
  const { api, base } = usePanel();
  const [porRevisar, setPorRevisar] = useState(0);

  // Si no se puede contar, el menú sirve igual: la página avisa cuando la abran.
  useEffect(() => {
    api.get('/admin/reviews?status=pending&per_page=1').then(({ meta }) => setPorRevisar(meta.total)).catch(() => {});
  }, [api]);

  return (
    <div className="flex min-h-[calc(100svh-var(--barra))] flex-col">
      <nav aria-label="Administración" className="sobre-oscuro flex items-center overflow-x-auto bg-asfalto px-3 py-2 text-cal max-sm:text-sm sm:gap-1 sm:px-6 lg:px-12">
        {SECCIONES.map(([seccion, texto]) => (
          <NavLink key={seccion} to={base + seccion} end className={({ isActive }) => `${ENLACE} ${isActive ? 'bg-micro text-asfalto' : 'hover:bg-asfalto-3'}`}>
            {texto}
            {seccion === '/opiniones' && porRevisar > 0 && <span className="min-w-5 rounded-full bg-rojo px-1 text-center text-xs leading-5 text-cal max-sm:absolute max-sm:-right-1.5 max-sm:-top-0.5 sm:ml-2 sm:min-w-6 sm:text-sm sm:leading-6">{porRevisar}<span className="sr-only"> por revisar</span></span>}
          </NavLink>
        ))}
        <div className="ml-auto shrink-0">{salida ?? <Salir />}</div>
      </nav>
      {aviso}
      <div className="flex-1"><Outlet context={setPorRevisar} /></div>
    </div>
  );
}
