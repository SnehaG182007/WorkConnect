import type { IncomingMessage, ServerResponse } from 'node:http';

type ExpressApp = (req: IncomingMessage, res: ServerResponse) => unknown;

let cachedApp: ExpressApp | null = null;
let initPromise: Promise<ExpressApp> | null = null;

function ensureInitialized(): Promise<ExpressApp> {
  if (cachedApp) return Promise.resolve(cachedApp);
  if (!initPromise) {
    initPromise = (async () => {
      const [{ createApp }, { getDbMode }, { runMigrations }, { seedDemoData }] = await Promise.all([
        import('../server/dist/app.js'),
        import('../server/dist/db/index.js'),
        import('../server/dist/db/migrate.js'),
        import('../server/dist/db/seed.js'),
      ]);

      if (process.env.VERCEL === '1' && getDbMode() !== 'postgres') {
        throw new Error(
          'Production deployment on Vercel requires a persistent PostgreSQL database (set DB_CLIENT=postgres and DATABASE_URL).'
        );
      }

      await runMigrations();
      await seedDemoData();

      const app = createApp() as unknown as ExpressApp;
      cachedApp = app;
      return app;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await ensureInitialized();
  return app(req, res);
}
