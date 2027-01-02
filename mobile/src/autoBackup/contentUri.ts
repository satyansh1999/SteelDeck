// Names in the addresses of Android's file system. Nobody but the app of the folder knows what its ids
// mean; only those of the phone's own storage are paths, "primary:Backups/file.json".

/** The name of a file or folder on the phone, or null if the address does not tell it. */
export function nameInUri(uri: string): string | null {
  const [, authority, path] = /^content:\/\/([^/]+)\/(.+?)\/?$/.exec(uri) ?? [];
  if (!path) return null;
  let id: string;
  try { id = decodeURIComponent(path.slice(path.lastIndexOf('/') + 1)); } catch { return null; }
  if (authority !== 'com.android.externalstorage.documents' && !id.startsWith('raw:/')) return null;
  return id.slice(Math.max(id.lastIndexOf('/'), id.indexOf(':')) + 1) || null;
}
