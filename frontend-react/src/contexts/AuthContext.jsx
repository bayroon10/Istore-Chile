import { useState, useEffect, useCallback, useRef } from 'react';
import { AuthContext } from '../hooks/useAuth';
import api from '../lib/api';
import { olvidar } from '../lib/santi/estado';

// Lo que guardaba la versión anterior de la tienda: una clave de acceso que cualquier código de la página podía leer.
const DE_ANTES = ['token_istore', 'cliente_token', 'role_istore', 'usuario_istore', 'istore_logged_in'];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Sin la cookie de la sesión no hay cuenta que buscar.
  const [loading, setLoading] = useState(() => api.getXsrfToken() !== null);
  // Cambia cada vez que alguien entra o sale, para volver a pedir la bolsa.
  const [turno, setTurno] = useState(0);
  const canal = useRef(null);
  const consulta = useRef(0);

  const cambiarCuenta = useCallback((nueva) => {
    consulta.current += 1;
    if (!nueva) olvidar();
    setUser(nueva);
    setLoading(false);
    setTurno((n) => n + 1);
    canal.current?.postMessage(nueva ? 'entrada' : 'salida');
  }, []);

  useEffect(() => {
    DE_ANTES.forEach((clave) => localStorage.removeItem(clave));
    // El aviso no trae datos de la cuenta. Solo el servidor sabe quién sigue dentro.
    const buscar = async (aviso) => {
      const numero = ++consulta.current;
      if (aviso?.data === 'salida') olvidar();
      try {
        const { user } = await api.get('/cliente/perfil');
        if (numero === consulta.current) setUser(user);
      } catch ({ status }) {
        if (numero !== consulta.current) return;
        if (status === 401) setUser(null);
        if (!status) window.addEventListener('online', buscar, { once: true });
      } finally {
        if (numero === consulta.current) {
          setLoading(false);
          if (aviso) setTurno((n) => n + 1);
        }
      }
    };
    if ('BroadcastChannel' in window) {
      canal.current = new BroadcastChannel('istore_sesion');
      canal.current.onmessage = buscar;
    }
    if (api.getXsrfToken() !== null) buscar();
    return () => {
      consulta.current += 1;
      canal.current?.close();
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
    cambiarCuenta(data.user);
  }, [cambiarCuenta]);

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
