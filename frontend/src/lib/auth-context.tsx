import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, setAccessToken } from './api';
import type { AuthUser } from './types';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  canWrite: boolean;
  canManage: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await apiFetch<{ accessToken: string; user: AuthUser }>('/api/auth/refresh', {
          method: 'POST',
          skipAuthRetry: true,
        });
        if (mounted) {
          setAccessToken(res.accessToken);
          setUser(res.user);
        }
      } catch {
        if (mounted) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiFetch<{ accessToken: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuthRetry: true,
    });
    setAccessToken(res.accessToken);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST', skipAuthRetry: true });
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  const role = user?.role;
  const canWrite =
    role === 'ADMIN' ||
    role === 'INVENTORY_MANAGER' ||
    role === 'DEPARTMENT_LEAD' ||
    role === 'STOREKEEPER';
  const canManage = role === 'ADMIN' || role === 'INVENTORY_MANAGER' || role === 'DEPARTMENT_LEAD';
  const isAdmin = role === 'ADMIN';

  return (
    <AuthContext.Provider value={{ user, isLoading, canWrite, canManage, isAdmin, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

