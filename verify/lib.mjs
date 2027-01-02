// Shared by the step checks.
import { execFileSync, spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const APP = join(ROOT, 'mobile');
/** The plan repository with the step files and the reference code. */
export const PLAN = resolve(ROOT, '..', 'Ironbook-plan');

const WINDOWS = process.platform === 'win32';
/** The file name of a program or a script on this computer: adb.exe on Windows, adb on a Mac. */
export const exe = (name) => (WINDOWS ? `${name}.exe` : name);
export const bat = (name) => (WINDOWS ? `${name}.bat` : name);
export const bash = WINDOWS ? join(process.env.ProgramFiles ?? '', 'Git', 'bin', 'bash.exe') : '/bin/bash';

export function sdk() {
  if (!process.env.ANDROID_HOME) throw new Error('ANDROID_HOME is not set: run . .\\tools\\env.ps1');
  return process.env.ANDROID_HOME;
}

export function adb(...args) {
  return execFileSync(join(sdk(), 'platform-tools', exe('adb')), args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

/**
 * The copied test compares with 'db/' and Windows lists 'db\\'. Decided on 2027-01-01: the test
 * stays as the plan has it, so this one failure is expected on Windows, and only there.
 */
export const KNOWN_FAILURES = WINDOWS ? ['only src/db and the starter exercises write SQL'] : [];

/** The type check and the unit tests of the app. Returns what passed and failed. */
export function runCheck() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT; // otherwise the inner test run reports nothing
  const run = (script) => spawnSync(`npm run ${script}`, { cwd: APP, shell: true, encoding: 'utf8', env });
  const types = run('typecheck');
  const tests = run('test');
  const all = [...tests.stdout.matchAll(/^(not ok|ok) \d+ - (.*?)\r?$/gm)];
  return {
    typesOk: types.status === 0, typesOutput: types.stdout + types.stderr,
    total: all.length, failed: all.filter((m) => m[1] === 'not ok').map((m) => m[2]), output: tests.stdout + tests.stderr,
  };
}
