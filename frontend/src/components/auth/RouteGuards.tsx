import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { User } from '../../types/api';

interface ProtectedRouteProps {
  children?: ReactNode;
  requiredRole?: User['role'];
  redirectTo?: string;
}

/**
 * Restricts access to authenticated users, and optionally a specific role.
 * Unauthenticated users are redirected to `/login`; unauthorized roles redirect to `/`.
 */
export function ProtectedRoute({
  children,
  requiredRole,
  redirectTo = '/login',
}: ProtectedRouteProps) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to={redirectTo} replace state={{ from: location }} />;
  }

  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to="/" replace />;
  }

  return <>{children ?? <Outlet />}</>;
}

interface PublicOnlyRouteProps {
  children?: ReactNode;
  redirectTo?: string;
}

/**
 * Prevents already-authenticated users from opening guest-only pages (e.g. `/login`, `/register`).
 */
export function PublicOnlyRoute({
  children,
  redirectTo = '/',
}: PublicOnlyRouteProps) {
  const { user } = useAuth();

  if (user) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children ?? <Outlet />}</>;
}
