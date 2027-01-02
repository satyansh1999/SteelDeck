import * as Crypto from 'expo-crypto';
import { useMemo } from 'react';
import { create } from 'zustand';
import { mergeAtStart } from './backup/duplicates.ts';
import { seedExercises } from './data/seedExercises.ts';
import type { Db } from './db/db.ts';
import { openExpoDb } from './db/expoDb.ts';
import { migrate } from './db/migrations.ts';
import { getSetting, setSetting, type Env } from './db/rows.ts';

export let env: Env;

/** Call once, before the first screen. Throws if the database cannot be opened. */
export function initDatabase(): void {
  if (env) return;
  const db = openExpoDb();
  migrate(db);
  seedExercises(db);
  let deviceId = getSetting(db, 'device_id');
  if (!deviceId) {
    deviceId = Crypto.randomUUID();
    setSetting(db, 'device_id', deviceId);
  }
  env = { db, deviceId, now: () => Date.now(), newId: () => Crypto.randomUUID() };
  mergeAtStart(env);
}

const useVersion = create(() => ({ version: 0 }));
const afterWrite = new Set<() => void>();

/** Tells every screen to read again. */
export function dataChanged(): void {
  useVersion.setState((s) => ({ version: s.version + 1 }));
}

/** Calls fn after every write. Returns a function that stops it. Sync will use it later. */
export function onWrite(fn: () => void): () => void {
  afterWrite.add(fn);
  return () => { afterWrite.delete(fn); };
}

/** One user action: all changes are saved together, or none. */
export function write<T>(fn: (env: Env) => T): T {
  const result = env.db.transaction(() => fn(env));
  dataChanged();
  afterWrite.forEach((f) => f());
  return result;
}

export function useDbQuery<T>(query: (db: Db) => T, deps: readonly unknown[] = []): T {
  const version = useVersion((s) => s.version);
  // The query is a new function on every render, so only deps and version count.
  return useMemo(() => query(env.db), [version, ...deps]);
}
