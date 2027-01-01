// Checks for step 05. See docs/test-plans/step-05.md.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { APP, KNOWN_FAILURES, runCheck } from './lib.mjs';

test('5.1 appDb.ts exports what screens use', () => {
  const code = readFileSync(join(APP, 'src', 'appDb.ts'), 'utf8');
  assert.match(code, /export let env\b/);
  for (const name of ['initDatabase', 'dataChanged', 'onWrite', 'write', 'useDbQuery']) {
    assert.match(code, new RegExp(`export function ${name}\\b`), name);
  }
});

test('5.2 the types are right and the 56 tests pass, except the known one', () => {
  const r = runCheck();
  assert.ok(r.typesOk, r.typesOutput);
  assert.equal(r.total, 56, r.output);
  assert.deepEqual(r.failed, KNOWN_FAILURES, r.output);
});
