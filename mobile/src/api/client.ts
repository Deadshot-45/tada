import * as SecureStore from "expo-secure-store";

export const TOKEN_KEY = "tada_auth_token";
export const USER_KEY = "tada_auth_user";

export const DEFAULT_API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ||
  "http://10.129.189.21:4000/api";

export interface StorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  deleteItem(key: string): Promise<void>;
}

const secureStoreAdapter: StorageAdapter = {
  getItem: (key) => SecureStore.getItemAsync(key),
  setItem: (key, value) => SecureStore.setItemAsync(key, value),
  deleteItem: (key) => SecureStore.deleteItemAsync(key),
};

let storageAdapter: StorageAdapter = secureStoreAdapter;
let unauthorizedHandler: (() => void) | null = null;

export function setStorageAdapter(adapter: StorageAdapter): void {
  storageAdapter = adapter;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = "ApiError";
  }
}

export async function saveAuthSession(
  token: string,
  userJson: string,
): Promise<void> {
  await Promise.all([
    storageAdapter.setItem(TOKEN_KEY, token),
    storageAdapter.setItem(USER_KEY, userJson),
  ]);
}

export async function getStoredToken(): Promise<string | null> {
  return storageAdapter.getItem(TOKEN_KEY);
}

export async function getStoredUserJson(): Promise<string | null> {
  return storageAdapter.getItem(USER_KEY);
}

export async function clearStoredAuth(): Promise<void> {
  await Promise.all([
    storageAdapter.deleteItem(TOKEN_KEY),
    storageAdapter.deleteItem(USER_KEY),
  ]);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  baseUrl: string = DEFAULT_API_BASE_URL,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }

  if (!headers.has("Authorization")) {
    const token = await getStoredToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(`${baseUrl}${path}`, {
    credentials: "include",
    ...options,
    headers,
  });

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
  };

  const isSessionExpired =
    data.code === "SESSION_EXPIRED" || data.error === "SESSION_EXPIRED";

  if (!response.ok || isSessionExpired) {
    if (
      isSessionExpired ||
      (response.status === 401 &&
        path !== "/auth/login" &&
        path !== "/auth/register")
    ) {
      await clearStoredAuth();
      unauthorizedHandler?.();
    }
    throw new ApiError(
      response.status,
      data.error ?? "Request failed",
      data.code,
    );
  }

  return data as T;
}
