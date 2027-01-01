// Checks for step 04. See docs/test-plans/step-04.md.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { APP, KNOWN_FAILURES, PLAN, runCheck } from './lib.mjs';

const files = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile()).map((d) => join(d.parentPath, d.name).slice(dir.length + 1));
const text = (p) => readFileSync(p, 'utf8').replaceAll('\r\n', '\n');
const REF = join(PLAN, 'reference');

function assertCopied(folder) {
  for (const f of files(join(REF, folder))) {
    assert.ok(existsSync(join(APP, folder, f)), `missing ${folder}/${f}`);
    assert.equal(text(join(APP, folder, f)), text(join(REF, folder, f)), `${folder}/${f} differs`);
  }
}

test('4.1 the source files are copied unchanged', () => assertCopied('src'));
test('4.2 the tests are copied unchanged', () => assertCopied('tests'));

test('4.3 and 4.4 the types are right and the 56 tests pass, except the known one', () => {
  const r = runCheck();
  assert.ok(r.typesOk, r.typesOutput);
  assert.equal(r.total, 56, r.output);
  assert.deepEqual(r.failed, KNOWN_FAILURES, r.output);
});

test('4.5 no cloud code or package', () => {
  assert.equal(existsSync(join(APP, 'src', 'sync')), false);
  assert.doesNotMatch(readFileSync(join(APP, 'package.json'), 'utf8'), /supabase/i);
});

test('4.6 the logic imports no React or Expo', () => {
  const bad = files(join(REF, 'src')).filter((f) => !f.endsWith('expoDb.ts'))
    .filter((f) => /from '(react|react-native|expo)[-'/]/.test(text(join(APP, 'src', f))));
  assert.deepEqual(bad, []);
});
