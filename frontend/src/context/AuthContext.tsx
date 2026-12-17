import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  apiFetch,
  clearStoredAuth,
  getStoredUserJson,
  setStoredUser,
  setUnauthorizedHandler,
} from '../api/client';
import type { AuthResponse, User } from '../types/api';

interface AuthContextValue {
  user: User | null;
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
  const [user, setUser] = useState<User | null>(() => parseStoredUser());

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  const setAuth = (auth: AuthResponse): void => {
    setStoredUser(JSON.stringify(auth.user));
    setUser(auth.user);
  };

  const logout = (): void => {
    clearStoredAuth();
    setUser(null);
    void apiFetch('/auth/logout', { method: 'POST' }).catch(() => undefined);
  };

  return (
    <AuthContext.Provider value={{ user, setAuth, logout }}>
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
