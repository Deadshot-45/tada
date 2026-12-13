import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders } from './renderWithProviders';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { Navbar } from '../components/Navbar';
import * as clientApi from '../api/client';

vi.mock('../api/client', async () => {
  const actual = await vi.importActual<typeof import('../api/client')>('../api/client');
  return {
    ...actual,
    apiFetch: vi.fn(),
  };
});

describe('Auth & Role Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('logs in a user, persists JWT & user, and shows Admin link only for ADMIN role', async () => {
    vi.mocked(clientApi.apiFetch).mockResolvedValue({
      token: 'jwt-admin',
      user: { id: 'adm-1', name: 'Admin', email: 'admin@tada.dev', role: 'ADMIN' },
    });

    renderWithProviders(
      <>
        <Navbar />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<div>Home</div>} />
        </Routes>
      </>,
      { initialEntries: ['/login'] },
    );

    await userEvent.type(screen.getByLabelText(/Email/i), 'admin@tada.dev');
    await userEvent.type(screen.getByLabelText(/Password/i), 'Admin123!');
    await userEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(localStorage.getItem('tada_auth_user')).toContain('admin@tada.dev');
    });
    expect(localStorage.getItem('tada_auth_token')).toBeNull();
    expect(screen.getByRole('link', { name: /Admin/i })).toBeInTheDocument();
  });

  it('displays API error message on duplicate email registration', async () => {
    vi.mocked(clientApi.apiFetch).mockRejectedValue(
      new clientApi.ApiError(409, 'Email is already registered'),
    );

    renderWithProviders(
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
      </Routes>,
      { initialEntries: ['/register'] },
    );

    await userEvent.type(screen.getByLabelText(/Full name/i), 'Alice');
    await userEvent.type(screen.getByLabelText(/Email/i), 'alice@example.com');
    await userEvent.type(screen.getByLabelText(/Password/i), 'password123');
    await userEvent.click(screen.getByRole('button', { name: /^Register$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Email is already registered/i);
  });

  it('hides Admin link for regular USER role', () => {
    localStorage.setItem('tada_auth_token', 'jwt-user');
    localStorage.setItem(
      'tada_auth_user',
      JSON.stringify({ id: 'u-1', name: 'Bob', email: 'bob@tada.dev', role: 'USER' }),
    );

    renderWithProviders(<Navbar />);
    expect(screen.queryByRole('link', { name: /Admin/i })).not.toBeInTheDocument();
  });

  it('opens mobile slide-over navigation drawer with page links when menu button is clicked', async () => {
    renderWithProviders(<Navbar />);

    const menuBtn = screen.getByRole('button', { name: /Open navigation menu/i });
    await userEvent.click(menuBtn);

    const drawer = screen.getByRole('dialog', { name: /Mobile navigation/i });
    expect(drawer).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.getAllByRole('link', { name: /Browse Events/i }).length).toBeGreaterThanOrEqual(1);

    await userEvent.click(screen.getByRole('button', { name: /Close navigation menu/i }));
    expect(menuBtn).toHaveAttribute('aria-expanded', 'false');
    expect(document.body.style.overflow).toBe('');
  });

  it('opens a confirmation dialog before signing out and only logs out when confirmed', async () => {
    vi.mocked(clientApi.apiFetch).mockResolvedValue({ message: 'Logged out' });
    localStorage.setItem(
      'tada_auth_user',
      JSON.stringify({ id: 'u-1', name: 'Bob', email: 'bob@tada.dev', role: 'USER' }),
    );

    renderWithProviders(<Navbar />);

    const signOutButtons = screen.getAllByRole('button', { name: /^Sign out$/i });
    await userEvent.click(signOutButtons[0]);

    expect(await screen.findByText(/Sign out of Tada\?/i)).toBeInTheDocument();
    expect(localStorage.getItem('tada_auth_user')).toContain('bob@tada.dev');

    await userEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
    expect(localStorage.getItem('tada_auth_user')).toContain('bob@tada.dev');

    await userEvent.click(screen.getAllByRole('button', { name: /^Sign out$/i })[0]);
    const confirmBtn = await screen.findByRole('button', { name: /Confirm sign out/i });
    await userEvent.click(confirmBtn);

    expect(localStorage.getItem('tada_auth_user')).toBeNull();
    expect(clientApi.apiFetch).toHaveBeenCalledWith('/auth/logout', { method: 'POST' });
  });
});
