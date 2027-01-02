// Static checks for steps 26 to 30. See docs/test-plans/steps-26-36.md.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { test } from 'node:test';
import { APP, KNOWN_FAILURES, PLAN, runCheck } from './lib.mjs';

const SRC = join(APP, 'src');
const REF = join(PLAN, 'reference');
const MOVED = ['records', 'target', 'overview', 'bodyWeightRepo', 'compare', 'recentSets'].map((n) => `${n}.test.ts`);
const LOGIC = [
  'analytics/records.ts', 'analytics/target.ts', 'analytics/overview.ts', 'analytics/compare.ts', 'analytics/bestSet.ts',
  'analytics/summaryText.ts', 'analytics/progress.ts', 'repo/overviewRepo.ts', 'repo/bodyWeightRepo.ts', 'format/length.ts',
  'format/date.ts', 'components/charts/scale.ts',
];
const SCREENS = [
  'components/charts/LineCard.tsx', 'components/charts/BarCard.tsx', 'components/charts/WeekRing.tsx', 'app/chart-test.tsx',
  'components/exercise/ExerciseProgress.tsx', 'components/workout/TargetStrip.tsx', 'components/workout/RecordLine.tsx',
  'app/exercise/[id].tsx', 'app/workout/summary.tsx',
];
const read = (...path) => readFileSync(join(...path), 'utf8').replaceAll('\r\n', '\n');
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, '')).replace(/(^|[^:])\/\/.*$/gm, '$1');
const files = readdirSync(SRC, { recursive: true, withFileTypes: true }).filter((d) => d.isFile() && /\.tsx?$/.test(d.name))
  .map((d) => ({ name: join(d.parentPath, d.name).slice(SRC.length + 1).replaceAll('\\', '/'), text: code(read(d.parentPath, d.name)) }));
const using = (pattern) => files.filter((f) => pattern.test(f.text)).map((f) => f.name).sort();
const textOf = (name) => files.find((f) => f.name === name)?.text ?? assert.fail(`missing: ${name}`);

test('S.1 every file exists, and DaysCard does not', () => {
  assert.deepEqual([...LOGIC, ...SCREENS].filter((f) => !existsSync(join(SRC, f))), [], 'missing');
  assert.deepEqual(using(/DaysCard/), []);
  assert.equal(existsSync(join(SRC, 'components', 'DaysCard.tsx')), false);
});

test('S.2 the logic has no React or Expo, and nothing disables the types', () => {
  for (const f of LOGIC) {
    const imports = [...textOf(f).matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
    assert.deepEqual(imports.filter((i) => !/^\.\.?\/.*\.ts$/.test(i) || /expoDb|appDb/.test(i)), [], f);
  }
  assert.deepEqual(using(/@ts-(ignore|nocheck|expect-error)/), []);
  assert.deepEqual(files.filter((f) => f.text.split('\n').length > 250).map((f) => f.name).filter((n) => !/^(db|data)\//.test(n)), [], 'too long');
});

test('S.3 the copied logic and the database are unchanged', () => {
  for (const f of ['analytics/strength.ts', 'analytics/consistency.ts', 'repo/statsRepo.ts', ...readdirSync(join(REF, 'src', 'db')).map((n) => `db/${n}`)]) {
    assert.equal(read(SRC, f), read(REF, 'src', f), f);
  }
});

test('S.4 the chart library is used in one folder, without animation and gradient', () => {
  const users = using(/react-native-gifted-charts/);
  assert.ok(users.length > 0);
  assert.deepEqual(users.filter((f) => !f.startsWith('components/charts/')), []);
  for (const f of users) assert.doesNotMatch(textOf(f), /\b(isAnimated|animateOnDataChange|areaChart|showGradient)\b(?!\s*=\s*\{false\})/, f);
});

test('S.5 words and colours', () => {
  const bad = [];
  for (const { name, text } of files.filter((f) => /\.tsx$/.test(f.name) || LOGIC.includes(f.name))) {
    for (const m of text.matchAll(/(['"`])((?:(?!\1)[^\n\\]|\\.)*)\1|>([^<>{}()=;\n]+)</g)) {
      const shown = m[2] ?? m[3];
      if (/\b[Rr]est\b|[a-z]!(\s|$)/.test(shown)) bad.push(`${name}: ${shown}`);
    }
  }
  assert.deepEqual(bad, []);
  for (const f of ['app/workout/summary.tsx', 'app/exercise/[id].tsx', ...files.map((x) => x.name).filter((n) => /^components\/(charts|exercise)\//.test(n))]) {
    assert.doesNotMatch(textOf(f), /theme\.danger|kind="danger"/, `${f} uses red`);
  }
});

test('S.7 "Use" is one write, and S.8 a record vibrates once', () => {
  assert.match(textOf('components/workout/TargetStrip.tsx'), /label="Use"/);
  assert.doesNotMatch(textOf('components/workout/TargetStrip.tsx'), /\bwrite\(/, 'only the card writes');
  const fill = textOf('components/workout/ExerciseCard.tsx').match(/const fillTarget = [\s\S]*?\n  \};/)?.[0] ?? assert.fail('fillTarget');
  assert.equal(fill.match(/\bwrite\(/g)?.length, 1);
  // The automatic backup of 2.2 has its own, which is not for a record.
  const users = using(/NotificationFeedbackType\.Success/).filter((f) => !f.startsWith('components/autoBackup/'));
  assert.ok(users.length > 0, 'the vibration of a record');
  for (const f of users) assert.match(textOf(f), /impactAsync|ImpactFeedbackStyle/, `${f}: one or the other`);
});

test('S.9 no own week maths', () => {
  const bad = files.filter((f) => /\.getDay\(\)/.test(f.text)).map((f) => f.name);
  assert.deepEqual(bad.filter((n) => !['analytics/strength.ts', 'format/date.ts', 'format/month.ts'].includes(n)), []);
});

test('U.1 the copied tests are unchanged, and S.10 everything passes except the known one', () => {
  for (const f of MOVED) {
    assert.equal(read(APP, 'tests', f), read(REF, 'tests', 'later', f), f);
    assert.equal(existsSync(join(APP, 'tests', 'later', f)), false, `tests/later/${f} must be moved`);
  }
  assert.equal(read(APP, 'tests', 'strength.test.ts'), read(REF, 'tests', 'strength.test.ts'));
  const r = runCheck();
  assert.ok(r.typesOk, r.typesOutput);
  assert.deepEqual(r.failed, KNOWN_FAILURES, r.output);
});

const bundle = promisify(execFile);
// The release app finds its files in another way than Metro does: a library can work in one and be missing in the other.
test('S.11 the code of the release app can be bundled, for both phones', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sd-bundle-'));
  try {
    await Promise.all(['android', 'ios'].map(async (platform) => {
      const out = join(dir, `${platform}.js`);
      await bundle(process.execPath, [join(APP, 'node_modules', 'expo', 'bin', 'cli'), 'export:embed', '--platform', platform, '--dev', 'false',
        '--entry-file', 'node_modules/expo-router/entry.js', '--bundle-output', out], { cwd: APP, env: { ...process.env, EXPO_NO_TELEMETRY: '1' } })
        .catch((e) => assert.fail(`${platform}: ${`${e.stdout}${e.stderr}`.slice(-1500)}`));
      assert.match(readFileSync(out, 'utf8'), /Estimated 1RM/, `${platform}: the page of an exercise is in it`);
    }));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
