import { lazy } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'

import Tienda from './pages/Tienda'
import Producto from './pages/Producto'
import MiCuenta from './pages/MiCuenta'
import BarraComparar from './components/BarraComparar'
import ChatAssistant from './components/ChatAssistant'
import CartDrawer from './components/CartDrawer'
import CargaDiferida from './components/CargaDiferida'
import DesplazarAlNavegar from './components/DesplazarAlNavegar'
import Fondo from './components/Fondo'
import Navbar from './components/Navbar'

// Páginas que la mayoría de las visitas no abre: se descargan solo al entrar en ellas.
const Favoritos = lazy(() => import('./pages/Favoritos'))
const Comparar = lazy(() => import('./pages/Comparar'))
const Privacidad = lazy(() => import('./pages/Privacidad'))
const Creditos = lazy(() => import('./pages/Creditos'))
const Proyecto = lazy(() => import('./pages/Proyecto'))
const Login = lazy(() => import('./pages/login'))
const AdminLayout = lazy(() => import('./layouts/AdminLayout'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Inventario = lazy(() => import('./pages/Inventario'))
const Pedidos = lazy(() => import('./pages/Pedidos'))

// ==========================================
// 🛡️ GUARDIA DE SEGURIDAD (SOLO ADMINS)
// ==========================================
function RutaProtegida({ children }) {
  const { isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen text-white text-lg">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-urban-blue border-t-transparent rounded-full animate-spin"></div>
          <span>Identificando sesión...</span>
        </div>
      </div>
    );
  }

  if (isAdmin) {
    return children;
  }

  // 🚪 "Patitas a la calle" -> Al home si no es admin
  return <Navigate to="/" />;
}

export default function App() {
  return (
    <Router>
      <DesplazarAlNavegar />
      <div className="relative isolate min-h-screen text-white">
        <Fondo />

        {/* ✨ NAVEGACIÓN FLOTANTE */}
        <Navbar />

        <main className="pt-24 pb-12 transition-all duration-500">
          <Routes>
            {/* RUTAS PÚBLICAS */}
            <Route path="/" element={<Tienda />} />
            <Route path="/tienda" element={<Tienda />} />
            <Route path="/producto/:slug" element={<Producto />} />
            <Route path="/mi-cuenta" element={<MiCuenta />} />

            {/* RUTAS CON CARGA DIFERIDA */}
            <Route element={<CargaDiferida><Outlet /></CargaDiferida>}>
              <Route path="/favoritos" element={<Favoritos />} />
              <Route path="/comparar" element={<Comparar />} />
              <Route path="/privacidad" element={<Privacidad />} />
              <Route path="/creditos" element={<Creditos />} />
              <Route path="/proyecto" element={<Proyecto />} />
              <Route path="/admin/login" element={<Login />} />

              {/* RUTAS PRIVADAS (ADMIN) */}
              <Route path="/admin" element={
                <RutaProtegida>
                  <AdminLayout />
                </RutaProtegida>
              }>
                <Route index element={<Dashboard />} />
                <Route path="inventario" element={<Inventario />} />
                <Route path="pedidos" element={<Pedidos />} />
              </Route>
            </Route>
          </Routes>
        </main>

        <BarraComparar />

        {/* 🛒 BOLSA DE COMPRAS (GLOBAL) */}
        <CartDrawer />

        {/* 🤖 ASISTENTE VIRTUAL (GLOBAL) */}
        <ChatAssistant />
      </div>
    </Router>
  )
}