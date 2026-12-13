import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { getAuthCookieOptions } from '../src/middleware/auth.js';
import { registerSchema } from '../src/modules/auth/auth.schema.js';
import { createEventSchema, isSafeImageUrl } from '../src/modules/events/events.schema.js';

describe('Security Controls', () => {
  it('sets Helmet security headers and disables x-powered-by', async () => {
    const app = createApp();
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
  });

  it('rejects JWTs with unsupported algorithms or invalid claims', async () => {
    const prevSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-secret-with-at-least-32-characters-long';
    try {
      const app = createApp();

      const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
      const payload = Buffer.from(
        JSON.stringify({ sub: 'u1', name: 'Test', email: 't@example.com', role: 'ADMIN' }),
      ).toString('base64url');
      const unsignedToken = `${header}.${payload}.`;

      const unsignedRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${unsignedToken}`);
      expect(unsignedRes.status).toBe(401);

      const badRoleToken = jwt.sign(
        { sub: 'u1', name: 'Test', email: 't@example.com', role: 'SUPERADMIN' },
        process.env.JWT_SECRET,
        { algorithm: 'HS256' },
      );
      const badRoleRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${badRoleToken}`);
      expect(badRoleRes.status).toBe(401);
    } finally {
      if (prevSecret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = prevSecret;
      }
    }
  });

  it('enforces minimum 8-character passwords on registration', () => {
    const shortResult = registerSchema.safeParse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'short7',
    });
    expect(shortResult.success).toBe(false);

    const validResult = registerSchema.safeParse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password123',
    });
    expect(validResult.success).toBe(true);
  });

  it('allows only safe image URLs and rejects javascript:/html data URIs', () => {
    expect(isSafeImageUrl('https://cdn.example.com/poster.png')).toBe(true);
    expect(isSafeImageUrl('/images/poster.jpg')).toBe(true);
    expect(isSafeImageUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);

    expect(isSafeImageUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeImageUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeImageUrl('//evil.example.com/x.png')).toBe(false);

    const invalidEvent = createEventSchema.safeParse({
      name: 'Test Event',
      venue: 'Main Hall',
      category: 'concert',
      imageUrl: 'javascript:alert(1)',
      dateTime: new Date(Date.now() + 86400_000).toISOString(),
      ticketPrice: 50,
      totalSeats: 100,
    });
    expect(invalidEvent.success).toBe(false);
  });

  it('authenticates via HttpOnly cookie and clears it on POST /api/auth/logout', async () => {
    const prevSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-secret-with-at-least-32-characters-long';
    try {
      const app = createApp();
      const validToken = jwt.sign(
        { sub: 'u-cookie', name: 'Cookie User', email: 'cookie@example.com', role: 'USER' },
        process.env.JWT_SECRET,
        { algorithm: 'HS256' },
      );

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`tada_auth_token=${validToken}`]);
      expect(meRes.status).toBe(200);
      expect(meRes.body.user).toMatchObject({
        id: 'u-cookie',
        email: 'cookie@example.com',
        role: 'USER',
      });

      const logoutRes = await request(app).post('/api/auth/logout');
      expect(logoutRes.status).toBe(200);
      const setCookieHeader = logoutRes.headers['set-cookie']?.[0] ?? '';
      expect(setCookieHeader).toContain('tada_auth_token=;');
      expect(setCookieHeader).toContain('HttpOnly');
      expect(setCookieHeader).toContain('SameSite=Lax');
    } finally {
      if (prevSecret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = prevSecret;
      }
    }
  });

  it('uses SameSite=None with Secure in production and SameSite=Lax otherwise', () => {
    const prevNodeEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'production';
      expect(getAuthCookieOptions()).toMatchObject({
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/',
      });

      process.env.NODE_ENV = 'test';
      expect(getAuthCookieOptions()).toMatchObject({
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        path: '/',
      });
    } finally {
      if (prevNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = prevNodeEnv;
      }
    }
  });
});
