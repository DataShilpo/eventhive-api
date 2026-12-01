import app from './app.js';
import env from './config/env.js';
import pool from './config/db.js';
import { runMigrations } from './db/migrate.js';

async function main(): Promise<void> {
  await runMigrations();

  const server = app.listen(env.PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`EventHive API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal: string) => {
    // eslint-disable-next-line no-console
    console.log(`\n${signal} received, shutting down...`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start EventHive API:', error);
  process.exit(1);
});
