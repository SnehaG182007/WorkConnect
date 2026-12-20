import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../.env');
dotenv.config({ path: rootEnvPath });
dotenv.config();

const isTest = process.env.NODE_ENV === 'test';
const isProd = process.env.NODE_ENV === 'production';
const rawOrigins = process.env.CLIENT_ORIGIN || 'http://localhost:5174,http://localhost:5173';

function resolveSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    return process.env.SESSION_SECRET.trim();
  }
  if (isProd) {
    console.warn('SESSION_SECRET is not set in production; generating ephemeral runtime secret.');
    return crypto.randomBytes(32).toString('hex');
  }
  return crypto.createHash('sha256').update(`workconnect-dev-${process.cwd()}`).digest('hex');
}

function resolveVerifierSecret(): string {
  if (process.env.VERIFIER_SECRET && process.env.VERIFIER_SECRET.trim().length >= 12) {
    return process.env.VERIFIER_SECRET.trim();
  }
  if (isProd) {
    return '';
  }
  return crypto.createHash('sha256').update(`workconnect-verifier-${process.cwd()}`).digest('hex');
}

const vercelOrigins = [
  process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '',
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
].filter(Boolean);

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isTest,
  clientOrigins: Array.from(
    new Set([
      ...rawOrigins
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean),
      ...vercelOrigins,
    ])
  ),
  dbClient: (process.env.DB_CLIENT || (process.env.DATABASE_URL ? 'postgres' : 'sqlite')) as 'sqlite' | 'postgres',
  sqlitePath: process.env.SQLITE_PATH
    ? path.resolve(process.cwd(), process.env.SQLITE_PATH)
    : path.resolve(__dirname, '../../data/workconnect.db'),
  databaseUrl: process.env.DATABASE_URL || '',
  sessionSecret: resolveSessionSecret(),
  verifierSecret: resolveVerifierSecret(),
  sessionTtlDays: 14,
};
