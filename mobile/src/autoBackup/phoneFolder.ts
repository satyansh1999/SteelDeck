// The folder on a real phone. Android: the system keeps the access and expo-file-system does the rest.
// iPhone: modules/backup-folder, because Expo loses the access when the app closes.
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { backupFolderModule } from '../../modules/backup-folder';
import { nameInUri } from './contentUri.ts';
import type { PickedFolder } from './engine.ts';
import { BackupError, type BackupFolder } from './folder.ts';

const JSON_TYPE = 'application/json';

function androidFolder(uri: string): BackupFolder {
  const folder = new Directory(uri);
  // Other apps, such as Nextcloud, have addresses without names. Only the list of the folder has them then.
  // It can be slow, but the phone's own storage never needs it.
  const names = (): string[] => {
    try { return folder.info().files ?? []; } catch { return []; }
  };
  return {
    check: async () => {
      // Also false if the permission was taken back.
      if (!folder.exists) throw new BackupError('folder');
      return { folder: uri, name: nameInUri(uri) ?? '' };
    },
    create: async (wanted) => {
      const { uri: id } = folder.createFile(wanted, JSON_TYPE);
      const start = wanted.replace(/\.json$/, '');
      const like = nameInUri(id) === null ? names().filter((name) => name.startsWith(start)) : [];
      return { id, name: nameInUri(id) ?? (like.length === 1 ? like[0] : ''), size: -1 };
    },
    find: async ({ id, name }) => {
      const file = new File(id);
      if (!file.exists) return null;
      const now = nameInUri(id) ?? (names().includes(name) ? name : '');
      // Android says 0 if the app of the folder does not tell the size.
      return { id, name: now, size: file.size || -1 };
    },
    write: async ({ id }, text) => { await new File(id).write(text); },
    read: ({ id }) => new File(id).text(),
    remove: async ({ id }) => { new File(id).delete(); },
    isFull: (bytes) => Paths.availableDiskSpace < bytes,
  };
}

/** The iPhone gives "On My iPhone" itself the name of a system folder that nobody knows. */
const shownName = (name: string) => (name === 'File Provider Storage' ? 'On My iPhone' : name);

function iosFolder(first: string): BackupFolder {
  const native = backupFolderModule;
  if (!native) throw new Error('The module backup-folder is missing in this build');
  let bookmark = first;
  return {
    check: async () => {
      const now = await native.check(bookmark);
      bookmark = now.bookmark ?? bookmark;
      return { folder: bookmark, name: shownName(now.name) };
    },
    create: async (wanted) => {
      const name = await native.create(bookmark, wanted);
      return { id: name, name, size: -1 };
    },
    find: async ({ name }) => {
      const size = await native.size(bookmark, name);
      return size === null ? null : { id: name, name, size };
    },
    write: ({ name }, text) => native.write(bookmark, name, text),
    read: ({ name }) => native.read(bookmark, name),
    remove: ({ name }) => native.remove(bookmark, name),
  };
}

export const openFolder = (folder: string): BackupFolder => (Platform.OS === 'ios' ? iosFolder(folder) : androidFolder(folder));

/** The folder picker of the system. null if it was closed without a choice. */
export async function pickFolder(previous: string): Promise<PickedFolder | null> {
  if (Platform.OS === 'ios') {
    const picked = await backupFolderModule?.pick(previous);
    return picked ? { folder: picked.bookmark, name: shownName(picked.name), same: picked.same } : null;
  }
  try {
    const { uri } = await Directory.pickDirectoryAsync(previous || undefined);
    return { folder: uri, name: nameInUri(uri) ?? '', same: uri === previous };
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === 'ERR_PICKER_CANCELLED') return null;
    throw error;
  }
}
