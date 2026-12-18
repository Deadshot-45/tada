import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { AppState } from "react-native";
import {
  fetchMeApi,
  loginApi,
  logoutApi,
  registerApi,
  type LoginPayload,
  type RegisterPayload,
} from "../api/auth";
import {
  clearStoredAuth,
  getStoredToken,
  getStoredUserJson,
  saveAuthSession,
  setUnauthorizedHandler,
} from "../api/client";
import type { User } from "../types/api";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  useLayoutEffect(() => {
    if (!user) return;
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void fetchMeApi().catch(() => {
          // 401 is handled by apiFetch via clearStoredAuth + unauthorizedHandler
        });
      }
    });
    return () => {
      subscription.remove();
    };
  }, [user]);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const [token, userJson] = await Promise.all([
          getStoredToken(),
          getStoredUserJson(),
        ]);

        if (!token) {
          if (active) {
            setUser(null);
          }
          return;
        }

        if (userJson && active) {
          try {
            setUser(JSON.parse(userJson) as User);
          } catch {
            // Ignore malformed cached user; /auth/me will refresh
          }
        }

        const freshUser = await fetchMeApi();
        if (active) {
          setUser(freshUser);
          await saveAuthSession(token, JSON.stringify(freshUser));
        }
      } catch {
        await clearStoredAuth();
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    console.log("Login Context", payload);
    const auth = await loginApi(payload);
    await saveAuthSession(auth.token, JSON.stringify(auth.user));
    setUser(auth.user);
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const auth = await registerApi(payload);
    await saveAuthSession(auth.token, JSON.stringify(auth.user));
    setUser(auth.user);
  }, []);

  const logout = useCallback(async () => {
    await logoutApi().catch(() => undefined);
    await clearStoredAuth();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
