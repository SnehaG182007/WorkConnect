import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import { Pool, type PoolClient } from 'pg';
import { config } from '../config.js';

const require = createRequire(import.meta.url);

export type SqlParam = string | number | boolean | null;

export interface DbClient {
  query<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T | null>;
  execute(sql: string, params?: SqlParam[]): Promise<{ lastInsertId: number | null; rowCount: number }>;
}

function convertPlaceholdersToQuestionMarks(sql: string, params: SqlParam[]): { sql: string; params: unknown[] } {
  const expanded: unknown[] = [];
  const converted = sql.replace(/\$(\d+)/g, (_, idxStr: string) => {
    const idx = Number(idxStr) - 1;
    const val = params[idx];
    expanded.push(typeof val === 'boolean' ? (val ? 1 : 0) : val ?? null);
    return '?';
  });
  return { sql: converted, params: expanded };
}

class SqliteDb implements DbClient {
  private db: DatabaseSyncType;

  constructor(filePath: string) {
    if (filePath !== ':memory:') {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
    }
    const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
    this.db = new DatabaseSync(filePath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
  }

  async query<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    const { sql: qSql, params: qParams } = convertPlaceholdersToQuestionMarks(sql, params);
    const stmt = this.db.prepare(qSql);
    return stmt.all(...(qParams as never[])) as T[];
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async execute(sql: string, params: SqlParam[] = []): Promise<{ lastInsertId: number | null; rowCount: number }> {
    const { sql: qSql, params: qParams } = convertPlaceholdersToQuestionMarks(sql, params);
    const stmt = this.db.prepare(qSql);
    const info = stmt.run(...(qParams as never[]));
    return {
      lastInsertId: info.lastInsertRowid !== undefined ? Number(info.lastInsertRowid) : null,
      rowCount: Number(info.changes ?? 0),
    };
  }

  execRaw(sql: string): void {
    this.db.exec(sql);
  }

  async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = await fn(this);
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  close(): void {
    this.db.close();
  }
}

class PgTxClient implements DbClient {
  constructor(private client: PoolClient) {}

  async query<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    const res = await this.client.query(sql, params);
    return res.rows as T[];
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async execute(sql: string, params: SqlParam[] = []): Promise<{ lastInsertId: number | null; rowCount: number }> {
    const res = await this.client.query(sql, params);
    const first = res.rows[0] as { id?: number } | undefined;
    return {
      lastInsertId: first?.id !== undefined ? Number(first.id) : null,
      rowCount: res.rowCount ?? 0,
    };
  }
}

class PostgresDb implements DbClient {
  private pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      ssl: connectionString.includes('localhost') || connectionString.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
    });
  }

  async query<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    const res = await this.pool.query(sql, params);
    return res.rows as T[];
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async execute(sql: string, params: SqlParam[] = []): Promise<{ lastInsertId: number | null; rowCount: number }> {
    const res = await this.pool.query(sql, params);
    const first = res.rows[0] as { id?: number } | undefined;
    return {
      lastInsertId: first?.id !== undefined ? Number(first.id) : null,
      rowCount: res.rowCount ?? 0,
    };
  }

  async execRaw(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const tx = new PgTxClient(client);
      const result = await fn(tx);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

let sqliteInstance: SqliteDb | null = null;
let pgInstance: PostgresDb | null = null;

export function getDbMode(): 'sqlite' | 'postgres' {
  return config.dbClient === 'postgres' && config.databaseUrl ? 'postgres' : 'sqlite';
}

export function initDb(overrideSqlitePath?: string): SqliteDb | PostgresDb {
  if (overrideSqlitePath) {
    sqliteInstance = new SqliteDb(overrideSqlitePath);
    return sqliteInstance;
  }
  if (getDbMode() === 'postgres') {
    if (!pgInstance) {
      pgInstance = new PostgresDb(config.databaseUrl);
    }
    return pgInstance;
  }
  if (!sqliteInstance) {
    sqliteInstance = new SqliteDb(config.sqlitePath);
  }
  return sqliteInstance;
}

export function getDb(): SqliteDb | PostgresDb {
  return initDb();
}

export async function closeDb(): Promise<void> {
  if (sqliteInstance) {
    sqliteInstance.close();
    sqliteInstance = null;
  }
  if (pgInstance) {
    await pgInstance.close();
    pgInstance = null;
  }
}

/**
 * Helper for INSERT statements that need the generated row id on both SQLite and PostgreSQL.
 */
export async function insertAndGetId(client: DbClient, sqlWithoutReturning: string, params: SqlParam[]): Promise<number> {
  if (getDbMode() === 'postgres') {
    const res = await client.execute(`${sqlWithoutReturning} RETURNING id`, params);
    if (!res.lastInsertId) throw new Error('Failed to retrieve inserted ID from PostgreSQL');
    return res.lastInsertId;
  }
  const res = await client.execute(sqlWithoutReturning, params);
  if (!res.lastInsertId) throw new Error('Failed to retrieve inserted ID from SQLite');
  return res.lastInsertId;
}

export function parseJsonArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((v) => String(v));
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function toBool(val: unknown): boolean {
  return val === true || val === 1 || val === '1' || val === 'true';
}
