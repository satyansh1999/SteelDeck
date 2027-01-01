// Test adapter: the same Db interface on Node's built-in SQLite.
// Never import this file from app code.
import { DatabaseSync } from 'node:sqlite';
import type { Db, SqlValue } from './db.ts';

export function openNodeDb(path = ':memory:'): Db {
  const raw = new DatabaseSync(path);
  raw.exec('PRAGMA foreign_keys = ON');
  return {
    exec: (sql) => { raw.exec(sql); },
    run: (sql, params: SqlValue[] = []) => { raw.prepare(sql).run(...params); },
    all: <T,>(sql: string, params: SqlValue[] = []) => raw.prepare(sql).all(...params).map((r) => ({ ...r })) as T[],
    get: <T,>(sql: string, params: SqlValue[] = []) => {
      const row = raw.prepare(sql).get(...params);
      return row ? ({ ...row } as T) : null;
    },
    transaction: (fn) => {
      raw.exec('BEGIN IMMEDIATE');
      try {
        const result = fn();
        raw.exec('COMMIT');
        return result;
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
}
