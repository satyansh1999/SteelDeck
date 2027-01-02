// The backup as a file: out through the share sheet, in through the file picker.
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { dataChanged, env } from '../appDb.ts';
import { localDateOf } from '../format/format.ts';
import { loadTheme } from '../theme.ts';
import { exportBackup, importWithReport, type ImportReport } from './backup.ts';

const PREFIX = 'steeldeck-backup-';
// More than 30 years with 5 workouts a week (500 workouts are about 5.6 MB). Much larger files could use up
// the memory of the phone.
const MAX_BYTES = 100 * 1024 * 1024;

/** Each file holds all workouts, so only the newest one may stay in the cache. */
function removeOldFiles(): void {
  for (const entry of Paths.cache.list()) {
    if (entry instanceof File && entry.name.startsWith(PREFIX)) entry.delete();
  }
}

/**
 * Opens the share sheet and waits until it is closed. Returns the time of the file. Nobody can tell
 * whether it was really saved, so this does not count as a backup: ask the user.
 */
export async function shareBackup(): Promise<number> {
  const at = env.now();
  const text = exportBackup(env);
  removeOldFiles();
  const file = new File(Paths.cache, `${PREFIX}${localDateOf(at)}.json`);
  file.create();
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json' });
  // The file stays until the next backup: the other app may still be reading it.
  return at;
}

/** Looks at the first character, so that a photo or a video is never read as text. */
async function startsLikeBackup(file: File): Promise<boolean> {
  if (file.size === 0) return false;
  const handle = file.open();
  try {
    return (await handle.readBytes(1))[0] === '{'.charCodeAt(0);
  } finally {
    handle.close();
  }
}

/**
 * Returns what came in, null if no file was chosen. Throws NOT_A_BACKUP, BACKUP_TOO_NEW,
 * FILE_TOO_LARGE or the error of the system. After an error nothing has changed.
 */
export async function pickBackup(): Promise<ImportReport | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const copy = new File(picked.assets[0].uri);
  try {
    if (!(await startsLikeBackup(copy))) throw new Error('NOT_A_BACKUP');
    if (copy.size > MAX_BYTES) throw new Error('FILE_TOO_LARGE');
    const report = importWithReport(env, await copy.text());
    dataChanged();
    // The colors are kept outside the database, so they do not notice by themselves.
    if (report.settings > 0) loadTheme();
    return report;
  } finally {
    // The picker made this copy only for us.
    try { copy.delete(); } catch { /* The system empties the cache itself. */ }
  }
}
