import { lazy } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'

import Tienda from './pages/Tienda'
import Producto from './pages/Producto'
import BarraComparar from './components/BarraComparar'
import CartDrawer from './components/CartDrawer'
import CargaDiferida from './components/CargaDiferida'
import DesplazarAlNavegar from './components/DesplazarAlNavegar'
import Navbar from './components/Navbar'
import Lanzador from './components/santi/Lanzador'

// Páginas que la mayoría de las visitas no abre: se descargan solo al entrar en ellas.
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

// Las mismas páginas para quien administra la tienda y para quien prueba el panel sin cuenta.
const PAGINAS_DEL_PANEL = (
  <>
    <Route index element={<Dashboard />} />
    <Route path="inventario" element={<Inventario />} />
    <Route path="pedidos" element={<Pedidos />} />
    <Route path="opiniones" element={<Opiniones />} />
  </>
)

// ==========================================
// 🛡️ GUARDIA DE SEGURIDAD (SOLO ADMINS)
// ==========================================
function RutaProtegida({ children }) {
  const { isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <div role="status" className="flex min-h-[70vh] flex-col items-center justify-center gap-4 text-lg font-bold">
        <span className="size-12 animate-spin rounded-full border-4 border-current border-t-transparent" />
        Identificando sesión...
      </div>
    );
  }

  if (isAdmin) {
    return children;
  }

  // 🚪 A la entrada, donde también se ofrece el panel de prueba
  return <Navigate to="/admin/login" replace />;
}

export default function App() {
  return (
    <Router>
      <DesplazarAlNavegar />
      <div className="min-h-screen">
        <Navbar />

        <main className="pt-(--barra)">
          <Routes>
            {/* RUTAS PÚBLICAS */}
            <Route path="/" element={<Tienda />} />
            <Route path="/tienda" element={<Tienda />} />
            <Route path="/producto/:slug" element={<Producto />} />

            {/* RUTAS CON CARGA DIFERIDA */}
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

              {/* RUTAS PRIVADAS (ADMIN) */}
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

        <CartDrawer />

        <Lanzador />
      </div>
    </Router>
  )
}
