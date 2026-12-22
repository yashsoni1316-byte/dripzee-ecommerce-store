import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('dripzee_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('dripzee_token') || '');
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('dripzee_token')));

  const clearSession = useCallback(() => {
    localStorage.removeItem('dripzee_token');
    localStorage.removeItem('dripzee_user');
    setToken('');
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = localStorage.getItem('dripzee_token');
    if (!activeToken) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      localStorage.setItem('dripzee_user', JSON.stringify(data.user));
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const onUnauthorized = () => clearSession();
    window.addEventListener('dripzee:unauthorized', onUnauthorized);
    return () => window.removeEventListener('dripzee:unauthorized', onUnauthorized);
  }, [clearSession]);

  const persistSession = (newToken, newUser) => {
    localStorage.setItem('dripzee_token', newToken);
    localStorage.setItem('dripzee_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    persistSession(data.token, data.user);
    return data.user;
  };

  const register = async ({ name, email, password, phone }) => {
    const { data } = await api.post('/auth/register', { name, email, password, phone });
    persistSession(data.token, data.user);
    return data.user;
  };

  const updateProfile = async (payload) => {
    const { data } = await api.put('/auth/profile', payload);
    setUser(data.user);
    localStorage.setItem('dripzee_user', JSON.stringify(data.user));
    return data.user;
  };

  const logout = async () => {
    try {
      if (token) await api.post('/auth/logout');
    } catch {
      // Ignore network errors on stateless JWT logout
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        isAdmin: user?.role === 'admin',
        login,
        register,
        updateProfile,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
