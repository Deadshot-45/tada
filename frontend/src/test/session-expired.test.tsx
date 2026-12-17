import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ApiError, apiFetch, setStoredUser, setUnauthorizedHandler } from '../api/client';
import { AuthProvider, useAuth } from '../context/AuthContext';

function AuthStatusProbe() {
  const { user } = useAuth();
  return <div data-testid="auth-user">{user ? user.email : 'logged-out'}</div>;
}

describe('SESSION_EXPIRED handling', () => {
  beforeEach(() => {
    localStorage.clear();
    setUnauthorizedHandler(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setUnauthorizedHandler(null);
  });

  it('clears stored auth and triggers unauthorizedHandler when response is SESSION_EXPIRED', async () => {
    setStoredUser(JSON.stringify({ id: 'u-1', name: 'Bob', email: 'bob@tada.dev', role: 'USER' }));
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: 'SESSION_EXPIRED', error: 'SESSION_EXPIRED' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await expect(apiFetch('/bookings')).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      message: 'SESSION_EXPIRED',
      code: 'SESSION_EXPIRED',
    } satisfies Partial<ApiError>);

    expect(localStorage.getItem('tada_auth_user')).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('logs out the user in AuthProvider when apiFetch receives SESSION_EXPIRED', async () => {
    setStoredUser(JSON.stringify({ id: 'u-1', name: 'Bob', email: 'bob@tada.dev', role: 'USER' }));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: 'SESSION_EXPIRED', error: 'SESSION_EXPIRED' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    render(
      <AuthProvider>
        <AuthStatusProbe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('auth-user')).toHaveTextContent('bob@tada.dev');

    await expect(apiFetch('/auth/me')).rejects.toBeInstanceOf(ApiError);

    await waitFor(() => {
      expect(screen.getByTestId('auth-user')).toHaveTextContent('logged-out');
    });
    expect(localStorage.getItem('tada_auth_user')).toBeNull();
  });
});
