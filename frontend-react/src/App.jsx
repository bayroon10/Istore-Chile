import { lazy, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import { useCart } from './hooks/useCart'

import Tienda from './pages/Tienda'
import Producto from './pages/Producto'
import BarraComparar from './components/BarraComparar'
import CartDrawer from './components/CartDrawer'
import CargaDiferida from './components/CargaDiferida'
import Cargando from './components/Cargando'
import DesplazarAlNavegar from './components/DesplazarAlNavegar'
import Navbar from './components/Navbar'
import Lanzador from './components/santi/Lanzador'
import { repetirToque } from './lib/toque'

// Estas páginas se descargan solo cuando alguien entra a ellas.
const MiCuenta = lazy(() => import('./pages/MiCuenta'))
const Favoritos = lazy(() => import('./pages/Favoritos'))
const Comparar = lazy(() => import('./pages/Comparar'))
const Privacidad = lazy(() => import('./pages/Privacidad'))
const Creditos = lazy(() => import('./pages/Creditos'))
const Proyecto = lazy(() => import('./pages/Proyecto'))
const Recuperar = lazy(() => import('./pages/Recuperar'))
const Santi = lazy(() => import('./pages/Santi'))
const NoEncontrada = lazy(() => import('./pages/NoEncontrada'))
const Login = lazy(() => import('./pages/login'))
const AdminLayout = lazy(() => import('./layouts/AdminLayout'))
const PanelDePrueba = lazy(() => import('./layouts/PanelDePrueba'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Inventario = lazy(() => import('./pages/Inventario'))
const Pedidos = lazy(() => import('./pages/Pedidos'))
const Opiniones = lazy(() => import('./pages/Opiniones'))

// /admin y /panel usan las mismas páginas.
const PAGINAS_DEL_PANEL = (
  <>
    <Route index element={<Dashboard />} />
    <Route path="inventario" element={<Inventario />} />
    <Route path="pedidos" element={<Pedidos />} />
    <Route path="opiniones" element={<Opiniones />} />
  </>
)

// Solo deja pasar a los administradores.
function RutaProtegida({ children }) {
  const { isAdmin, loading } = useAuth();

  if (loading) return <div className="min-h-[70vh]"><Cargando>Buscando tu cuenta...</Cargando></div>;
  if (isAdmin) return children;

  // Si no es admin, va al login.
  return <Navigate to="/admin/login" replace />;
}

export default function App() {
  const { verCarrito } = useCart();
  useEffect(repetirToque, []);

  return (
    <Router>
      <DesplazarAlNavegar />
      {/* Con la bolsa abierta, lo de atrás no recibe el teclado. */}
      <div inert={verCarrito} className="min-h-screen">
        <Navbar />

        <main tabIndex={-1} className="pt-(--barra) outline-none">
          <Routes>
            {/* Páginas principales */}
            <Route path="/" element={<Tienda />} />
            <Route path="/tienda" element={<Tienda />} />
            <Route path="/producto/:slug" element={<Producto />} />

            {/* Páginas que se descargan al entrar */}
            <Route element={<CargaDiferida><Outlet /></CargaDiferida>}>
              <Route path="/mi-cuenta" element={<MiCuenta />} />
              <Route path="/favoritos" element={<Favoritos />} />
              <Route path="/comparar" element={<Comparar />} />
              <Route path="/privacidad" element={<Privacidad />} />
              <Route path="/creditos" element={<Creditos />} />
              <Route path="/proyecto" element={<Proyecto />} />
              <Route path="/santi" element={<Santi />} />
              <Route path="/recuperar" element={<Recuperar />} />
              <Route path="/panel" element={<PanelDePrueba />}>{PAGINAS_DEL_PANEL}</Route>
              <Route path="/admin/login" element={<Login />} />

              {/* Administración */}
              <Route path="/admin" element={
                <RutaProtegida>
                  <AdminLayout />
                </RutaProtegida>
              }>{PAGINAS_DEL_PANEL}</Route>

              <Route path="*" element={<NoEncontrada />} />
            </Route>
          </Routes>
        </main>

        <BarraComparar />

        <Lanzador />
      </div>

      <CartDrawer />
    </Router>
  )
}
