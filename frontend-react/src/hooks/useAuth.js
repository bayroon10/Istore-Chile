import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

/** Quién inició sesión, y las funciones para entrar y salir. */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return context;
}
