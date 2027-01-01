// Shared by the step checks.
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const APP = join(ROOT, 'mobile');
/** The plan repository with the step files and the reference code. */
export const PLAN = resolve(ROOT, '..', 'Ironbook-plan');

export function sdk() {
  if (!process.env.ANDROID_HOME) throw new Error('ANDROID_HOME is not set: run . .\\tools\\env.ps1');
  return process.env.ANDROID_HOME;
}

export function adb(...args) {
  return execFileSync(join(sdk(), 'platform-tools', 'adb.exe'), args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}
