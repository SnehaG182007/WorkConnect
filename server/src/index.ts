import { createApp } from './app.js';
import { config } from './config.js';
import { getDbMode } from './db/index.js';
import { runMigrations } from './db/migrate.js';
import { seedDemoData } from './db/seed.js';

async function start() {
  await runMigrations();
  await seedDemoData();

  const app = createApp();
  app.listen(config.port, () => {
    console.log(`WorkConnect API server running on http://localhost:${config.port} (db: ${getDbMode()})`);
  });
}

start().catch((err) => {
  console.error('Failed to start WorkConnect server:', err);
  process.exit(1);
});
