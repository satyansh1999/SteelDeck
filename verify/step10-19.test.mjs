// Static checks for steps 10 to 19. See docs/test-plans/steps-10-19.md.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { APP, KNOWN_FAILURES, PLAN, runCheck } from './lib.mjs';

const SRC = join(APP, 'src');
const REF = join(PLAN, 'reference');
const MOVED = ['restTimer.test.ts', 'routineFromWorkout.test.ts'];

function read(...path) {
  const file = join(...path);
  assert.ok(existsSync(file), `missing file: ${file}`);
  return readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
}
/** Without comments, but with the same number of lines. The // of a URL stays. */
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, '')).replace(/(^|[^:])\/\/.*$/gm, '$1');
const filesIn = (root) => readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile()).map((d) => join(d.parentPath, d.name).slice(root.length + 1).replaceAll('\\', '/'));
function sources(...dirs) {
  return dirs.flatMap((dir) => {
    assert.ok(existsSync(join(SRC, dir)), `missing folder: src/${dir}`);
    return filesIn(join(SRC, dir)).filter((f) => /\.tsx?$/.test(f)).map((f) => ({ name: `${dir}/${f}`, text: read(SRC, dir, f) }));
  });
}

test('S.1 every file of the steps exists, and the test button is gone', () => {
  const wanted = [
    'components/Elapsed.tsx', 'app/workout/[id].tsx', 'hooks/useUnit.ts', 'components/workout/ExerciseCard.tsx',
    'components/workout/SetRow.tsx', 'components/ui/ActionSheet.tsx', 'app/workout/add-exercise.tsx', 'app/workout/summary.tsx',
    'timer/restTimer.ts', 'timer/restAlarm.ts', 'timer/useRest.ts', 'components/workout/RestBar.tsx', 'app/routine/edit.tsx',
  ];
  assert.deepEqual(wanted.filter((f) => !existsSync(join(SRC, f))), [], 'missing in src');
  assert.match(code(read(SRC, 'components', 'ui', 'index.ts')), /from\s*['"](?:\.|@\/components\/ui)\/ActionSheet['"]/, 'ui/index.ts does not export ActionSheet');
  const left = sources('app', 'components').filter((f) => /add bench press|coming in step/i.test(code(f.text))).map((f) => f.name);
  assert.deepEqual(left, [], 'text of an earlier step is still there');
});

test('S.2 screens, components, hooks and timer follow the rules', () => {
  const rules = [
    ['fixed colour', /['"`]#[0-9a-f]{3,8}['"`]|\b(rgba?|hsla?)\(/i],
    ['fixed colour name', /colou?r['"]?\s*[:=]\s*\{?\s*['"](white|black|red|green|blue|gr[ae]y|orange|yellow|purple|pink|brown|silver)['"]/i],
    ['any', /[:<|&]\s*any\b|\bas\s+any\b|\bany\s*\[\]|,\s*any\s*[>,]/],
    ['expo-sqlite', /['"]expo-sqlite/],
    ['own SQL write', /\b(INSERT\s+(OR\s+\w+\s+)?INTO|REPLACE\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/i],
    ['fetch', /\bfetch\s*\(/],
  ];
  const bad = [];
  for (const { name, text } of sources('app', 'components', 'hooks', 'timer')) {
    code(text).split('\n').forEach((line, i) => {
      for (const [rule, pattern] of rules) if (pattern.test(line)) bad.push(`${name}:${i + 1} ${rule}: ${line.trim()}`);
    });
    if (/@ts-(ignore|nocheck)/.test(text)) bad.push(`${name} @ts-ignore or @ts-nocheck`);
    const lines = text.replace(/\n$/, '').split('\n').length;
    if (lines >= 250) bad.push(`${name} has ${lines} lines, it must stay under 250`);
  }
  assert.deepEqual(bad, [], `rules broken:\n${bad.join('\n')}`);
  const imports = [...code(read(SRC, 'timer', 'restTimer.ts')).matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  assert.deepEqual(imports.filter((f) => !/^\.\.?\/.*\.ts$/.test(f) || /expoDb/.test(f)), [], 'restTimer.ts may only import relative .ts files without React or Expo');
});

test('S.3 the two tests moved up unchanged, and 63 tests pass except the known one', () => {
  for (const f of MOVED) {
    assert.equal(read(APP, 'tests', f), read(REF, 'tests', 'later', f), `tests/${f} differs from the plan`);
    assert.equal(existsSync(join(APP, 'tests', 'later', f)), false, `tests/later/${f} must be moved, not copied`);
  }
  const r = runCheck();
  assert.ok(r.typesOk, r.typesOutput);
  assert.equal(r.total, 63, r.output);
  assert.deepEqual(r.failed, KNOWN_FAILURES, r.output);
});

test('S.4 the copied core is unchanged, only routineRepo.ts gained routineFromWorkout', () => {
  const different = [];
  for (const folder of ['src', 'tests']) {
    for (const f of filesIn(join(REF, folder))) {
      if (f === 'repo/routineRepo.ts' || MOVED.some((m) => f === `later/${m}`)) continue;
      const mine = join(APP, folder, f);
      if (!existsSync(mine)) different.push(`${folder}/${f} is missing`);
      else if (read(mine) !== read(REF, folder, f)) different.push(`${folder}/${f} differs`);
    }
  }
  assert.deepEqual(different, []);
  const before = read(REF, 'src', 'repo', 'routineRepo.ts').trimEnd();
  const now = read(SRC, 'repo', 'routineRepo.ts');
  assert.ok(now.startsWith(before), 'the existing part of routineRepo.ts was changed');
  const added = code(now.slice(before.length));
  assert.match(added, /export function routineFromWorkout\(\s*env: Env,\s*workoutId: string,?\s*\): string/, 'routineFromWorkout is missing at the end');
  assert.deepEqual([...added.matchAll(/^(?:export|import|function|const|let)\b.*$/gm)].length, 1, `more than routineFromWorkout was added:\n${added}`);
});

test('S.5 no package was added since step 09', () => {
  const pkg = JSON.parse(read(APP, 'package.json'));
  const expected = [
    '@expo/ui', '@expo/vector-icons', 'expo', 'expo-constants', 'expo-crypto', 'expo-device', 'expo-document-picker',
    'expo-file-system', 'expo-font', 'expo-glass-effect', 'expo-haptics', 'expo-image', 'expo-keep-awake',
    'expo-linear-gradient', 'expo-linking', 'expo-notifications', 'expo-router', 'expo-sharing', 'expo-splash-screen',
    'expo-sqlite', 'expo-status-bar', 'expo-symbols', 'expo-system-ui', 'expo-web-browser', 'react', 'react-dom',
    'react-native', 'react-native-gesture-handler', 'react-native-gifted-charts', 'react-native-reanimated',
    'react-native-safe-area-context', 'react-native-screens', 'react-native-svg', 'react-native-web',
    'react-native-worklets', 'zustand',
  ];
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), expected.sort(), 'dependencies');
  assert.deepEqual(Object.keys(pkg.devDependencies).sort(), ['@types/react', 'typescript'], 'devDependencies');
});
