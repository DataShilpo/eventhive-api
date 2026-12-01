
import pool from '../config/db.js';
import { runMigrations } from './migrate.js';

async function main(): Promise<void> {
  await runMigrations();
  await pool.end();
  // eslint-disable-next-line no-console
  console.log('Migration complete.');
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('Migration failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
