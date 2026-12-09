import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import type { SqlExecutor } from '../types.ts';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_SCHEMA_PATH = resolve(CURRENT_DIR, '../../migrations/0001_initial_schema.sql');

function toSqlParams(params: unknown[]): SQLInputValue[] {
  return params.map((value) => {
    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'bigint' ||
      value instanceof Uint8Array
    ) {
      return value;
    }
    if (typeof value === 'boolean') {
      return value ? 1 : 0;
    }
    if (value === undefined) {
      return null;
    }
    return String(value);
  });
}

export function createSqliteExecutor(db: DatabaseSync): SqlExecutor {
  return {
    async all<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const stmt = db.prepare(sql);
      const rows = stmt.all(...toSqlParams(params));
      return rows.map((row) => ({ ...(row as Record<string, unknown>) }) as T);
    },

    async first<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = [],
    ): Promise<T | null> {
      const stmt = db.prepare(sql);
      const row = stmt.get(...toSqlParams(params));
      if (!row) {
        return null;
      }
      return { ...(row as Record<string, unknown>) } as T;
    },

    async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
      const stmt = db.prepare(sql);
      const result = stmt.run(...toSqlParams(params));
      return { changes: Number(result.changes ?? 0) };
    },
  };
}

export function createLocalSqliteDatabase(options?: {
  dbPath?: string;
  schemaPath?: string;
}): { db: DatabaseSync; executor: SqlExecutor } {
  const db = new DatabaseSync(options?.dbPath ?? ':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  const schemaSql = readFileSync(options?.schemaPath ?? DEFAULT_SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);
  return { db, executor: createSqliteExecutor(db) };
}
