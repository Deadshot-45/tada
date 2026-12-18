import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn(),
  setItemAsync: vi.fn(),
  deleteItemAsync: vi.fn(),
}));

import {
  ApiError,
  apiFetch,
  clearStoredAuth,
  getStoredToken,
  saveAuthSession,
  setStorageAdapter,
  setUnauthorizedHandler,
} from '../api/client';

describe('mobile apiFetch client', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    setStorageAdapter({
      getItem: async (key) => store.get(key) ?? null,
      setItem: async (key, value) => {
        store.set(key, value);
      },
      deleteItem: async (key) => {
        store.delete(key);
      },
    });
    vi.restoreAllMocks();
  });

  it('attaches Bearer token from storage when present', async () => {
    await saveAuthSession('jwt-123', JSON.stringify({ id: 'u1' }));

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await apiFetch('/events', {}, 'http://localhost:4000/api');

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer jwt-123');
  });

  it('throws ApiError with server message on non-OK response and clears auth', async () => {
    await saveAuthSession('jwt-123', '{}');
    await clearStoredAuth();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: 'Invalid credentials' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await expect(
      apiFetch('/auth/login', { method: 'POST', body: '{}' }, 'http://localhost:4000/api'),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      message: 'Invalid credentials',
    } satisfies Partial<ApiError>);
  });

  it('clears stored auth and triggers unauthorizedHandler when /auth/me returns 401 SESSION_EXPIRED', async () => {
    await saveAuthSession('expired-jwt', JSON.stringify({ id: 'u1' }));
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: 'Session expired', code: 'SESSION_EXPIRED' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await expect(
      apiFetch('/auth/me', {}, 'http://localhost:4000/api'),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      message: 'Session expired',
      code: 'SESSION_EXPIRED',
    } satisfies Partial<ApiError>);

    expect(await getStoredToken()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    setUnauthorizedHandler(null);
  });
});
