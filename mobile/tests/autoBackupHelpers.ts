import { exportBackup } from '../src/backup/backup.ts';
import { createAutoBackup } from '../src/autoBackup/engine.ts';
import { BackupError, type BackupFolder } from '../src/autoBackup/folder.ts';
import { makePhone } from './helpers.ts';

type Step = 'check' | 'create' | 'find' | 'write' | 'read' | 'remove';

/** A folder in memory. The id of a file is its path, as on a phone: renamed, it is another one. */
export class FakeFolder implements BackupFolder {
  files = new Map<string, string>();
  gone = false;
  /** Of this many steps, in order. */
  log: Step[] = [];
  /** Throws or changes something at a step. */
  on: Partial<Record<Step, () => void>> = {};
  /** What the app of the folder makes of a wanted name. */
  rename = (name: string): string => name;
  folder = 'folder';
  sizes = true;
  full = false;
  isFull = (bytes: number): boolean => bytes > 0 && this.full;

  private async at(step: Step): Promise<void> {
    this.log.push(step);
    await new Promise((done) => { setImmediate(done); }); // others get their turn, as on a phone
    this.on[step]?.();
  }
  names(): string[] { return [...this.files.keys()]; }

  async check() {
    await this.at('check');
    if (this.gone) throw new BackupError('folder');
    return { folder: this.folder, name: 'Backups' };
  }
  async create(wanted: string) {
    await this.at('create');
    const name = this.rename(wanted);
    const free = (n: number): string => {
      const next = n === 0 ? name : name.replace(/\.json$/, ` (${n}).json`);
      return this.files.has(next) ? free(n + 1) : next;
    };
    const made = free(0);
    this.files.set(made, '');
    return { id: made, name: made, size: -1 };
  }
  async find({ id }: { id: string }) {
    await this.at('find');
    const text = this.files.get(id);
    return text === undefined ? null : { id, name: id, size: this.sizes ? Buffer.byteLength(text) : -1 };
  }
  async write({ id }: { id: string }, text: string) {
    this.files.set(id, text.slice(0, 5));
    await this.at('write');
    this.files.set(id, text);
  }
  async read({ id }: { id: string }) {
    await this.at('read');
    return this.files.get(id)!;
  }
  async remove({ id }: { id: string }) {
    await this.at('remove');
    if (!this.files.delete(id)) throw new Error('no such file');
  }
}

/** A phone with a folder. The clock starts on Sat, 2 Jan 2027, 18:30:00. */
export function makeBackupPhone() {
  const phone = makePhone('a', new Date(2027, 0, 2, 18, 30, 0).getTime());
  const folder = new FakeFolder();
  const shown: boolean[] = [];
  const told: unknown[] = [];
  const make = () => createAutoBackup({
    env: () => phone.env, openFolder: () => folder, content: exportBackup, changed: (running, unstored) => { shown.push(running); told.push(unstored); },
  });
  const day = (n: number) => { phone.clock.t += n * 86_400_000; };
  return { ...phone, folder, shown, told, backup: make(), /** The app was closed and opened again. */ restart: make, day };
}

export const picked = (same = false) => ({ folder: 'folder', name: 'Backups', same });
