import { rateLimit } from 'express-rate-limit';

const isTestEnv = (): boolean =>
  process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTestEnv,
  message: { error: 'Too many requests, please try again later.' },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTestEnv,
  message: { error: 'Too many authentication attempts, please try again later.' },
});

export const holdRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTestEnv,
  message: { error: 'Too many seat hold requests, please slow down.' },
});
