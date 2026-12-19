import { createContext, useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../api/http.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        const res = await apiFetch('/auth/me');
        return res?.user || null;
      } catch {
        return null;
      }
    },
    retry: false,
  });

  async function login(identifier, password) {
    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: { identifier, password },
    });
    qc.setQueryData(['auth', 'me'], res.user);
    return res.user;
  }

  async function register(payload) {
    const res = await apiFetch('/auth/register', {
      method: 'POST',
      body: payload,
    });
    qc.setQueryData(['auth', 'me'], res.user);
    return res;
  }

  async function updateProfile(payload) {
    const res = await apiFetch('/auth/profile', {
      method: 'PATCH',
      body: payload,
    });
    qc.setQueryData(['auth', 'me'], res.user);
    return res;
  }

  async function logout() {
    await apiFetch('/auth/logout', { method: 'POST' });
    qc.setQueryData(['auth', 'me'], null);
    qc.clear();
  }

  return (
    <AuthContext.Provider value={{ user: data || null, isLoading, login, register, updateProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
