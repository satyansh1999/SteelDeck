// Check 5.10: the same flow on the release APK, without Metro.
import { join } from 'node:path';
import { after, before } from 'node:test';
import { PKG } from './device.mjs';
import { ROOT, adb } from './lib.mjs';
import { countFlow } from './step05.flow.mjs';

before(() => {
  try { adb('uninstall', PKG); } catch { /* not installed */ }
  adb('reverse', '--remove-all');
  adb('install', join(ROOT, 'dist', 'steeldeck-0.1.0.apk'));
});
after(() => adb('uninstall', PKG));

countFlow('release');
