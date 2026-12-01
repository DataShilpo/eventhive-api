import { query } from '../../config/db.js';
import type { UserRow } from '../../types/index.js';
import type { SignupInput } from './auth.validation.js';

const SELECT_COLUMNS = 'id, name, email, password, role, created_at, updated_at';

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const result = await query<UserRow>(
    `SELECT ${SELECT_COLUMNS} FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [email],
  );
  return result.rows[0] ?? null;
}

export async function insertUser(
  input: SignupInput,
  passwordHash: string,
): Promise<UserRow> {
  const result = await query<UserRow>(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING ${SELECT_COLUMNS}`,
    [input.name, input.email, passwordHash, input.role],
  );
  return result.rows[0];
}
