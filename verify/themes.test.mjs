// Static checks for the color themes. See docs/test-plans/color-themes.md.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { APP, KNOWN_FAILURES, runCheck } from './lib.mjs';

const SRC = join(APP, 'src');

test('T.6 only themes.ts and themes/ have fixed colors, and only theme.ts chooses between them', () => {
  const files = readdirSync(SRC, { recursive: true, withFileTypes: true }).filter((d) => d.isFile() && /\.tsx?$/.test(d.name))
    .map((d) => ({ name: join(d.parentPath, d.name).slice(SRC.length + 1).replaceAll('\\', '/'), text: readFileSync(join(d.parentPath, d.name), 'utf8') }));
  const using = (pattern) => files.filter((f) => pattern.test(f.text)).map((f) => f.name).sort();
  assert.deepEqual(using(/['"`]#[0-9a-f]{3,8}['"`]|\b(rgba?|hsla?)\(/i), ['themes/classic.ts', 'themes/kakei.ts', 'themes/types.ts']);
  // The list to choose from may read them too.
  const list = ['components/settings/ThemeSheet.tsx'];
  // Since 2.2 the settings are in a backup, which checks what it restores.
  const backup = 'backup/settingsBackup.ts';
  assert.deepEqual(using(/from ['"][^'"]*\/themes(\.ts)?['"]/).filter((name) => !list.includes(name)), [backup, 'theme.ts']);
  assert.deepEqual(using(/from ['"][^'"]*\/themes\/\w+(\.ts)?['"]/), ['themes.ts']);
  for (const key of [/['"]color_theme['"]/, /['"]theme_mode['"]/]) assert.deepEqual(using(key), ['theme.ts']);
});

test('T.7 no type error, and only the known failure', () => {
  const r = runCheck();
  assert.ok(r.typesOk, r.typesOutput);
  assert.deepEqual(r.failed, KNOWN_FAILURES, r.output);
});
