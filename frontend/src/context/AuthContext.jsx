/**
 * Archivo: frontend/src/context/AuthContext.jsx
 * Qué es: Control de sesión del usuario
 * Para qué sirve: Recuerda qué usuario del equipo inició sesión, guarda su permiso de acceso y le permite salir.
 */

import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest('/auth/me', { auth: true })
      .then((data) => {
        setUser(data.user);
        localStorage.setItem('cicloregistro_user', JSON.stringify(data.user));
      })
      .catch(() => {
        // Si estamos offline pero había sesión guardada, permitir lectura offline autorizada
        const cachedUser = localStorage.getItem('cicloregistro_user');
        if (!navigator.onLine && cachedUser) {
          setUser(JSON.parse(cachedUser));
        } else {
          setToken('');
          localStorage.removeItem('cicloregistro_user');
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(correo, password) {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: { correo, password },
    });
    setToken(data.token);
    localStorage.setItem('cicloregistro_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }

  function logout() {
    setToken('');
    localStorage.removeItem('cicloregistro_user');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
