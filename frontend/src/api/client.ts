const API_BASE = import.meta.env.API_BASE_URL ?? import.meta.env.VITE_API_BASE_URL ?? "/api";
const LEGACY_TOKEN_KEY = "tada_auth_token";
const USER_KEY = "tada_auth_user";

let unauthorizedHandler: (() => void) | null = null;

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

export function setStoredUser(userJson: string): void {
  localStorage.removeItem(LEGACY_TOKEN_KEY);
  localStorage.setItem(USER_KEY, userJson);
}

export function getStoredUserJson(): string | null {
  return localStorage.getItem(USER_KEY);
}

export function clearStoredAuth(): void {
  localStorage.removeItem(LEGACY_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  console.log("Base Url :", API_BASE);
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers,
  });

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
  };

  const isSessionExpired =
    data.code === "SESSION_EXPIRED" || data.error === "SESSION_EXPIRED";

  if (!response.ok || isSessionExpired) {
    if (isSessionExpired) {
      clearStoredAuth();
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
