import { describe, expect, it, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders } from './renderWithProviders';
import { ProtectedRoute, PublicOnlyRoute } from '../components/auth/RouteGuards';

describe('RouteGuards (PublicOnlyRoute & ProtectedRoute)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('redirects authenticated users away from /login and /register to /', () => {
    localStorage.setItem('tada_auth_token', 'jwt-user');
    localStorage.setItem(
      'tada_auth_user',
      JSON.stringify({ id: 'u-1', name: 'Bob', email: 'bob@tada.dev', role: 'USER' }),
    );

    renderWithProviders(
      <Routes>
        <Route path="/" element={<div>Home View</div>} />
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <div>Login Form</div>
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <div>Register Form</div>
            </PublicOnlyRoute>
          }
        />
      </Routes>,
      { initialEntries: ['/login'] },
    );

    expect(screen.getByText('Home View')).toBeInTheDocument();
    expect(screen.queryByText('Login Form')).not.toBeInTheDocument();

    renderWithProviders(
      <Routes>
        <Route path="/" element={<div>Home View</div>} />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <div>Register Form</div>
            </PublicOnlyRoute>
          }
        />
      </Routes>,
      { initialEntries: ['/register'] },
    );

    expect(screen.queryByText('Register Form')).not.toBeInTheDocument();
  });

  it('allows unauthenticated users on /login and /register, and redirects them from protected routes to /login', () => {
    renderWithProviders(
      <Routes>
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <div>Login Form</div>
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/bookings"
          element={
            <ProtectedRoute>
              <div>My Bookings</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      { initialEntries: ['/bookings'] },
    );

    expect(screen.getByText('Login Form')).toBeInTheDocument();
    expect(screen.queryByText('My Bookings')).not.toBeInTheDocument();
  });

  it('redirects non-admin users away from ADMIN routes and allows ADMIN users', () => {
    localStorage.setItem('tada_auth_token', 'jwt-user');
    localStorage.setItem(
      'tada_auth_user',
      JSON.stringify({ id: 'u-1', name: 'Bob', email: 'bob@tada.dev', role: 'USER' }),
    );

    renderWithProviders(
      <Routes>
        <Route path="/" element={<div>Home View</div>} />
        <Route path="/login" element={<div>Login Form</div>} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute requiredRole="ADMIN">
              <div>Admin Dashboard</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      { initialEntries: ['/admin'] },
    );

    expect(screen.getByText('Home View')).toBeInTheDocument();
    expect(screen.queryByText('Admin Dashboard')).not.toBeInTheDocument();

    localStorage.setItem('tada_auth_token', 'jwt-admin');
    localStorage.setItem(
      'tada_auth_user',
      JSON.stringify({ id: 'a-1', name: 'Alice', email: 'alice@tada.dev', role: 'ADMIN' }),
    );

    renderWithProviders(
      <Routes>
        <Route path="/" element={<div>Home View</div>} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute requiredRole="ADMIN">
              <div>Admin Dashboard</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      { initialEntries: ['/admin'] },
    );

    expect(screen.getByText('Admin Dashboard')).toBeInTheDocument();
  });
});
