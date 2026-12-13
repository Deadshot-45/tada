import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { getJwtSecret } from '../../middleware/auth.js';
import type { AuthUser } from '../../types/auth.js';
import type { LoginInput, RegisterInput } from './auth.schema.js';

export interface AuthResult {
  token: string;
  user: AuthUser;
}

function signToken(user: AuthUser): string {
  const expiresIn = (process.env.JWT_EXPIRES_IN ?? '1d') as jwt.SignOptions['expiresIn'];
  return jwt.sign(
    {
      sub: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { algorithm: 'HS256', expiresIn },
  );
}

function toAuthUser(user: { id: string; name: string; email: string; role: Role }): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError(409, 'Email is already registered');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const created = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'USER',
    },
  });

  const user = toAuthUser(created);
  return { token: signToken(user), user };
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const found = await prisma.user.findUnique({ where: { email: input.email } });
  if (!found) {
    throw new AppError(401, 'Invalid email or password');
  }

  const valid = await bcrypt.compare(input.password, found.passwordHash);
  if (!valid) {
    throw new AppError(401, 'Invalid email or password');
  }

  const user = toAuthUser(found);
  return { token: signToken(user), user };
}
