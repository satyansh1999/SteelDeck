// Checks for step 02. See docs/test-plans/step-02.md.
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { APP, PLAN, ROOT } from './lib.mjs';

const json = (p) => JSON.parse(readFileSync(join(APP, p), 'utf8'));
const plugin = (expo, name) => expo.plugins.find((p) => (Array.isArray(p) ? p[0] : p) === name);

test('2.1 Expo SDK 58 and React Native 0.88', () => {
  const { dependencies } = json('package.json');
  assert.match(dependencies.expo, /^[~^]?58\./);
  assert.match(dependencies['react-native'], /^[~^]?0\.88\./);
});

test('2.2 every package of the step is installed', () => {
  const { dependencies } = json('package.json');
  const wanted = ['expo-sqlite', 'expo-crypto', 'expo-keep-awake', 'expo-haptics', 'expo-notifications', 'expo-file-system',
    'expo-sharing', 'expo-document-picker', 'react-native-svg', 'expo-linear-gradient', 'react-native-gifted-charts', 'zustand'];
  assert.deepEqual(wanted.filter((p) => !dependencies[p]), []);
});

test('2.3 the icons are the ones of the plan', () => {
  const from = join(PLAN, 'reference', 'assets', 'images');
  for (const f of readdirSync(from)) {
    assert.ok(readFileSync(join(from, f)).equals(readFileSync(join(APP, 'assets', 'images', f))), f);
  }
});

test('2.4 app.json', () => {
  const { expo } = json('app.json');
  assert.equal(expo.name, 'SteelDeck');
  assert.equal(expo.slug, 'steeldeck');
  assert.equal(expo.scheme, 'steeldeck');
  assert.equal(expo.version, '0.1.0');
  assert.equal(expo.userInterfaceStyle, 'automatic');
  assert.equal(expo.ios.bundleIdentifier, 'dev.satyansh.steeldeck');
  assert.equal(expo.ios.icon, undefined);
  assert.equal(expo.android.package, 'dev.satyansh.steeldeck');
  assert.deepEqual(expo.android.permissions, ['android.permission.SCHEDULE_EXACT_ALARM', 'android.permission.USE_EXACT_ALARM']);
  assert.equal(expo.icon, './assets/images/icon.png');
  assert.deepEqual(expo.android.adaptiveIcon, {
    backgroundColor: '#23202B',
    foregroundImage: './assets/images/android-icon-foreground.png',
    monochromeImage: './assets/images/android-icon-monochrome.png',
  });
  assert.deepEqual(plugin(expo, 'expo-notifications'), ['expo-notifications',
    { enableRemoteNotifications: false, icon: './assets/images/notification-icon.png', color: '#FF6B4A' }]);
  assert.deepEqual(plugin(expo, 'expo-splash-screen')?.[1],
    { backgroundColor: '#23202B', image: './assets/images/splash-icon.png', imageWidth: 120 });
  assert.equal(expo.experiments.reactCompiler, false);
});

test('2.5 tsconfig.json', () => {
  const ts = json('tsconfig.json');
  for (const o of ['allowImportingTsExtensions', 'noEmit', 'noUnusedLocals']) assert.equal(ts.compilerOptions[o], true, o);
  assert.equal(ts.compilerOptions.strict, true);
  assert.deepEqual(ts.exclude, ['node_modules', 'tests', 'src/db/nodeDb.ts']);
});

test('2.6 scripts', () => {
  const { scripts } = json('package.json');
  assert.equal(scripts.typecheck, 'tsc --noEmit');
  assert.equal(scripts.test, 'node --no-warnings --test "tests/*.test.ts"');
  assert.equal(scripts.check, 'npm run typecheck && npm run test');
  assert.equal(scripts['reset-project'], undefined);
});

test('2.7 build info, no inner repository, ignore rules', () => {
  assert.match(readFileSync(join(APP, 'src', 'buildInfo.ts'), 'utf8'), /export const BUILD_TIME = 0;/);
  assert.equal(existsSync(join(APP, '.git')), false);
  const ignore = readFileSync(join(ROOT, '.gitignore'), 'utf8').split(/\r?\n/);
  for (const line of ['dist/', 'tools/iphone.env', 'mobile/.env.local', '.DS_Store']) assert.ok(ignore.includes(line), line);
});

test('2.8 the type check passes', () => {
  execSync('npm run typecheck', { cwd: APP, stdio: 'pipe' });
});
