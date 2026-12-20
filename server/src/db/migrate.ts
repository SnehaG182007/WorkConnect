import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, getDbMode } from './index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function runMigrations(): Promise<void> {
  const db = getDb();
  const mode = getDbMode();
  const dir = path.resolve(__dirname, `../../migrations/${mode}`);
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql') && !f.includes('rls'))
    .sort();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(dir, file), 'utf-8');
    await db.execRaw(sql);
  }
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  runMigrations()
    .then(() => {
      console.log(`Migrations completed (${getDbMode()}).`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}
