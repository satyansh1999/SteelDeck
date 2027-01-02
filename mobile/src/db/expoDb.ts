// App adapter: the same Db interface on expo-sqlite.
import * as SQLite from 'expo-sqlite';
import type { Db, SqlValue } from './db.ts';

export function openExpoDb(name = 'ironbook.db'): Db {
  const raw = SQLite.openDatabaseSync(name);
  raw.execSync('PRAGMA journal_mode = WAL');
  raw.execSync('PRAGMA foreign_keys = ON');
  return {
    exec: (sql) => raw.execSync(sql),
    run: (sql, params: SqlValue[] = []) => { raw.runSync(sql, params); },
    all: <T,>(sql: string, params: SqlValue[] = []) => raw.getAllSync<T>(sql, params),
    get: <T,>(sql: string, params: SqlValue[] = []) => raw.getFirstSync<T>(sql, params),
    transaction: <T,>(fn: () => T) => {
      let result: T | undefined;
      raw.withTransactionSync(() => { result = fn(); });
      return result as T;
    },
  };
}
