import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EQUIPMENT, MUSCLES } from '../src/data/muscles.ts';
import { nameKey } from '../src/data/nameKey.ts';
import { SEED_EXERCISES, seedExercises } from '../src/data/seedExercises.ts';
import { saveRow } from '../src/db/rows.ts';
import { getExercise, listExercises, saveExercise } from '../src/repo/exerciseRepo.ts';
import { OLD, newPhone, oldPhone, own, start } from './dataHelpers.ts';
import { makePhone } from './helpers.ts';

test('the library: about 100 more, no id and no name twice, only known words', () => {
  assert.equal(OLD.length, 56);
  assert.ok(SEED_EXERCISES.length >= 150);
  assert.equal(new Set(SEED_EXERCISES.map(([id]) => id)).size, SEED_EXERCISES.length);
  assert.equal(new Set(SEED_EXERCISES.map(([, name]) => nameKey(name).replace(/[^a-z]/g, ''))).size, SEED_EXERCISES.length);
  for (const [id, name, muscle, secondary, equipment] of SEED_EXERCISES) {
    assert.match(id, /^ex-[a-z0-9-]+$/);
    assert.equal(name, name.trim());
    assert.ok(MUSCLES.includes(muscle) && EQUIPMENT.includes(equipment), id);
    assert.ok(!secondary.includes(muscle) && new Set(secondary).size === secondary.length && secondary.every((m) => MUSCLES.includes(m)), id);
  }
  for (const muscle of MUSCLES) assert.ok(SEED_EXERCISES.filter((s) => s[2] === muscle).length >= 8, muscle);
});

test('the exercises that were asked for', () => {
  const { db } = newPhone('a');
  const names = listExercises(db).map((e) => e.name);
  for (const name of ['Hip adduction', 'Reverse wrist curl', 'Dumbbell wrist curl', 'Rope wrist curl', 'Barbell wrist curl', 'Cable wrist curl']) {
    assert.ok(names.includes(name), name);
  }
  assert.equal(names.includes('Wrist curl'), false);
  assert.equal(getExercise(db, 'ex-hip-adduction')!.primaryMuscle, 'glutes');
  assert.equal(getExercise(db, 'ex-wall-sit')!.tracking, 'duration');
});

test('an update adds the new ones, renames "Wrist curl" and then changes nothing any more', () => {
  const { db } = oldPhone('a');
  seedExercises(db);
  assert.equal(listExercises(db).length, SEED_EXERCISES.length);
  assert.equal(getExercise(db, 'ex-wrist-curl')!.name, 'Dumbbell wrist curl');
  const writes = () => db.get<{ n: number }>('SELECT total_changes() AS n')!.n;
  const before = writes();
  seedExercises(db);
  assert.equal(writes(), before);
});

test('an edited starter exercise is never touched', () => {
  const { env, db } = oldPhone('a');
  saveRow(env, 'exercises', { id: 'ex-wrist-curl', archived: 1 });
  start(env);
  assert.equal(getExercise(db, 'ex-wrist-curl')!.name, 'Wrist curl');
  assert.equal(getExercise(db, 'ex-wrist-curl')!.archived, true);
});

test('not added and not renamed if the user has that name with another tracking, in no start', () => {
  const { env, db } = oldPhone('a');
  const sit = own(env, ' wall  SIT');
  const curl = own(env, 'dumbbell wrist curl', { tracking: 'duration' });
  for (let i = 0; i < 3; i++) {
    start(env);
    assert.equal(getExercise(db, 'ex-wall-sit'), null);
    assert.equal(getExercise(db, 'ex-wrist-curl')!.name, 'Wrist curl');
    assert.ok([sit, curl].every((id) => listExercises(db).some((e) => e.id === id)));
  }
});

test('the start is fast when there is nothing to do', () => {
  const { env } = newPhone('a');
  const t = performance.now();
  for (let i = 0; i < 20; i++) start(env);
  assert.ok((performance.now() - t) / 20 < 20);
});

test('search: words in any order, in name, equipment and main muscle', () => {
  const { db } = newPhone('a');
  const find = (search: string) => listExercises(db, { search }).map((e) => e.name);
  assert.ok(find('dumbbell curl').includes('Hammer curl'));
  assert.ok(find('dumbbell curl').includes('Dumbbell curl'));
  assert.deepEqual(find('curl cable'), find(' CABLE   curl '));
  assert.ok(find('curl cable').includes('Cable curl') && find('curl cable').includes('Rope wrist curl'));
  assert.ok(find('wrist').length >= 8 && find('wrist').every((n) => /wrist/i.test(n)));
  assert.ok(find('pullup').includes('Pull-up') && find('pull up').includes('Pull-up'));
  assert.ok(find('calves').length >= 8);
  assert.deepEqual(find('100%'), []);
  assert.equal(find('  ').length, SEED_EXERCISES.length);
});

test('a name with double spaces is the same name', () => {
  const { env } = makePhone('a');
  const input = { primaryMuscle: 'chest', equipment: 'other', tracking: 'weight_reps' } as const;
  saveExercise(env, { ...input, secondaryMuscles: [], name: 'My press' });
  assert.throws(() => saveExercise(env, { ...input, secondaryMuscles: [], name: 'my  PRESS' }), /NAME_EXISTS/);
});
