// Static checks for work package W1. See docs/test-plans/ux-w1.md.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { APP, PLAN } from './lib.mjs';

const SRC = join(APP, 'src');
const read = (...path) => readFileSync(join(...path), 'utf8').replaceAll('\r\n', '\n');
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const sources = readdirSync(SRC, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile() && /\.tsx?$/.test(d.name))
  .map((d) => ({ name: join(d.parentPath, d.name).slice(SRC.length + 1).replaceAll('\\', '/'), text: code(read(d.parentPath, d.name)) }));
const using = (pattern) => sources.filter((f) => pattern.test(f.text)).map((f) => f.name).sort();

test('W.1 the rest timer is gone, and what stays is there', () => {
  assert.ok(sources.length > 50, 'the sources were read');
  for (const gone of ['src/timer', 'src/components/workout/RestBar.tsx', 'tests/restTimer.test.ts']) {
    assert.equal(existsSync(join(APP, gone)), false, `${gone} must be gone`);
  }
  assert.deepEqual(using(/restTimer|useRest|restAlarm|RestBar|restDefault|rest_default|restSecondsFor/), [], 'files that still name it');
  const shown = /(['"`])(?:(?!\1)[^\n])*\b[Rr]est\b(?:(?!\1)[^\n])*\1|>[^<>{}()=;\n]*\b[Rr]est\b[^<>{}()=;\n]*</g; // quoted, or between tags
  const words = sources.flatMap(({ name, text }) => (text.match(shown) ?? []).map((part) => `${name}: ${part}`));
  assert.deepEqual(words, [], 'texts with the word "rest"');
  assert.doesNotMatch(read(APP, 'app.json'), /EXACT_ALARM/);
  const { dependencies } = JSON.parse(read(APP, 'package.json'));
  assert.ok(dependencies['expo-keep-awake'] && dependencies['expo-notifications']);
  assert.match(read(SRC, 'components', 'workout', 'OpenWorkout.tsx'), /useKeepAwake\(/);
  assert.match(read(SRC, 'components', 'workout', 'SetRow.tsx'), /Haptics\.impactAsync\(/);
});

test('W.2 the database is as in the plan, rest_seconds included', () => {
  for (const file of readdirSync(join(PLAN, 'reference', 'src', 'db'))) {
    assert.equal(read(SRC, 'db', file), read(PLAN, 'reference', 'src', 'db', file), file);
  }
  assert.match(read(SRC, 'db', 'migrations.ts'), /rest_seconds/);
});

test('W.3 notifications are asked for only by the switch on an iPhone', () => {
  assert.deepEqual(using(/requestPermissionsAsync/), ['expiryNotice.ts']);
  assert.deepEqual(using(/from ['"]expo-notifications['"]/), ['expiryNotice.ts']);
  const text = sources.find((f) => f.name === 'expiryNotice.ts').text;
  assert.match(text, /EXPIRES = Platform\.OS === 'ios' && BUILD_TIME > 0/);
  const [start, change] = text.slice(text.indexOf('export async function scheduleExpiryNotice')).split('export async function setExpiryNotice');
  assert.doesNotMatch(start, /requestPermissionsAsync/, 'the start of the app must not ask');
  assert.match(start, /if \(!EXPIRES\) return[\s\S]*!expiryNoticeOn\(/, 'the start needs the switch');
  assert.ok(change.indexOf('if (!EXPIRES) return') >= 0 && change.indexOf('if (!EXPIRES) return') < change.indexOf('requestPermissionsAsync'));
  assert.deepEqual(using(/\bsetExpiryNotice\(/), ['components/settings/ExpiryRow.tsx', 'expiryNotice.ts']);
  assert.match(read(SRC, 'app', 'settings.tsx'), /EXPIRES \? <ExpiryRow \/> : null/);
});

test('W.4 only "Yes", a restore on an empty phone and a checked automatic backup count as a backup', () => {
  assert.deepEqual(using(/\bbackupSaved\(/), ['autoBackup/engine.ts', 'backup/backup.ts', 'backup/backupStatus.ts', 'components/settings/BackupPrompt.tsx']);
  const text = sources.find((f) => f.name === 'components/settings/BackupPrompt.tsx').text;
  assert.equal(text.match(/\bbackupSaved\(/g).length, 1);
  assert.match(text, /backupSaved\(env\.db, at\)/, 'the time of the file');
  assert.match(text, /label="Yes" onPress=\{\(\) => yes\(step\.at\)\}/);
});
