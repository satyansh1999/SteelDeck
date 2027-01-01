// Checks for step 03. See docs/test-plans/step-03.md.
import assert from 'node:assert/strict';
import { execSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { PLAN, ROOT, bash, bat, exe, sdk } from './lib.mjs';

const SCRIPTS = ['build-apk.sh', 'install-refresh-agent.sh', 'iphone.env.example', 'refresh-iphone.sh'];
const APK = join(ROOT, 'dist', 'steeldeck-0.1.0.apk');
const buildTools = () => join(sdk(), 'build-tools', readdirSync(join(sdk(), 'build-tools')).sort().at(-1));
const tool = (cmd) => execSync(cmd, { encoding: 'utf8' });

test('3.1 the tools are there, renamed, with LF line ends', () => {
  assert.deepEqual(readdirSync(join(PLAN, 'reference', 'tools')).sort(), SCRIPTS);
  for (const f of SCRIPTS) {
    const text = readFileSync(join(ROOT, 'tools', f), 'utf8');
    assert.doesNotMatch(text, /ironbook/i, f);
    assert.ok(!text.includes('\r'), `${f} has CRLF`);
    if (f.endsWith('.sh')) assert.equal(spawnSync(bash, ['-n', `tools/${f}`], { cwd: ROOT }).status, 0, f);
  }
});

test('3.2 without a key the build script stops at once', () => {
  const home = mkdtempSync(join(tmpdir(), 'sd-home-'));
  const run = spawnSync(bash, ['tools/build-apk.sh'], {
    cwd: ROOT, encoding: 'utf8', timeout: 20_000,
    env: { ...process.env, HOME: home, STEELDECK_KEY: '' },
  });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /No key at /);
});

test('3.4 the APK has a valid signature', () => {
  tool(`"${join(buildTools(), bat('apksigner'))}" verify "${APK}"`);
});

test('3.5 the APK is SteelDeck 0.1.0 with the alarm permissions', () => {
  const badging = tool(`"${join(buildTools(), exe('aapt2'))}" dump badging "${APK}"`);
  assert.match(badging, /package: name='dev\.satyansh\.steeldeck' versionCode='\d+' versionName='0\.1\.0'/);
  assert.match(badging, /application-label:'SteelDeck'/);
  for (const p of ['SCHEDULE_EXACT_ALARM', 'USE_EXACT_ALARM']) assert.match(badging, new RegExp(`android\\.permission\\.${p}`));
});
