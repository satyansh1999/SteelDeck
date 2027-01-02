// Export and import with things that are there twice, also with a phone that still has 2.1.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportBackup, importBackup, importWithReport } from '../src/backup/backup.ts';
import type { Row } from '../src/db/db.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { getExercise, listExercises } from '../src/repo/exerciseRepo.ts';
import { listWorkouts } from '../src/repo/historyRepo.ts';
import { listRoutines, saveRoutine } from '../src/repo/routineRepo.ts';
import { doneSets } from '../src/repo/statsRepo.ts';
import { copyOf, liveRows, newPhone, oldExport, oldImport, oldPhone, own, setIdsOf, start, train } from './dataHelpers.ts';

const routine = (name: string, ids: string[]) => ({
  name, exercises: ids.map((exerciseId) => ({ exerciseId, targetSets: 3, repMin: 8, repMax: 12, restSeconds: 90 })),
});

test('routines with two exercises that are merged become the same', () => {
  const a = oldPhone('a'), b = newPhone('b', 2_000_000);
  saveRoutine(a.env, routine('Legs', [own(a.env, 'Hip adduction')]));
  saveRoutine(b.env, routine('Legs', ['ex-hip-adduction']));
  assert.equal(importWithReport(b.env, oldExport(a)).merged, 2);
  assert.equal(listRoutines(b.db).length, 1);
});

test('an export has nothing twice and changes nothing on the phone', () => {
  const p = newPhone('a');
  copyOf(p, train(p, 'ex-squat').workout);
  for (let i = 0; i < 2; i++) saveRoutine(p.env, routine('Push', ['ex-dip']));
  own(p.env, 'Sled');
  own(p.env, 'sled');
  const before = liveRows(p);
  const records = JSON.parse(exportBackup(p.env)).records as { table_name: string; id: string; data: Row }[];
  assert.deepEqual(liveRows(p), before);
  const live = (t: string) => records.filter((r) => r.table_name === t && r.data.deleted_at === null);
  assert.deepEqual([live('workouts').length, live('routines').length], [1, 1]);
  assert.equal(live('exercises').filter((r) => /^sled$/i.test(String(r.data.name))).length, 1);
  assert.equal(new Set(records.map((r) => `${r.table_name} ${r.id}`)).size, records.length);
});

test('a file with doubles in itself: one of each comes in, and the same file again changes nothing', () => {
  const a = oldPhone('a'), b = newPhone('b');
  copyOf(a, train(a, own(a.env, 'Sled')).workout);
  train(a, own(a.env, ' SLED'));
  const file = oldExport(a);
  assert.deepEqual(importWithReport(b.env, file), { rows: 11, merged: 2, settings: 0 });
  assert.equal(listWorkouts(b.db, { limit: 9 }).length, 2);
  assert.deepEqual(importWithReport(b.env, file), { rows: 0, merged: 0, settings: 0 });
});

test('a phone with 2.1 can restore a file with a new starter exercise; one with 2.2 skips it', () => {
  const a = newPhone('a');
  train(a, 'ex-hip-adduction', [[40, 12]]);
  const file = exportBackup(a.env);
  assert.ok(file.includes('"Hip adduction"') && !file.includes('"Squat"'));
  const old = oldPhone('b');
  oldImport(old, file);
  assert.equal(doneSets(old.db, 'ex-hip-adduction').length, 1);
  assert.deepEqual(importWithReport(newPhone('c').env, file), { rows: 3, merged: 0, settings: 0 });
  // Not there although this is 2.2: it comes in, but is no entry of the user.
  const without = oldPhone('d');
  assert.equal(importBackup(without.env, file), 3);
  assert.equal(without.db.get<Row>("SELECT dirty FROM exercises WHERE id = 'ex-hip-adduction'")!.dirty, 0);
});

test('a deleted workout with a new starter exercise does not stop the restore on 2.1', () => {
  const a = newPhone('a');
  deleteRow(a.env, 'workouts', train(a, 'ex-hip-adduction').workout);
  oldImport(oldPhone('b'), exportBackup(a.env));
});

test('an old file never brings a merged row back, also with new sets for it', () => {
  const a = oldPhone('a'), b = newPhone('b');
  const mine = own(a.env, 'Hip adduction');
  train(a, mine);
  const first = oldExport(a);
  assert.equal(importWithReport(b.env, first).merged, 1);
  assert.deepEqual(importWithReport(b.env, first), { rows: 0, merged: 0, settings: 0 });
  // The one that stayed gets another name, and the old phone goes on with its own one.
  b.clock.t += 50_000;
  saveRow(b.env, 'exercises', { id: 'ex-hip-adduction', name: 'Adductor machine' });
  train(a, mine);
  assert.deepEqual(importWithReport(b.env, oldExport(a)), { rows: 3, merged: 0, settings: 0 });
  assert.equal(listExercises(b.db, { includeArchived: true }).some((e) => e.id === mine), false);
  assert.equal(doneSets(b.db, 'ex-hip-adduction').length, 2);
  assert.equal(importBackup(b.env, first), 0);
});

test('a set that another phone changed after the merge is not lost', () => {
  const a = newPhone('a'), b = oldPhone('b');
  const { workout } = train(a, 'ex-squat', [[100, 5]]);
  const double = copyOf(a, workout, { created_at: a.clock.t + 1, notes: 'mine' });
  oldImport(b, oldExport(a));
  assert.equal(importWithReport(a.env, oldExport(b)).merged, 1);
  assert.equal(listWorkouts(a.db, { limit: 9 }).length, 1);

  b.clock.t = a.clock.t + 1000;
  saveRow(b.env, 'workout_sets', { id: setIdsOf(b, double)[0], reps: 6 });
  importBackup(a.env, oldExport(b));
  importBackup(b.env, exportBackup(a.env));
  for (const p of [a, b]) {
    assert.deepEqual(doneSets(p.db, 'ex-squat').map((s) => s.reps).sort(), [5, 6]);
    assert.equal(p.db.get<Row>('SELECT notes FROM workouts WHERE id = ?', [double])!.notes, 'mine');
  }
  // And back to the same value: merged again.
  b.clock.t += 1000;
  saveRow(b.env, 'workout_sets', { id: setIdsOf(b, double)[0], reps: 5 });
  assert.equal(importWithReport(a.env, exportBackup(b.env)).rows > 0, true);
  assert.equal(listWorkouts(a.db, { limit: 9 }).length, 1);
});

test('a file that leads in a circle does not hang', () => {
  const a = oldPhone('a');
  const ids = [own(a.env, 'One'), own(a.env, 'Two')];
  train(a, ids[0]);
  ids.forEach((id, i) => saveRow(a.env, 'exercises', { id, deleted_at: 1, notes: `merged into ${ids[1 - i]}\n` }));
  assert.equal(importBackup(newPhone('b').env, oldExport(a)), 5);
});

test('a starter exercise that nobody uses gives way to an own one of that name with another tracking', () => {
  const a = oldPhone('a'), used = newPhone('b'), unused = newPhone('c');
  train(a, own(a.env, 'Wall sit'));
  train(used, 'ex-wall-sit');
  const sits = (p: typeof a) => listExercises(p.db, { search: 'wall sit' }).map((e) => e.tracking).sort();
  for (const p of [used, unused]) {
    importBackup(p.env, oldExport(a));
    start(p.env);
  }
  assert.deepEqual(sits(unused), ['weight_reps']);
  assert.deepEqual(sits(used), ['duration', 'weight_reps']);
});

test('two phones that swap files end with the same rows, in whatever order', () => {
  for (let seed = 1; seed <= 80; seed++) {
    let x = seed * 7919;
    const random = (n: number) => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor((x / 2147483648) * n); };
    const phones = ['a', 'b'].map((name) => {
      const p = (random(2) ? oldPhone : newPhone)(name, 1_000_000 + random(5) * 1000);
      const ids = ['Hip adduction', 'wall sit', 'Sled', ' sled'].filter(() => random(3) > 0).map((title) => {
        p.clock.t += random(3);
        return own(p.env, title, { archived: random(2), notes: random(2) ? name : null });
      });
      for (const id of [...ids, 'ex-squat']) {
        train(p, id, [[name === 'a' ? 20 : 30, 10]]);
        saveRoutine(p.env, routine('Day', [id]));
      }
      return p;
    });
    const [a, b] = phones;
    const sets = () => phones.map((p) => p.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM workout_sets WHERE deleted_at IS NULL')!.n);
    const all = sets()[0] + sets()[1];
    for (const p of phones) if (random(2)) start(p.env);
    const files = phones.map((p) => (random(2) ? oldExport(p) : exportBackup(p.env)));
    importBackup(a.env, files[1]);
    importBackup(b.env, random(2) ? files[0] : exportBackup(a.env));
    for (const p of phones) start(p.env); // both have 2.2 by now
    for (let i = 0; i < 2; i++) {
      importBackup(a.env, exportBackup(b.env));
      importBackup(b.env, exportBackup(a.env));
    }
    const message = `seed ${seed}`;
    assert.deepEqual(liveRows(a), liveRows(b), message);
    assert.deepEqual(sets(), [all, all], message);
    assert.deepEqual(importWithReport(a.env, exportBackup(b.env)), { rows: 0, merged: 0, settings: 0 }, message);
    assert.deepEqual(importWithReport(b.env, exportBackup(a.env)), { rows: 0, merged: 0, settings: 0 }, message);
    const names = listExercises(a.db, { includeArchived: true }).map((e) => `${e.name.trim().toLowerCase()} ${e.tracking}`);
    assert.equal(new Set(names).size, names.length, message);
    assert.ok(getExercise(a.db, 'ex-squat'));
  }
});
