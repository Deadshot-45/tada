import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import { testPrisma } from './db.js';

export async function createUserAndToken(options: {
  name?: string;
  email: string;
  role?: Role;
}): Promise<{ userId: string; token: string }> {
  const passwordHash = await bcrypt.hash('password123', 10);
  const user = await testPrisma.user.create({
    data: {
      name: options.name ?? 'Test User',
      email: options.email,
      passwordHash,
      role: options.role ?? 'USER',
    },
  });

  const secret = process.env.JWT_SECRET ?? 'test-jwt-secret';
  const token = jwt.sign(
    {
      sub: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    secret,
    { expiresIn: '1d' },
  );

  return { userId: user.id, token };
}
