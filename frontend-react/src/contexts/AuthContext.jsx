import { useState, useEffect, useCallback } from 'react';
import { AuthContext } from '../hooks/useAuth';
import api from '../lib/api';

// Lo que guardaba la versión anterior de la tienda: una clave de acceso que cualquier código de la página podía leer.
const DE_ANTES = ['token_istore', 'cliente_token', 'role_istore', 'usuario_istore', 'istore_logged_in'];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Sin la cookie de la sesión no hay cuenta que buscar.
  const [loading, setLoading] = useState(() => api.getXsrfToken() !== null);
  // Cambia cada vez que alguien entra o sale, para volver a pedir la bolsa.
  const [turno, setTurno] = useState(0);

  const cambiarCuenta = useCallback((nueva) => {
    setUser(nueva);
    setTurno((n) => n + 1);
  }, []);

  useEffect(() => {
    DE_ANTES.forEach((clave) => localStorage.removeItem(clave));
    if (api.getXsrfToken() === null) return undefined;

    let vigente = true;
    const buscar = () => api.get('/cliente/perfil')
      .then((data) => vigente && setUser(data.user))
      // Sin estado no hubo respuesta: se busca de nuevo cuando vuelva internet.
      .catch(({ status }) => vigente && !status && window.addEventListener('online', buscar, { once: true }))
      .finally(() => vigente && setLoading(false));
    buscar();
    return () => {
      vigente = false;
      window.removeEventListener('online', buscar);
    };
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    const alVencer = () => cambiarCuenta(null);
    window.addEventListener('auth:expired', alVencer);
    return () => window.removeEventListener('auth:expired', alVencer);
  }, [user, cambiarCuenta]);

  const entrar = useCallback(async (ruta, datos) => {
    const data = await api.post(ruta, datos);
    api.forgetSessionId();
    return data;
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await entrar('/cliente/login', { email, password });
    cambiarCuenta(data.user);
  }, [entrar, cambiarCuenta]);

  const register = useCallback(async (name, email, password) => {
    const data = await entrar('/cliente/registro', { name, email, password });
    cambiarCuenta(data.user);
  }, [entrar, cambiarCuenta]);

  // Para comprar sin registrarse: el servidor abre una cuenta sin datos, que después se puede guardar.
  const enterAsGuest = useCallback(async () => {
    const data = await entrar('/cliente/visita', {});
    cambiarCuenta(data.user);
  }, [entrar, cambiarCuenta]);

  const keepAccount = useCallback(async (datos) => {
    const data = await api.put('/cliente/visita', datos);
    setUser(data.user);
  }, []);

  const adminLogin = useCallback(async (email, password) => {
    const data = await entrar('/login', { email, password });
    const perfil = await api.get('/cliente/perfil').catch(() => null);
    cambiarCuenta(perfil?.user ?? { name: data.usuario, role: data.role });
    return data;
  }, [entrar, cambiarCuenta]);

  const logout = useCallback(async () => {
    try {
      await api.post('/logout');
    } catch (error) {
      // 401: ya estaba cerrada. Con otro problema sigue abierta, y hay que decirlo.
      if (error.status !== 401) throw error;
    }
    cambiarCuenta(null);
  }, [cambiarCuenta]);

  const value = {
    user,
    turno,
    loading,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'admin',
    login,
    adminLogin,
    register,
    enterAsGuest,
    keepAccount,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
