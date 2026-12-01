/* eslint-disable */
// Vercel serverless entry: delegates to the compiled Express app in dist/.
// Keeps runtime files minimal by reusing dist output, which Vercel includes
// via the `includeFiles` config in vercel.json.
import app from '../../dist/app.js';
import { runMigrations } from '../../dist/db/migrate.js';

export default async function handler(req, res) {
  try {
    await runMigrations();
  } catch (error) {
    console.error('[api] migration bootstrap failed:', error && error.message);
    // continue anyway; queries will surface a clear 500 if the schema is truly missing
  }
  return app(req, res);
}
