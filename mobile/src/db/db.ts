// The only way the app talks to SQLite. Everything is synchronous on purpose:
// the phone's database answers in milliseconds, and sync code cannot be
// interrupted half way by another query.
export type SqlValue = string | number | null;
export type Row = Record<string, SqlValue>;

export interface Db {
  exec(sql: string): void;
  run(sql: string, params?: SqlValue[]): void;
  all<T = Row>(sql: string, params?: SqlValue[]): T[];
  get<T = Row>(sql: string, params?: SqlValue[]): T | null;
  /** Runs fn in one transaction. If fn throws, nothing is saved. Do not nest. */
  transaction<T>(fn: () => T): T;
}
