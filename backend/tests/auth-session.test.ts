import { describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { AppError, errorHandler } from '../src/lib/errors.js';
import { AUTH_COOKIE_NAME, requireAuth } from '../src/middleware/auth.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    clearedCookies: [] as string[],
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
    clearCookie(name: string) {
      this.clearedCookies.push(name);
      return this;
    },
  };
  return res;
}

describe('Auth session expiration handling', () => {
  it('returns 401 SESSION_EXPIRED on /me when no token/cookie is present', () => {
    const req = {
      headers: {},
      path: '/me',
      originalUrl: '/api/auth/me',
    } as Request;
    const res = createMockRes();
    const next = vi.fn();

    requireAuth(req, res as unknown as Response, next as NextFunction);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0] as AppError;
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(401);
    expect(err.message).toBe('Session expired');
    expect(err.code).toBe('SESSION_EXPIRED');

    errorHandler(err, req, res as unknown as Response, next as NextFunction);
    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ error: 'Session expired', code: 'SESSION_EXPIRED' });
  });

  it('clears cookie and returns 401 SESSION_EXPIRED when cookie JWT is expired', () => {
    process.env.JWT_SECRET = 'test-secret-key-for-unit-tests-1234';
    const expiredToken = jwt.sign(
      { sub: 'u1', name: 'Test', email: 't@example.com', role: 'USER' },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: -10 },
    );

    const req = {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${expiredToken}` },
      path: '/me',
      originalUrl: '/api/auth/me',
    } as Request;
    const res = createMockRes();
    const next = vi.fn();

    requireAuth(req, res as unknown as Response, next as NextFunction);

    expect(res.clearedCookies).toContain(AUTH_COOKIE_NAME);
    const err = next.mock.calls[0][0] as AppError;
    expect(err.statusCode).toBe(401);
    expect(err.message).toBe('Session expired');
    expect(err.code).toBe('SESSION_EXPIRED');
  });
});
