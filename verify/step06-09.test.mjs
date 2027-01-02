// Static checks for steps 06 to 09. See docs/test-plans/steps-06-09.md.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { APP, ROOT } from './lib.mjs';

const SRC = join(APP, 'src');
const UI = join(SRC, 'components', 'ui');

function read(...path) {
  const file = join(...path);
  assert.ok(existsSync(file), `missing file: ${file}`);
  return readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
}
/** Without comments, but with the same number of lines. The // of a URL stays. */
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, '')).replace(/(^|[^:])\/\/.*$/gm, '$1');

function sources(...dirs) {
  return dirs.flatMap((dir) => {
    const path = join(SRC, dir);
    assert.ok(existsSync(path), `missing folder: ${path}`);
    return readdirSync(path, { recursive: true, withFileTypes: true })
      .filter((d) => d.isFile() && /\.tsx?$/.test(d.name))
      .map((d) => ({ name: join(d.parentPath, d.name).slice(SRC.length + 1).replaceAll('\\', '/'), text: read(d.parentPath, d.name) }));
  });
}

test('6.1 the theme has the colours, sizes and exports of the step', () => {
  const theme = code(read(SRC, 'theme.ts'));
  const colours = {
    background: ['#F6F7F9', '#101214'], card: ['#FFFFFF', '#1A1D21'], text: ['#15181C', '#F1F3F5'],
    textDim: ['#5B6470', '#9BA4AF'], border: ['#DDE1E6', '#2C3137'], accent: ['#1F6FEB', '#6CA6FF'],
    onAccent: ['#FFFFFF', '#0B1420'], success: ['#1A7F4B', '#4CC38A'], successSoft: ['#E3F4EA', '#16301F'],
    danger: ['#C62F2F', '#FF7B72'],
  };
  for (const [name, [light, dark]] of Object.entries(colours)) {
    const found = [...theme.matchAll(new RegExp(`\\b${name}['"]?\\s*:\\s*['"](#[0-9a-f]+)['"]`, 'gi'))].map((m) => m[1].toUpperCase());
    assert.deepEqual(found, [light, dark], `${name}: expected light ${light}, then dark ${dark}`);
  }
  const space = theme.match(/export const space\b[^=]*=\s*\{([^}]*)\}/)?.[1];
  assert.ok(space, 'theme.ts does not export const space = { ... }');
  const sizes = Object.fromEntries([...space.matchAll(/(\w+)\s*:\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]));
  assert.deepEqual(sizes, { xs: 4, s: 8, m: 12, l: 16, xl: 24 }, 'space');
  assert.match(theme, /export const radius\b[^=]*=\s*12\b/, 'radius is not 12');
  assert.match(theme, /export (function|const) useTheme\b/, 'useTheme is not exported');
  assert.match(theme, /export type Theme\b/, 'type Theme is not exported');
  assert.match(theme, /import\s*\{[^}]*\buseColorScheme\b[^}]*\}\s*from\s*['"]react-native['"]/, 'useColorScheme must come from react-native');
});

test('6.2 every component has its own file and is exported by index.ts', () => {
  const index = code(read(UI, 'index.ts'));
  for (const name of ['Screen', 'AppText', 'Button', 'Card', 'Chip', 'Field', 'EmptyState']) {
    assert.match(code(read(UI, `${name}.tsx`)), new RegExp(`export\\b[^;\\n]*\\b${name}\\b`), `${name}.tsx does not export ${name}`);
    assert.match(index, new RegExp(`export\\s*(\\*|\\{[^}]*\\b${name}\\b[^}]*\\})\\s*from\\s*['"](?:\\.|@/components/ui)/${name}['"]`), `index.ts does not export ${name}`);
  }
});

test('6.3 screens and components follow the rules', () => {
  const rules = [
    ['fixed colour', /['"`]#[0-9a-f]{3,8}['"`]|\b(rgba?|hsla?)\(/i],
    ['fixed colour name', /colou?r['"]?\s*[:=]\s*\{?\s*['"](white|black|red|green|blue|gr[ae]y|orange|yellow|purple|pink|brown|silver)['"]/i],
    ['any', /[:<|&]\s*any\b|\bas\s+any\b|\bany\s*\[\]|,\s*any\s*[>,]/],
    ['expo-sqlite', /['"]expo-sqlite/],
    ['own SQL write', /\b(INSERT\s+(OR\s+\w+\s+)?INTO|REPLACE\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/i],
    ['fetch', /\bfetch\s*\(/],
  ];
  const files = sources('app', 'components');
  assert.ok(files.length >= 14, `only ${files.length} files found in src/app and src/components`);
  const bad = [];
  for (const { name, text } of files) {
    code(text).split('\n').forEach((line, i) => {
      for (const [rule, pattern] of rules) if (pattern.test(line)) bad.push(`${name}:${i + 1} ${rule}: ${line.trim()}`);
    });
    if (/@ts-(ignore|nocheck)/.test(text)) bad.push(`${name} @ts-ignore or @ts-nocheck`); // these are comments
    const lines = text.replace(/\n$/, '').split('\n').length;
    if (lines >= 250) bad.push(`${name} has ${lines} lines, it must stay under 250`);
  }
  assert.deepEqual(bad, [], `rules broken:\n${bad.join('\n')}`);
});

test('7.1 the five tabs are there and use Tabs from expo-router', () => {
  const tabs = join(SRC, 'app', '(tabs)');
  for (const name of ['_layout', 'index', 'history', 'progress', 'exercises', 'settings']) read(tabs, `${name}.tsx`);
  assert.equal(existsSync(join(SRC, 'app', 'index.tsx')), false, 'the old src/app/index.tsx must be deleted');
  assert.match(code(read(tabs, '_layout.tsx')), /import\s*\{[^}]*\bTabs\b[^}]*\}\s*from\s*['"]expo-router['"]/, 'Tabs must come from expo-router');
  const native = sources('app', 'components').filter((f) => /NativeTabs|unstable-native-tabs/.test(code(f.text))).map((f) => f.name);
  assert.deepEqual(native, [], 'NativeTabs is used');
});

test('7.2 @expo/vector-icons is the only new package', () => {
  const pkg = JSON.parse(read(APP, 'package.json'));
  // The packages after step 05, written down by hand, plus the one of step 07.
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

test('9.1 the core is untouched: the checks of step 04 pass', () => {
  // Node skips nested test runs when NODE_TEST_CONTEXT is inherited, and `node --test` would
  // set it again for the `npm run check` inside step 04. So the file is run directly, without it.
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const run = spawnSync(process.execPath, [join(ROOT, 'verify', 'step04.test.mjs')], { cwd: ROOT, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const output = `${run.stdout}${run.stderr}`;
  assert.equal(run.status, 0, `step04.test.mjs failed:\n${output}`);
  assert.match(run.stdout, /^(#|ℹ) pass [1-9]/m, `step04.test.mjs ran no tests:\n${output}`);
});
