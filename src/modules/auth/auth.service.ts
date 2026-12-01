import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import type { UserRow } from '../../types/index.js';
import { findUserByEmail, insertUser } from './auth.repository.js';
import type { LoginInput, SignupInput } from './auth.validation.js';

const BCRYPT_SALT_ROUNDS = 10;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(user: Pick<UserRow, 'id' | 'role'>): string {
  return jwt.sign(
    { id: user.id, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions,
  );
}

export interface SignupResult {
  user: Omit<UserRow, 'password'>;
  token: string;
}

export async function signup(input: SignupInput): Promise<SignupResult> {
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new AppError(409, 'Email is already registered');
  }

  const passwordHash = await hashPassword(input.password);
  const user = await insertUser(input, passwordHash);
  const { password: _password, ...safeUser } = user;
  return { user: safeUser, token: signToken(user) };
}

export interface LoginResult {
  token: string;
  user: { id: number; name: string; email: string; role: string };
}

export async function login(input: LoginInput): Promise<LoginResult> {
  const user = await findUserByEmail(input.email);
  const passwordMatches =
    user !== null ? await verifyPassword(input.password, user.password) : false;

  
  if (user === null || !passwordMatches) {
    throw new AppError(401, 'Invalid email or password');
  }

  return {
    token: signToken(user),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}
