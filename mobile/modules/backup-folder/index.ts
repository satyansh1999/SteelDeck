// Only on the iPhone, see ios/BackupFolderModule.swift. Android keeps the access to a folder by itself.
import { requireOptionalNativeModule } from 'expo';

interface BackupFolderModule {
  /** null if the picker was closed without a choice. same: it is the folder of the bookmark `previous`. */
  pick(previous: string): Promise<{ bookmark: string; name: string; same: boolean } | null>;
  /** Rejects with the code ERR_FOLDER_LOST. A bookmark in the answer takes the place of the old one. */
  check(bookmark: string): Promise<{ name: string; bookmark?: string | null }>;
  /** Makes an empty file. Returns its name, which has a number if the wanted one was taken. */
  create(bookmark: string, name: string): Promise<string>;
  /** In bytes, -1 if unknown, null if there is no such file. */
  size(bookmark: string, name: string): Promise<number | null>;
  /** Rejects with the code ERR_STORAGE_FULL if the phone or iCloud Drive is full. */
  write(bookmark: string, name: string, text: string): Promise<void>;
  read(bookmark: string, name: string): Promise<string>;
  remove(bookmark: string, name: string): Promise<void>;
}

export const backupFolderModule = requireOptionalNativeModule<BackupFolderModule>('BackupFolder');
