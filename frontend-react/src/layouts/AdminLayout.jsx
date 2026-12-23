import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const SECCIONES = [['/admin', 'Terminal'], ['/admin/inventario', 'Inventario'], ['/admin/pedidos', 'Pedidos']];

/** El marco de la administración: un recorrido con tres paradas bajo la barra de la tienda. */
export default function AdminLayout() {
  const { logout } = useAuth();

  const salir = async () => {
    await logout().catch(() => {});
    window.location.href = '/admin/login';
  };

  return (
    <div className="flex min-h-[calc(100svh-var(--barra))] flex-col">
      <nav aria-label="Administración" className="sobre-oscuro flex items-center gap-1 overflow-x-auto bg-asfalto px-3 py-2 text-cal sm:px-6 lg:px-12">
        {SECCIONES.map(([destino, texto]) => (
          <NavLink key={destino} to={destino} end className={({ isActive }) => `flex min-h-11 items-center rounded-chapa px-3 font-bold transition-colors sm:px-4 ${isActive ? 'bg-micro text-asfalto' : 'hover:bg-asfalto-3'}`}>{texto}</NavLink>
        ))}
        <button onClick={salir} className="ml-auto min-h-11 cursor-pointer rounded-chapa px-3 font-bold transition-colors hover:bg-asfalto-3 sm:px-4">Salir</button>
      </nav>
      <div className="flex-1"><Outlet /></div>
    </div>
  );
}
