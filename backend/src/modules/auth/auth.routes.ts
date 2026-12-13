import { Router } from 'express';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  requireAuth,
} from '../../middleware/auth.js';
import { authRateLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import { loginSchema, registerSchema, type LoginInput, type RegisterInput } from './auth.schema.js';
import { loginUser, registerUser } from './auth.service.js';

export const authRouter = Router();

authRouter.post('/register', authRateLimiter, validateBody(registerSchema), async (req, res, next) => {
  try {
    const result = await registerUser(req.body as RegisterInput);
    res.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions());
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authRateLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const result = await loginUser(req.body as LoginInput);
    res.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions());
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  const { maxAge: _maxAge, ...clearOptions } = getAuthCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, clearOptions);
  res.status(200).json({ message: 'Logged out' });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.status(200).json({ user: req.user });
});
