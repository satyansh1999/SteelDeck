// Static checks for steps 20 to 25. See docs/test-plans/steps-20-25.md.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { APP, KNOWN_FAILURES, PLAN, runCheck } from './lib.mjs';

const SRC = join(APP, 'src');
const REF = join(PLAN, 'reference');
const MOVED = ['month.test.ts', 'backupStatus.test.ts'];
/** Changed on purpose by work package W1 (docs/test-plans/ux-w1.md). */
// The last two: more starter exercises and the wider search of 2.2.
const CHANGED = ['src/repo/workoutRepo.ts', 'src/repo/routineRepo.ts', 'src/backup/backup.ts', 'src/data/seedExercises.ts', 'src/repo/exerciseRepo.ts'];
const PURE = ['format/month.ts', 'format/date.ts', 'settings.ts', 'backup/backupStatus.ts', 'repo/moveWorkout.ts'];
const NEW = [
  ...PURE, 'components/HistoryCard.tsx', 'components/Calendar.tsx', 'components/workout/OpenWorkout.tsx',
  'components/workout/FinishedWorkout.tsx', 'backup/backupFile.ts', 'expiryNotice.ts',
];

function read(...path) {
  const file = join(...path);
  assert.ok(existsSync(file), `missing file: ${file}`);
  return readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
}
/** Without comments, but with the same number of lines. The // of a URL stays. */
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, '')).replace(/(^|[^:])\/\/.*$/gm, '$1');
const filesIn = (root) => {
  assert.ok(existsSync(root), `missing folder: ${root}`);
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile()).map((d) => join(d.parentPath, d.name).slice(root.length + 1).replaceAll('\\', '/'));
};
/** The files that were written for the app: all but the copied core. */
function ownSources() {
  const copied = new Set(filesIn(join(REF, 'src')));
  const own = filesIn(SRC).filter((f) => /\.tsx?$/.test(f) && !copied.has(f));
  assert.ok(own.length > NEW.length, `only ${own.length} files of the app in src`);
  return own.map((name) => ({ name, text: read(SRC, name) }));
}
/** Loads files of the app that run in node. */
async function load(...files) {
  const found = [];
  for (const f of files) {
    read(SRC, f);
    found.push(await import(pathToFileURL(join(SRC, f)).href));
  }
  return found;
}
/** Runs fn as if the phone were in this time zone. */
function inZone(zone, fn) {
  const old = process.env.TZ;
  process.env.TZ = zone;
  try { return fn(); } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; }
}
const ZONES = ['America/Los_Angeles', 'Europe/Berlin', 'Asia/Kolkata', 'Pacific/Auckland'];

test('S.1 every file of the steps exists', () => {
  assert.deepEqual([...NEW, 'app/(tabs)/history.tsx', 'app/settings.tsx', 'app/workout/[id].tsx'].filter((f) => !existsSync(join(SRC, f))), [], 'missing in src');
});

test('S.2 the files follow the rules', () => {
  const rules = [
    ['fixed colour', /['"`]#[0-9a-f]{3,8}['"`]|\b(rgba?|hsla?)\(/i],
    ['fixed colour name', /colou?r['"]?\s*[:=]\s*\{?\s*['"](white|black|red|green|blue|gr[ae]y|orange|yellow|purple|pink|brown|silver)['"]/i],
    ['any', /[:<|&]\s*any\b|\bas\s+any\b|\bany\s*\[\]|,\s*any\s*[>,]/],
    ['expo-sqlite', /['"]expo-sqlite/],
    ['own SQL write', /\b(INSERT\s+(OR\s+\w+\s+)?INTO|REPLACE\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/i],
    ['fetch', /\bfetch\s*\(/],
  ];
  const bad = [];
  for (const { name, text } of ownSources()) {
    code(text).split('\n').forEach((line, i) => {
      for (const [rule, pattern] of rules) {
        if (/^themes(\/\w+)?\.ts$/.test(name) && rule.startsWith('fixed colour')) continue; // the colours are defined there
        if (pattern.test(line)) bad.push(`${name}:${i + 1} ${rule}: ${line.trim()}`);
      }
    });
    if (/@ts-(ignore|nocheck)/.test(text)) bad.push(`${name} @ts-ignore or @ts-nocheck`);
    const lines = text.replace(/\n$/, '').split('\n').length;
    if (lines >= 250) bad.push(`${name} has ${lines} lines, it must stay under 250`);
  }
  assert.deepEqual(bad, [], `rules broken:\n${bad.join('\n')}`);
  for (const f of PURE) {
    const imports = [...code(read(SRC, f)).matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
    assert.deepEqual(imports.filter((i) => !/^\.\.?\/.*\.ts$/.test(i) || /expoDb/.test(i)), [], `${f} may only import relative .ts files without React or Expo`);
  }
});

test('S.3 the tests moved up unchanged, and all tests pass except the known one', () => {
  for (const f of MOVED) {
    assert.equal(read(APP, 'tests', f), read(REF, 'tests', 'later', f), `tests/${f} differs from the plan`);
    assert.equal(existsSync(join(APP, 'tests', 'later', f)), false, `tests/later/${f} must be moved, not copied`);
  }
  const r = runCheck();
  assert.ok(r.typesOk, r.typesOutput);
  assert.ok(r.total >= 71, `${r.total} tests ran, expected the 63 of step 19 and 8 more\n${r.output}`);
  assert.deepEqual(r.failed, KNOWN_FAILURES, r.output);
});

test('S.4 the copied core is unchanged, except for work package W1', () => {
  const different = [];
  for (const folder of ['src', 'tests']) {
    for (const f of filesIn(join(REF, folder))) {
      const up = f.replace(/^later\//, '');
      if (CHANGED.includes(`${folder}/${f}`) || ['restTimer.test.ts', 'settings.test.ts'].includes(up)) continue;
      // A test for a later step moves up when the step is built.
      const mine = [join(APP, folder, f), join(APP, folder, up)].find(existsSync) ?? join(APP, folder, f);
      if (!existsSync(mine)) different.push(`${folder}/${f} is missing`);
      else if (read(mine) !== read(REF, folder, f)) different.push(`${folder}/${f} differs`);
    }
  }
  assert.deepEqual(different, []);
});

test('S.5 no package was added since step 09', () => {
  const pkg = JSON.parse(read(APP, 'package.json'));
  const expected = [
    '@expo/ui', '@expo/vector-icons', 'expo', 'expo-constants', 'expo-crypto', 'expo-device', 'expo-document-picker',
    'expo-file-system', 'expo-font', 'expo-glass-effect', 'expo-haptics', 'expo-image', 'expo-keep-awake',
    'expo-linear-gradient', 'expo-linking', 'expo-notifications', 'expo-router', 'expo-sharing', 'expo-splash-screen',
    'expo-sqlite', 'expo-status-bar', 'expo-symbols', 'expo-system-ui', 'expo-web-browser', 'react', 'react-dom',
    'expo-background-task', 'expo-task-manager', // the automatic backup of 2.2
    'react-native', 'react-native-gesture-handler', 'react-native-gifted-charts', 'react-native-reanimated',
    'react-native-safe-area-context', 'react-native-screens', 'react-native-svg', 'react-native-web',
    'react-native-worklets', 'zustand',
  ];
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), expected.sort(), 'dependencies');
  assert.deepEqual(Object.keys(pkg.devDependencies).sort(), ['@types/react', 'typescript'], 'devDependencies');
});

test('S.6 the keys of the settings are used only in settings.ts', () => {
  const settings = code(read(SRC, 'settings.ts'));
  for (const key of ['unit', 'weekly_goal', 'step_kg', 'sets_min', 'sets_max']) assert.match(settings, new RegExp(`\\b${key}\\b`), `settings.ts does not use the key ${key}`);
  const bad = [];
  // The settings in a backup need the keys as well (2.2).
  for (const { name, text } of ownSources().filter((f) => !['settings.ts', 'backup/settingsBackup.ts'].includes(f.name))) {
    const all = code(text);
    for (const m of all.matchAll(/['"`](weekly_goal|step_kg|sets_min|sets_max)['"`]/g)) bad.push(`${name}: ${m[0]}`);
    // "unit" alone is also a normal word, for example the name of a prop
    for (const m of all.matchAll(/\b[gs]etSetting\([^)]*['"`]unit['"`]|\bkey\s*=\s*['"]unit['"]/g)) bad.push(`${name}: ${m[0]}`);
  }
  assert.deepEqual(bad, [], 'keys used outside of settings.ts');
});

test('S.7 no date text is read as UTC, and days are right in every time zone', async () => {
  const bad = [];
  for (const { name, text } of ownSources()) {
    code(text).split('\n').forEach((line, i) => {
      // new Date('2027-01-01'), new Date(`${day}...`), new Date(workout.localDate), Date.parse(text)
      if (/new Date\(\s*['"`]|\bDate\.parse\(|new Date\(\s*(?:[\w!?]+\.)*(?:localDate|local_date|newDate|date|day|today|text|selected|iso\w*)!?\s*\)/.test(line)) bad.push(`${name}:${i + 1} ${line.trim()}`);
    });
  }
  assert.deepEqual(bad, [], 'a text goes into new Date or Date.parse');
  const [{ formatDay, formatMonth, parseDay }] = await load('format/date.ts');
  for (const zone of ZONES) {
    inZone(zone, () => {
      assert.equal(formatDay('2027-01-01'), 'Fri, 1 Jan 2027', zone);
      assert.equal(formatDay('2026-12-31'), 'Thu, 31 Dec 2026', zone);
      assert.equal(formatDay('2028-02-29'), 'Tue, 29 Feb 2028', zone);
      const day = parseDay('2027-01-31');
      assert.ok(day instanceof Date, zone);
      assert.deepEqual([day.getFullYear(), day.getMonth(), day.getDate()], [2027, 0, 31], zone);
    });
  }
  assert.equal(formatMonth(2027, 1), 'January 2027');
  assert.equal(formatMonth(2026, 12), 'December 2026');
  for (const text of ['2026-02-30', '2027-02-29', '2026-13-01', '2026-00-10', '1-1-2026', '2026-1-1', 'today', '']) assert.equal(parseDay(text), null, `parseDay("${text}")`);
});

// ---- S.8 ----

const DAY = 86_400_000;
async function phone() {
  const [{ openNodeDb }, { migrate }, { seedExercises }, { saveRow }, { moveWorkout }] =
    await load('db/nodeDb.ts', 'db/migrations.ts', 'data/seedExercises.ts', 'db/rows.ts', 'repo/moveWorkout.ts');
  const db = openNodeDb();
  migrate(db);
  seedExercises(db);
  const clock = { t: new Date(2026, 0, 1).getTime() };
  let ids = 0;
  const env = { db, deviceId: 'check', now: () => ++clock.t, newId: () => `id-${++ids}` };
  /** A workout with two ticked sets and one that is not ticked. */
  const add = (date, hour = 18) => {
    const [y, m, d] = date.split('-').map(Number);
    const start = new Date(y, m - 1, d, hour, 30).getTime();
    const id = saveRow(env, 'workouts', { name: 'Push', local_date: date, started_at: start, ended_at: start + 58 * 60_000, notes: 'Kept' });
    const we = saveRow(env, 'workout_exercises', { workout_id: id, exercise_id: 'ex-bench-press', position: 0 });
    for (const position of [0, 1, 2]) saveRow(env, 'workout_sets', { workout_exercise_id: we, position, weight_kg: 60 + position, reps: 8, rpe: 8, completed_at: position < 2 ? start + (position + 1) * 60_000 : null });
    return id;
  };
  const workout = (id) => db.get('SELECT local_date, started_at, ended_at, name, notes, deleted_at FROM workouts WHERE id = ?', [id]);
  const sets = (id) => db.all(`SELECT s.id, s.workout_exercise_id, s.position, s.set_type, s.weight_kg, s.reps, s.duration_s, s.rpe, s.completed_at, s.deleted_at
    FROM workout_sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id WHERE we.workout_id = ? ORDER BY s.position`, [id]);
  const all = () => ['workouts', 'workout_exercises', 'workout_sets'].map((t) => db.all(`SELECT * FROM ${t} ORDER BY id`));
  return { env, add, workout, sets, all, moveWorkout };
}
const localDate = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const clock = (ms) => new Date(ms).toTimeString().slice(0, 8);

test('S.8 a workout moves with its start, its end and the times of its ticks', async () => {
  const moves = [ // from, to, days
    ['2026-12-15', '2026-12-14', -1], ['2026-12-31', '2026-11-30', -31], ['2027-01-02', '2026-12-30', -3], ['2026-12-30', '2027-01-02', 3],
    ['2028-03-01', '2028-02-29', -1], ['2028-02-28', '2028-03-01', 2], ['2028-03-05', '2028-03-05', 0],
    ['2026-03-30', '2026-03-28', -2], ['2026-10-20', '2026-10-27', 7], ['2026-07-01', '2026-01-01', -181], // the clocks change in between
  ];
  for (const zone of ZONES) {
    const p = await phone();
    inZone(zone, () => {
      for (const [from, to, days] of moves) for (const hour of [0, 18, 22]) {
        const what = `${from} ${hour}:30 to ${to} in ${zone}`;
        const id = p.add(from, hour), other = p.add(from, hour);
        const before = p.workout(id), otherBefore = [p.workout(other), p.sets(other)], sets = p.sets(id);
        p.moveWorkout(p.env, id, to, '2028-03-05');
        const now = p.workout(id);
        assert.equal(now.local_date, to, what);
        const moved = now.started_at - before.started_at;
        assert.equal(Math.round(moved / DAY), days, `${what}: days between the old and the new start`);
        assert.equal(clock(now.started_at), clock(before.started_at), `${what}: the clock time of the start`);
        assert.equal(localDate(now.started_at), to, `${what}: day of the start`);
        assert.equal(now.ended_at - now.started_at, before.ended_at - before.started_at, `${what}: duration`);
        assert.deepEqual([now.name, now.notes, now.deleted_at], ['Push', 'Kept', null], what);
        assert.deepEqual(p.sets(id), sets.map((s) => ({ ...s, completed_at: s.completed_at === null ? null : s.completed_at + moved })), `${what}: the sets, only their ticks move`);
        assert.deepEqual([p.workout(other), p.sets(other)], otherBefore, `${what}: another workout`);
      }
    });
  }
});

test('S.8 a wrong date is refused and changes nothing', async () => {
  const p = await phone();
  const id = p.add('2026-12-20');
  const before = p.all();
  for (const date of ['2026-02-30', '2026-13-01', '1-1-2026', '']) assert.throws(() => p.moveWorkout(p.env, id, date, '2027-01-01'), { message: 'BAD_DATE' }, `"${date}"`);
  assert.throws(() => p.moveWorkout(p.env, id, '2027-01-02', '2027-01-01'), { message: 'FUTURE_DATE' }, 'tomorrow');
  assert.deepEqual(p.all(), before);
  p.moveWorkout(p.env, id, '2027-01-01', '2027-01-01'); // today is not the future
  assert.equal(p.workout(id).local_date, '2027-01-01');
});

test('25.1 the expiry notice: only iOS, only a real build, never asks at the start, replaces itself', () => {
  const all = code(read(SRC, 'expiryNotice.ts'));
  const text = all.slice(0, all.indexOf('export async function setExpiryNotice')); // the switch may ask, see W.3
  assert.match(text, /export (?:async )?function scheduleExpiryNotice\(\s*\)/, 'scheduleExpiryNotice()');
  const at = (pattern, what) => { const i = text.search(pattern); assert.ok(i >= 0, `${what} is missing in expiryNotice.ts`); return i; };
  const schedule = at(/\bscheduleNotificationAsync\(/, 'scheduleNotificationAsync');
  assert.equal(text.match(/\bscheduleNotificationAsync\(/g).length, 1, 'one notification');
  assert.ok(at(/Platform\.OS\s*[!=]==\s*['"]ios['"]/, 'the check for iOS') < schedule, 'iOS is checked before');
  assert.ok(at(/BUILD_TIME\s*(>|<=|===)\s*0/, 'the check BUILD_TIME > 0') < schedule, 'BUILD_TIME is checked before');
  assert.ok(at(/\bgetPermissionsAsync\(/, 'getPermissionsAsync') < schedule, 'the permission is checked before');
  assert.match(text, /\.(granted|status)\b|\{\s*(granted|status)\b/, 'the answer of getPermissionsAsync is used');
  assert.doesNotMatch(text, /requestPermissionsAsync/, 'it must not ask for the permission');
  assert.match(text, /ID = 'expiry'[\s\S]*identifier:\s*ID\b/, 'the fixed identifier replaces the notification of the last start');
  assert.match(text, /The app needs a renewal\. Open your Mac on the same Wi-Fi\./, 'the text');
  assert.match(text, /\b6\b|518_?400/, '6 days');
  const calls = ownSources().filter((f) => f.name !== 'expiryNotice.ts').flatMap((f) => (code(f.text).match(/\bscheduleExpiryNotice\(/g) ?? []).map(() => f.name));
  assert.deepEqual(calls, ['app/_layout.tsx'], 'called once, in app/_layout.tsx');
});
