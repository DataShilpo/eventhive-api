import pool from '../config/db.js';
import { SCHEMA_SQL } from './schema.js';

let migrationPromise: Promise<void> | null = null;


export function runMigrations(): Promise<void> {
  if (!migrationPromise) {
    migrationPromise = pool
      .query(SCHEMA_SQL)
      .then(() => {
        // eslint-disable-next-line no-console
        console.log('[migrate] schema applied');
      })
      .catch((error) => {
        // allow a later retry after a failed first attempt
        migrationPromise = null;
        throw error;
      });
  }
  return migrationPromise;
}
