import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chipSpoken, chipText, muscleName, rangeText, resultSpoken, resultText, routineName } from '../src/analytics/filterTexts.ts';
import { findsWorkout, matchesWorkout, NO_FILTER, NO_ROUTINE, setShare, type FilterSet, type WorkoutFilter } from '../src/analytics/workoutFilter.ts';

const filter = (change: Partial<WorkoutFilter>): WorkoutFilter => ({ ...NO_FILTER, ...change });
const bench: FilterSet = { exerciseId: 'bench', primaryMuscle: 'chest', secondaryMuscles: ['triceps', 'shoulders'] };
const row: FilterSet = { exerciseId: 'row', primaryMuscle: 'back', secondaryMuscles: ['biceps'] };
const push = { localDate: '2026-12-14', routineId: 'push' };
const free = { localDate: '2026-12-20', routineId: null };

test('V.2 dates: the borders are included', () => {
  const week = filter({ from: '2026-12-14', to: '2026-12-20' });
  const on = (localDate: string) => matchesWorkout(week, { localDate, routineId: null });
  assert.deepEqual(['2026-12-13', '2026-12-14', '2026-12-20', '2026-12-21'].map(on), [false, true, true, false]);
  assert.equal(matchesWorkout(filter({ from: '2026-12-15' }), push), false);
  assert.equal(matchesWorkout(filter({ to: '2026-12-15' }), push), true);
  assert.equal(matchesWorkout(NO_FILTER, push), true);
});

test('V.2 routines: any of them, and "No routine"', () => {
  const found = (...routineIds: string[]) => [push, free].map((w) => matchesWorkout(filter({ routineIds }), w));
  assert.deepEqual(found('push'), [true, false]);
  assert.deepEqual(found('pull', 'push'), [true, false]);
  assert.deepEqual(found(NO_ROUTINE), [false, true]);
  assert.deepEqual(found(NO_ROUTINE, 'push'), [true, true]);
  assert.deepEqual(found('pull'), [false, false]);
});

test('V.2 share: main 1, secondary 0.5, never more than 1', () => {
  const share = (change: Partial<WorkoutFilter>) => setShare(filter(change), bench);
  assert.equal(share({}), 1);
  assert.equal(share({ muscles: ['chest'] }), 1);
  assert.equal(share({ muscles: ['triceps'] }), 0.5);
  assert.equal(share({ muscles: ['triceps', 'chest'] }), 1);
  assert.equal(share({ muscles: ['triceps', 'shoulders'] }), 0.5, 'two secondary ones are still a half');
  assert.equal(share({ muscles: ['back'] }), 0);
  assert.equal(share({ exerciseIds: ['row', 'bench'] }), 1);
  assert.equal(share({ exerciseIds: ['row'] }), 0);
  assert.equal(share({ exerciseIds: ['bench'], muscles: ['triceps'] }), 0.5);
  assert.equal(share({ exerciseIds: ['bench'], muscles: ['back'] }), 0);
});

test('V.2 a workout: all filters, muscle and exercise in the same set', () => {
  const finds = (change: Partial<WorkoutFilter>, sets = [bench, row]) => findsWorkout(filter(change), push, sets);
  assert.equal(finds({ exerciseIds: ['bench'], muscles: ['back'] }), false, 'the back was trained with another exercise');
  assert.equal(finds({ exerciseIds: ['bench'], muscles: ['back', 'triceps'] }), true);
  assert.equal(finds({ muscles: ['biceps'], routineIds: ['push'] }), true);
  assert.equal(finds({ muscles: ['biceps'], routineIds: ['pull'] }), false);
  assert.equal(finds({ muscles: ['biceps'], from: '2026-12-15' }), false);
  assert.equal(finds({}, []), true, 'without counted sets it is still a workout');
  assert.equal(finds({ routineIds: ['push'] }, []), true);
  assert.equal(finds({ muscles: ['chest'] }, []), false);
});

test('V.2 the texts of the chips', () => {
  const options = [{ id: 'chest', name: muscleName('chest') }, { id: 'back', name: 'Back' }, { id: 'core', name: 'Core' }];
  assert.equal(chipText(options, []), null);
  assert.equal(chipText(options, ['chest']), 'Chest');
  assert.equal(chipText(options, ['core', 'back', 'chest']), 'Chest +2', 'in the order of the list');
  assert.equal(chipText(options, ['gone']), '1 chosen');
  assert.equal(chipText(options, ['gone', 'back']), 'Back +1');
  assert.equal(chipSpoken('Muscle', options, []), 'Muscle: all');
  assert.equal(chipSpoken('Muscle', options, ['chest']), 'Muscle: Chest');
  assert.equal(chipSpoken('Muscle', options, ['core', 'back', 'chest']), 'Muscle: Chest, Back, Core');
  assert.equal(chipSpoken('Routine', options, ['gone', 'back']), 'Routine: Back, 1 more');
  assert.equal(chipSpoken('Routine', options, ['gone']), 'Routine: 1 chosen');
  assert.deepEqual([routineName('Push', true), routineName('Push', false)], ['Push (deleted)', 'Push']);
});

test('V.2 the texts of days and results', () => {
  assert.equal(rangeText('2026-12-14', '2026-12-20'), '14 to 20 Dec 2026');
  assert.equal(rangeText('2026-11-30', '2026-12-06'), '30 Nov to 6 Dec 2026');
  assert.equal(rangeText('2026-12-28', '2027-01-03'), '28 Dec 2026 to 3 Jan 2027');
  assert.equal(rangeText('2025-12-14', '2026-12-20'), '14 Dec 2025 to 20 Dec 2026');
  assert.equal(rangeText('2026-12-14', '2026-12-14'), '14 Dec 2026');
  assert.equal(rangeText(null, '2026-12-14'), 'Until 14 Dec 2026');
  assert.equal(rangeText('2026-12-14', null), 'From 14 Dec 2026');
  assert.equal(rangeText(null, null), 'All');
  const many = { workouts: 12, sets: 46.5, volumeKg: 8400 };
  assert.equal(resultText(many, '8,400 kg'), '12 workouts · 46.5 sets · 8,400 kg');
  assert.equal(resultSpoken(many, '8,400 kg'), '12 workouts, 46.5 sets, 8,400 kilograms');
  assert.equal(resultSpoken(many, '18,519 lb'), '12 workouts, 46.5 sets, 18,519 pounds');
  assert.equal(resultText({ workouts: 1, sets: 1, volumeKg: 0 }, '0 kg'), '1 workout · 1 set · 0 kg');
  assert.equal(resultText({ workouts: 1200, sets: 0.5, volumeKg: 0 }, '0 kg'), '1,200 workouts · 0.5 sets · 0 kg');
});
