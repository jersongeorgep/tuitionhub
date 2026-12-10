'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, getAuthToken, setAuthToken } from '@/lib/api';
import type { User } from '@/lib/types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  loginWithCredentials: (email: string, password: string) => Promise<User>;
  demoLogin: (email: string) => Promise<User>;
  registerAccount: (payload: Record<string, unknown>) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const DEMO_ACCOUNTS = [
  {
    label: 'Student (Doha School Seat)',
    sub: 'Yusuf Al-Thani • Year 4 • Doha Intl Academy',
    email: 'yusuf.student@example.qa',
    route: '/student',
  },
  {
    label: 'Student (Free Explorer)',
    sub: 'Omar Hassan • Preview + Upgrade Gate',
    email: 'omar.free@example.qa',
    route: '/student',
  },
  {
    label: 'Parent (2 Children in Doha)',
    sub: 'Khalid Al-Thani • Yusuf & Maryam Portal',
    email: 'khalid.parent@example.qa',
    route: '/parent',
  },
  {
    label: 'School Principal (Qatar ERP)',
    sub: 'Dr. Fatima • Doha International Academy',
    email: 'principal@dohaintl.edu.qa',
    route: '/school',
  },
  {
    label: 'Tuition Center Director',
    sub: 'Mr. Faisal • Doha Smart Tuition Center',
    email: 'tuition@dohasmart.qa',
    route: '/tuition',
  },
  {
    label: 'Qatar SaaS Super-Admin',
    sub: 'Jerson • Multi-Currency & AI Control Plane',
    email: 'admin@schooltutoin.qa',
    route: '/admin',
  },
];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ user: User }>('/auth/me');
      setUser(data.user);
    } catch {
      setAuthToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const loginWithCredentials = async (email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const demoLogin = async (email: string) => {
    const data = await apiFetch<{ token: string; user: User }>('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    setAuthToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const registerAccount = async (payload: Record<string, unknown>) => {
    const data = await apiFetch<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        refreshUser,
        loginWithCredentials,
        demoLogin,
        registerAccount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
