import { createContext, useContext, useState, type ReactNode } from 'react';
import {
  clearStoredAuth,
  getStoredToken,
  getStoredUserJson,
  setStoredAuth,
} from '../api/client';
import type { AuthResponse, User } from '../types/api';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  setAuth: (auth: AuthResponse) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function parseStoredUser(): User | null {
  const raw = getStoredUserJson();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<User | null>(() => parseStoredUser());

  const setAuth = (auth: AuthResponse): void => {
    setStoredAuth(auth.token, JSON.stringify(auth.user));
    setToken(auth.token);
    setUser(auth.user);
  };

  const logout = (): void => {
    clearStoredAuth();
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, setAuth, logout }}>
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
