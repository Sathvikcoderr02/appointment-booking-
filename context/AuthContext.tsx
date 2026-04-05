import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import type { User } from '@/lib/api';
import { authApi } from '@/lib/api';

const TOKEN_KEY = 'aurora_token';
const USER_KEY = 'aurora_user';

function normalizeUser(raw: User): User {
  return {
    ...raw,
    phone: raw.phone ?? '',
    preferredCategories: Array.isArray(raw.preferredCategories) ? raw.preferredCategories : [],
  };
}

type AuthState = {
  user: User | null;
  token: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateName: (name: string) => Promise<void>;
  updateProfile: (body: { name?: string; phone?: string; preferredCategories?: string[] }) => Promise<void>;
};

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [t, u] = await Promise.all([SecureStore.getItemAsync(TOKEN_KEY), SecureStore.getItemAsync(USER_KEY)]);
        if (cancelled) return;
        if (t && u) {
          setToken(t);
          setUser(normalizeUser(JSON.parse(u) as User));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(async (t: string, u: User) => {
    const n = normalizeUser(u);
    await SecureStore.setItemAsync(TOKEN_KEY, t);
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(n));
    setToken(t);
    setUser(n);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await authApi.login({ email, password });
      await persist(res.token, res.user);
    },
    [persist]
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await authApi.register({ name, email, password });
      await persist(res.token, res.user);
    },
    [persist]
  );

  const signOut = useCallback(async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const updateProfile = useCallback(
    async (body: { name?: string; phone?: string; preferredCategories?: string[] }) => {
      if (!token) throw new Error('Not signed in');
      const { user: next } = await authApi.updateMe(token, body);
      const n = normalizeUser(next);
      await SecureStore.setItemAsync(USER_KEY, JSON.stringify(n));
      setUser(n);
    },
    [token]
  );

  const updateName = useCallback(
    async (name: string) => {
      await updateProfile({ name });
    },
    [updateProfile]
  );

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      signIn,
      signUp,
      signOut,
      updateName,
      updateProfile,
    }),
    [user, token, loading, signIn, signUp, signOut, updateName, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
