import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../.env');
dotenv.config({ path: rootEnvPath });
dotenv.config();

const isTest = process.env.NODE_ENV === 'test';

const rawOrigins = process.env.CLIENT_ORIGIN || 'http://localhost:5174,http://localhost:5173';

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isTest,
  clientOrigins: rawOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  dbClient: (process.env.DB_CLIENT || (process.env.DATABASE_URL ? 'postgres' : 'sqlite')) as 'sqlite' | 'postgres',
  sqlitePath: process.env.SQLITE_PATH
    ? path.resolve(process.cwd(), process.env.SQLITE_PATH)
    : path.resolve(__dirname, '../../data/workconnect.db'),
  databaseUrl: process.env.DATABASE_URL || '',
  sessionSecret: process.env.SESSION_SECRET || 'dev-workconnect-session-secret-change-in-production',
  verifierSecret: process.env.VERIFIER_SECRET || 'dev-workconnect-verifier-secret-change-in-production',
  sessionTtlDays: 14,
};
