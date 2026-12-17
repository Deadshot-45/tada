import type { CookieOptions, NextFunction, Request, Response } from 'express';
import type { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { AppError } from '../lib/errors.js';
import type { AuthUser } from '../types/auth.js';

export const AUTH_COOKIE_NAME = 'tada_auth_token';

interface JwtPayload {
  sub: string;
  name: string;
  email: string;
  role: Role;
}

export function getAuthCookieOptions(): CookieOptions {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  };
}

export function clearAuthCookie(res: Response): void {
  const { maxAge: _maxAge, ...clearOptions } = getAuthCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, clearOptions);
}

export function extractCookieToken(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex === -1) continue;
    const key = pair.slice(0, eqIndex).trim();
    if (key === name) {
      const rawValue = pair.slice(eqIndex + 1).trim();
      try {
        return rawValue ? decodeURIComponent(rawValue) : null;
      } catch {
        return rawValue || null;
      }
    }
  }
  return null;
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }
  return secret;
}

export function validateSecurityEnv(): void {
  const secret = getJwtSecret();
  if (process.env.NODE_ENV === 'production' && secret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not configured');
  }
}

function isValidRole(role: unknown): role is Role {
  return role === 'USER' || role === 'ADMIN';
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const cookieToken = extractCookieToken(req.headers.cookie, AUTH_COOKIE_NAME);
  const header = req.headers.authorization;
  const bearerToken =
    header && header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : null;
  const token = cookieToken || bearerToken;

  if (!token) {
    const isMeEndpoint = req.path === '/me' || req.originalUrl?.split('?')[0].endsWith('/auth/me');
    next(
      isMeEndpoint
        ? new AppError(401, 'Session expired', 'SESSION_EXPIRED')
        : new AppError(401, 'Authentication required'),
    );
    return;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
    }) as Partial<JwtPayload>;
    if (
      typeof decoded.sub !== 'string' ||
      !decoded.sub ||
      typeof decoded.email !== 'string' ||
      typeof decoded.name !== 'string' ||
      !isValidRole(decoded.role)
    ) {
      next(new AppError(401, 'Invalid or expired token'));
      return;
    }

    const user: AuthUser = {
      id: decoded.sub,
      name: decoded.name,
      email: decoded.email,
      role: decoded.role,
    };
    req.user = user;
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError || (err as Error | undefined)?.name === 'TokenExpiredError') {
      if (cookieToken) {
        clearAuthCookie(res);
      }
      next(new AppError(401, 'Session expired', 'SESSION_EXPIRED'));
      return;
    }
    next(new AppError(401, 'Invalid or expired token'));
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError(403, 'Insufficient permissions'));
      return;
    }
    next();
  };
}
