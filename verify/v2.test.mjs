// Static checks for release v2.0: V.12 of docs/specs/v2.0-product.md, the rules of docs/specs/v2.0-brief.md.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { APP, KNOWN_FAILURES, ROOT, runCheck } from './lib.mjs';

/** The last commit before this release. */
const BEFORE = 'e8fcc0d';
const SRC = join(APP, 'src');
const FROZEN_FOLDERS = ['db', 'data'];
/** What 2.2 changes on purpose: starter exercises, search, merging and settings in a backup, automatic backup. */
const NEW_PACKAGES = ['expo-background-task', 'expo-task-manager'];
const NEW_IN_LOCK = [...NEW_PACKAGES, 'unimodules-app-loader'];
const CHANGED_IN_2_2 = ['data/seedExercises.ts', 'repo/exerciseRepo.ts'];
const ADDED_IN_2_2 = ['data/nameKey.ts'];
const SQL_IN_2_2 = ['backup/duplicates.ts', 'backup/merging.ts', 'backup/settingsBackup.ts'];
const FROZEN = [
  'format/format.ts', ...['strength', 'records', 'overview', 'compare', 'consistency', 'target', 'bestSet'].map((f) => `analytics/${f}.ts`),
  ...['statsRepo', 'overviewRepo', 'historyRepo', 'exerciseRepo', 'bodyWeightRepo'].map((f) => `repo/${f}.ts`),
];

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const same = (text) => text.replaceAll('\r\n', '\n');
const read = (...path) => { const file = join(...path); assert.ok(existsSync(file), `missing file: ${file}`); return same(readFileSync(file, 'utf8')); };
const before = (path) => same(git('show', `${BEFORE}:${path}`));
const filesBefore = git('ls-tree', '-r', '--name-only', BEFORE, 'mobile/src').split('\n').filter(Boolean).map((f) => f.replace('mobile/src/', ''));
/** Without comments, but with the same number of lines. The // of a URL stays. */
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, '')).replace(/(^|[^:])\/\/.*$/gm, '$1');
const sources = () => readdirSync(SRC, { recursive: true, withFileTypes: true }).filter((d) => d.isFile() && /\.tsx?$/.test(d.name))
  .map((d) => { const name = join(d.parentPath, d.name).slice(SRC.length + 1).replaceAll('\\', '/'); return { name, text: read(SRC, name) }; });
const isFrozen = (name) => FROZEN.includes(name) || FROZEN_FOLDERS.some((folder) => name.startsWith(`${folder}/`));
/** Every line of the app's own files that fits the pattern. */
const lines = (pattern, files = sources()) => files.filter((f) => !isFrozen(f.name))
  .flatMap(({ name, text }) => code(text).split('\n').flatMap((line, i) => (pattern.test(line) ? [`${name}:${i + 1} ${line.trim()}`] : [])));

test('V.12 a: no type error, and only the known failure', () => {
  const r = runCheck();
  assert.ok(r.typesOk, r.typesOutput);
  assert.ok(r.total > 100, `only ${r.total} tests ran`);
  assert.deepEqual(r.failed, KNOWN_FAILURES, 'failed tests; run npm run test in mobile to see why');
});

test('V.12 b: files under 250 lines', () => {
  const long = sources().map(({ name, text }) => [name, text.replace(/\n$/, '').split('\n').length]).filter(([name, n]) => !isFrozen(name) && n >= 250);
  assert.deepEqual(long, []);
});

test('V.12 c: fixed colors only in the files of the themes', () => {
  const own = sources().filter((f) => !/^themes(\.ts$|\/)/.test(f.name));
  assert.deepEqual(lines(/['"`]#[0-9a-f]{3,8}['"`]|\b(rgba?|hsla?)\(/i, own), []);
  assert.deepEqual(lines(/colou?r['"]?\s*[:=]\s*\{?\s*['"](white|black|red|green|blue|gr[ae]y|orange|yellow|purple|pink|brown|silver)['"]/i, own), []);
});

test('V.12 d: no "any", no switched off type check', () => {
  assert.deepEqual(lines(/[:<|&]\s*any\b|\bas\s+any\b|\bany\s*\[\]|,\s*any\s*[>,]/), []);
  assert.deepEqual(sources().filter((f) => /@ts-(ignore|nocheck|expect-error)/.test(f.text)).map((f) => f.name), []);
});

test('V.12 e: only the packages of the automatic backup are new, and one native change: the color of the navigation bar', () => {
  const now = JSON.parse(read(APP, 'package.json')), then = JSON.parse(before('mobile/package.json'));
  const old = (all) => all && Object.fromEntries(Object.entries(all).filter(([name]) => !NEW_PACKAGES.includes(name)));
  for (const part of ['dependencies', 'devDependencies', 'overrides']) assert.deepEqual(old(now[part]), then[part], part);
  const packages = (text) => Object.entries(JSON.parse(text).packages).filter(([name]) => name && !NEW_IN_LOCK.includes(name.replace('node_modules/', ''))).map(([name, p]) => `${name}@${p.version}`).sort();
  assert.deepEqual(packages(read(APP, 'package-lock.json')), packages(before('mobile/package-lock.json')), 'package-lock.json');
  const app = (text) => { const { expo } = JSON.parse(text); delete expo.version; delete expo.android?.versionCode; delete expo.ios?.buildNumber; return expo; };
  const plugin = './plugins/navigation-bar';
  const config = app(read(APP, 'app.json'));
  assert.ok(config.plugins.includes(plugin), plugin);
  config.plugins = config.plugins.filter((p) => p !== plugin && !NEW_PACKAGES.includes(p));
  assert.deepEqual(config, app(before('mobile/app.json')), 'app.json, other than the version');
  const imported = new Set(sources().flatMap((f) => [...code(f.text).matchAll(/^(?:import|export)\s[^'";]*?from\s*['"]([^'"./][^'"]*)['"]/gm)].map((m) => m[1]))
    .filter((name) => !/^(@\/|node:)/.test(name)).map((name) => name.split('/').slice(0, name.startsWith('@') ? 2 : 1).join('/')));
  assert.deepEqual([...imported].filter((name) => !now.dependencies[name]), [], 'imported, but not in package.json');
});

test('V.12 f: the copied files are as before', () => {
  const wrong = [];
  for (const name of [...FROZEN, ...filesBefore.filter((f) => FROZEN_FOLDERS.some((folder) => f.startsWith(`${folder}/`)))]) {
    if (!existsSync(join(SRC, name))) wrong.push(`${name} is missing`);
    else if (!CHANGED_IN_2_2.includes(name) && read(SRC, name) !== before(`mobile/src/${name}`)) wrong.push(`${name} differs`);
  }
  assert.deepEqual(wrong, []);
  const added = sources().map((f) => f.name).filter((name) => FROZEN_FOLDERS.some((folder) => name.startsWith(`${folder}/`)) && !filesBefore.includes(name) && !ADDED_IN_2_2.includes(name));
  assert.deepEqual(added, [], 'new files in db or data: the database layout does not change');
});

test('V.12 g: SQL for reading is in src/repo, and nothing writes by itself', () => {
  assert.deepEqual(lines(/\b(INSERT\s+(OR\s+\w+\s+)?INTO|REPLACE\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/i), []);
  const fresh = sources().filter((f) => !filesBefore.includes(f.name) && !f.name.startsWith('repo/') && !SQL_IN_2_2.includes(f.name));
  assert.deepEqual(fresh.filter((f) => /\bSELECT\b[\s\S]*?\bFROM\b/.test(code(f.text))).map((f) => f.name), [], 'new files with SQL outside src/repo');
});

test('V.12 h: src/analytics runs in Node: no React, only relative .ts imports', () => {
  const wrong = [];
  for (const { name, text } of sources().filter((f) => f.name.startsWith('analytics/'))) {
    if (name.endsWith('.tsx')) wrong.push(`${name} is a component`);
    for (const [, from] of code(text).matchAll(/^(?:import|export)\b(?:[^;'"]*?\bfrom)?\s*['"]([^'"]+)['"]/gm)) if (!/^\.\.?\/.*\.ts$/.test(from) || /expoDb/.test(from)) wrong.push(`${name}: ${from}`);
  }
  assert.deepEqual(wrong, []);
});

test('V.12 i: everybody asks theme.ts whether the app is light or dark', () => {
  assert.deepEqual(sources().filter((f) => f.name !== 'theme.ts' && /\buseColorScheme\b|\bAppearance\./.test(code(f.text))).map((f) => f.name), []);
});

test('V.12 j: four tabs, settings and workouts are pages, version 2.2.0', () => {
  const tabs = [...code(read(SRC, 'app', '(tabs)', '_layout.tsx')).matchAll(/<Tabs\.Screen\s[^>]*?\bname="(\w+)"/g)].map((m) => m[1]);
  if (tabs.length) assert.deepEqual(tabs, ['index', 'history', 'progress', 'exercises']);
  assert.deepEqual(readdirSync(join(SRC, 'app', '(tabs)')).sort(), ['_layout.tsx', 'exercises.tsx', 'history.tsx', 'index.tsx', 'progress.tsx']);
  for (const page of ['settings.tsx', 'workouts.tsx']) assert.ok(existsSync(join(SRC, 'app', page)), `app/${page}`);
  assert.deepEqual([JSON.parse(read(APP, 'package.json')).version, JSON.parse(read(APP, 'app.json')).expo.version], ['2.2.0', '2.2.0']);
  assert.match(read(ROOT, 'CHANGELOG.md'), /^## 2\.0\.0\b.* - 2027-\d\d-\d\d$/m);
});

test('V.12 k: the keys of the settings are those of P04, P05 and 4.4', () => {
  const all = sources().map((f) => code(f.text)).join('\n');
  for (const key of ['theme_mode', 'color_theme', 'progress_time', 'progress_exercise', 'progress_muscle']) assert.match(all, new RegExp(`['"\`]${key}['"\`]`), `no file uses the key ${key}`);
});

test('V.12 l: the testIDs of the UX document are in the code', () => {
  const all = sources().map((f) => code(f.text)).join('\n');
  const ids = ['gear', 'set-mode', 'set-theme', 'set-unit', 'set-goal', 'set-step', 'set-sets', 'backup-save', 'backup-status', 'backup-text', 'backup-restore', 'trash-row', 'expiry-notice', 'sets-min', 'sets-max', 'chip-calendar', 'chip-list', 'filter-clear-all'];
  assert.deepEqual(ids.filter((id) => !new RegExp(`['"\`]${id}['"\`]`).test(all)), []);
  const made = ['unit-', 'goal-', 'step-', 'theme-', 'mode-', 'filter-', 'time-'];
  assert.deepEqual(made.filter((id) => !new RegExp(`['"\`]${id}(\\$\\{|\\w)`).test(all)), [], 'testIDs that are put together');
});
