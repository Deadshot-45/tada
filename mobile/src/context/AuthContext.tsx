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
  ApiError,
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
      let token: string | null = null;

      try {
        const [storedToken, userJson] = await Promise.all([
          getStoredToken(),
          getStoredUserJson(),
        ]);
        token = storedToken;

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
            // Ignore malformed cached user; background /auth/me will refresh
          }
        }
      } catch {
        // Storage read failed (e.g. fresh keystore init); fall through as guest
        token = null;
        if (active) {
          setUser(null);
        }
      } finally {
        // Unblock app startup immediately after local hydration so slow/offline
        // networks never stall the splash screen.
        if (active) {
          setIsLoading(false);
        }
      }

      if (!token) return;

      try {
        const freshUser = await fetchMeApi();
        if (active) {
          setUser(freshUser);
          await saveAuthSession(token, JSON.stringify(freshUser));
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          await clearStoredAuth();
          if (active) {
            setUser(null);
          }
        }
        // Preserve cached session on transient/offline network errors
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
