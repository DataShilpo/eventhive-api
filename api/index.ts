// Vercel serverless entry: delegates to the Express app built from TypeScript source.
// @vercel/node compiles the whole src/ graph into the function bundle,
// so no compiled dist/ output is needed here.
import app from '../src/app';
import { runMigrations } from '../src/db/migrate';

export default async function handler(req: any, res: any) {
  try {
    await runMigrations();
  } catch (error: any) {
    console.error('[api] migration bootstrap failed:', error && error.message);
    // continue anyway; queries will surface a clear 500 if the schema is truly missing
  }
  return app(req, res);
}

