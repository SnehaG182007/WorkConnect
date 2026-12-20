import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server/dist/app.js';
import { getDbMode } from '../server/dist/db/index.js';
import { runMigrations } from '../server/dist/db/migrate.js';
import { seedDemoData } from '../server/dist/db/seed.js';

const app = createApp();
let initPromise: Promise<void> | null = null;

function ensureInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      if (process.env.VERCEL === '1' && getDbMode() !== 'postgres') {
        throw new Error(
          'Production deployment on Vercel requires a persistent PostgreSQL database (set DB_CLIENT=postgres and DATABASE_URL).'
        );
      }
      await runMigrations();
      await seedDemoData();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await ensureInitialized();
  return app(req as never, res as never);
}
