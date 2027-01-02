// Version 1 has no backend. These rules keep it easy to add one later.
// If a test here fails, change your code, not the test.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SYNCED_TABLES } from '../src/db/rows.ts';
import { makePhone } from './helpers.ts';

const LOCAL_ONLY = ['settings', 'sync_conflicts'];
const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.tsx?$/.test(f) && !f.startsWith('sync/'))
  .map((name) => ({ name, code: readFileSync(SRC + name, 'utf8') }));

test('every table with your data can be synced later', () => {
  const { db } = makePhone('a');
  const tables = db.all<{ name: string }>(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`).map((t) => t.name);
  assert.deepEqual(tables.filter((t) => !LOCAL_ONLY.includes(t)).sort(), [...SYNCED_TABLES].sort());
  for (const t of SYNCED_TABLES) {
    const cols = db.all<{ name: string; type: string; pk: number }>(`PRAGMA table_info(${t})`);
    const names = cols.map((c) => c.name);
    for (const c of ['created_at', 'updated_at', 'updated_by', 'deleted_at', 'dirty']) assert.ok(names.includes(c), `${t} needs the column ${c}`);
    assert.deepEqual(cols.filter((c) => c.pk).map((c) => [c.name, c.type]), [['id', 'TEXT']], `${t}: the key must be a text id`);
  }
});

test('parents come before their children in SYNCED_TABLES', () => {
  const { db } = makePhone('a');
  SYNCED_TABLES.forEach((t, i) => {
    for (const fk of db.all<{ table: string }>(`PRAGMA foreign_key_list(${t})`)) {
      assert.ok(SYNCED_TABLES.slice(0, i).includes(fk.table as never), `${fk.table} must come before ${t}`);
    }
  });
});

test('only src/db and the starter exercises write SQL', () => {
  const bad = files.filter((f) => !f.name.startsWith('db/') && f.name !== 'data/seedExercises.ts'
    && /\b(INSERT\s+(OR\s+\w+\s+)?INTO|UPDATE\s+\S+\s+SET|DELETE\s+FROM|REPLACE\s+INTO)\b/i.test(f.code));
  assert.deepEqual(bad.map((f) => f.name), [], 'use saveRow and deleteRow');
});

test('version 1 never uses the network', { skip: existsSync(SRC + 'sync') && 'sync was added' }, () => {
  const bad = files.filter((f) => /\bfetch\(|XMLHttpRequest|WebSocket|supabase/i.test(f.code));
  assert.deepEqual(bad.map((f) => f.name), []);
});
