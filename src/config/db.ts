import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { types } from 'pg';
import env from '../config/env.js';

types.setTypeParser(20, 'text', (value: string) => Number.parseInt(value, 10));

const isProduction = env.NODE_ENV === 'production';

const needsSsl =
  env.DATABASE_URL.includes('sslmode=require') ||
  env.DATABASE_URL.includes('neon.tech') ||
  env.DATABASE_URL.includes('neon.build');

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: isProduction ? 3 : 10,
  idleTimeoutMillis: isProduction ? 10_000 : 30_000,
  connectionTimeoutMillis: 10_000,
  ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});

pool.on('error', (err) => {
  
  console.error('[db] unexpected idle-client error:', err.message);
});

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params as never[]);
}

export async function withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      
    }
    throw error;
  } finally {
    client.release();
  }
}

export default pool;
