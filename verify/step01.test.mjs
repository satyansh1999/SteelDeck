// Checks for step 01. See docs/test-plans/step-01.md.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT, adb, exe, sdk } from './lib.mjs';

test('1.1 node is 22.18 or newer', () => {
  const [major, minor] = process.versions.node.split('.').map(Number);
  assert.ok(major > 22 || (major === 22 && minor >= 18), process.versions.node);
});

test('1.2 node runs a TypeScript test without a flag', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sd-ts-'));
  const file = join(dir, 'a.test.ts');
  writeFileSync(file, "import { test } from 'node:test';\nconst n: number = 1;\ntest('t', () => { if (n !== 1) throw new Error(); });\n");
  execFileSync(process.execPath, ['--test', file], { stdio: 'pipe' });
});

test('1.3 java is 17 or newer and JAVA_HOME points to it', () => {
  assert.ok(process.env.JAVA_HOME, 'JAVA_HOME is not set');
  const out = spawnSync(join(process.env.JAVA_HOME, 'bin', exe('java')), ['-version'], { encoding: 'utf8' }).stderr;
  const major = Number(out.match(/version "(\d+)/)?.[1]);
  assert.ok(major >= 17, out);
});

test('1.4 adb prints a version', () => {
  assert.match(adb('version'), /Android Debug Bridge version \d/);
});

test('1.5 the SDK has a platform, build-tools and the emulator', () => {
  for (const d of ['platforms', 'build-tools']) assert.ok(readdirSync(join(sdk(), d)).length, d);
  assert.ok(existsSync(join(sdk(), 'emulator', exe('emulator'))));
});

test('1.6 an emulator exists and has booted', () => {
  const avds = execFileSync(join(sdk(), 'emulator', exe('emulator')), ['-list-avds'], { encoding: 'utf8' });
  assert.match(avds, /\S/, 'no AVD');
  assert.equal(adb('shell', 'getprop', 'sys.boot_completed').trim(), '1');
});

test('1.7 SteelDeck is a git repository with an email', () => {
  const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' }).trim();
  assert.equal(git('rev-parse', '--is-inside-work-tree'), 'true');
  assert.match(git('config', 'user.email'), /@/);
});
