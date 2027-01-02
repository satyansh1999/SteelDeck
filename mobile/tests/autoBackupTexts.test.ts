import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nameInUri } from '../src/autoBackup/contentUri.ts';
import { isDue } from '../src/autoBackup/due.ts';
import { fileName } from '../src/autoBackup/engine.ts';
import type { AutoBackupState } from '../src/autoBackup/settings.ts';
import { dateTimeText, lastText, rowText } from '../src/autoBackup/texts.ts';

const at = (year: number, month: number, day: number, hour = 12, minute = 0) => new Date(year, month - 1, day, hour, minute).getTime();

test('due counts in days, not hours', () => {
  const last = at(2027, 1, 2, 23, 59);
  assert.equal(isDue('daily', last, at(2027, 1, 2, 23, 59)), false);
  assert.equal(isDue('daily', last, at(2027, 1, 3, 0, 0)), true);
  assert.equal(isDue('weekly', last, at(2027, 1, 8, 23, 59)), false);
  assert.equal(isDue('weekly', last, at(2027, 1, 9, 0, 0)), true);
  assert.equal(isDue('monthly', last, at(2027, 2, 1, 23)), false);
  assert.equal(isDue('monthly', last, at(2027, 2, 2, 0)), true);
});

test('the end of a month', () => {
  assert.equal(isDue('monthly', at(2027, 1, 31), at(2027, 2, 27)), false);
  assert.equal(isDue('monthly', at(2027, 1, 31), at(2027, 2, 28)), true);
  assert.equal(isDue('monthly', at(2028, 1, 31), at(2028, 2, 28)), false);
  assert.equal(isDue('monthly', at(2028, 1, 31), at(2028, 2, 29)), true);
  assert.equal(isDue('monthly', at(2027, 3, 31), at(2027, 4, 29)), false);
  assert.equal(isDue('monthly', at(2027, 3, 31), at(2027, 4, 30)), true);
  assert.equal(isDue('monthly', at(2026, 12, 31), at(2027, 1, 30)), false);
  assert.equal(isDue('monthly', at(2026, 12, 31), at(2027, 1, 31)), true);
});

test('never made, or made in the future because the clock was changed', () => {
  assert.equal(isDue('monthly', null, at(2027, 1, 2)), true);
  assert.equal(isDue('monthly', at(2030, 1, 1), at(2027, 1, 2)), true);
  // Later on the same day is no reason.
  assert.equal(isDue('daily', at(2027, 1, 2, 20), at(2027, 1, 2, 8)), false);
});

test('the name of a file sorts by time', () => {
  assert.equal(fileName(at(2027, 1, 2, 18, 30)), 'SteelDeck 2027-01-02 183000.json');
  assert.equal(fileName(at(2027, 11, 12, 1, 5)), 'SteelDeck 2027-11-12 010500.json');
});

test('the row in the settings', () => {
  const now = at(2027, 1, 10);
  const state: AutoBackupState = {
    on: true, folder: 'x', folderName: '', frequency: 'weekly', keep: 5, lastAt: now, problem: null, problemAt: null,
  };
  assert.equal(rowText({ ...state, on: false, problem: 'folder' }, now), 'Off');
  assert.equal(rowText(state, now), 'Weekly, last one today');
  assert.equal(rowText({ ...state, frequency: 'daily', lastAt: at(2027, 1, 9, 23) }, now), 'Daily, last one yesterday');
  assert.equal(rowText({ ...state, lastAt: at(2027, 1, 7) }, now), 'Weekly, last one 3 days ago');
  assert.equal(rowText({ ...state, lastAt: null }, now), 'Weekly, none yet');
  assert.equal(rowText({ ...state, problem: 'storage' }, now), 'Storage full');
});

test('when the last one was made', () => {
  const now = at(2027, 1, 2, 20);
  assert.equal(dateTimeText(at(2027, 1, 2, 18, 30)), '2 Jan 2027, 18:30');
  assert.equal(lastText(at(2027, 1, 2, 18, 30), now), 'Today, 18:30');
  assert.equal(lastText(at(2027, 1, 1, 9, 5), now), 'Yesterday, 09:05');
  assert.equal(lastText(at(2026, 12, 31, 9, 5), now), '31 Dec 2026, 09:05');
  assert.equal(lastText(at(2027, 3, 1), now), '1 Mar 2027, 12:00');
  assert.equal(lastText(null, now), 'None yet');
});

test('names in the addresses of Android', () => {
  const storage = 'content://com.android.externalstorage.documents/tree/primary%3ADocuments%2FBackups';
  assert.equal(nameInUri(storage), 'Backups');
  assert.equal(nameInUri(`${storage}/`), 'Backups');
  assert.equal(nameInUri(`${storage}/document/primary%3ADocuments%2FBackups%2FSteelDeck%202027-01-02%20183000%20(1).json`), 'SteelDeck 2027-01-02 183000 (1).json');
  assert.equal(nameInUri('content://com.android.externalstorage.documents/tree/1AFC-3E0D%3ABackups'), 'Backups');
  assert.equal(nameInUri('content://com.android.externalstorage.documents/tree/1AFC-3E0D%3A'), null);
  assert.equal(nameInUri('content://com.android.providers.downloads.documents/tree/raw%3A%2Fstorage%2Femulated%2F0%2FDownload%2FGym'), 'Gym');
  assert.equal(nameInUri('content://com.android.providers.downloads.documents/tree/msd%3A35'), null);
  assert.equal(nameInUri('content://org.nextcloud.documents/tree/abc%2F12'), null);
  assert.equal(nameInUri('file:///data/x.json'), null);
  assert.equal(nameInUri('content://com.android.externalstorage.documents/tree/%E0%A4%A'), null);
});
