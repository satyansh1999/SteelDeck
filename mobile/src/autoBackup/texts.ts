// What the automatic backup says. No React in here, so that Node can test it.
import { formatDay } from '../format/date.ts';
import { localDateOf } from '../format/format.ts';
import type { AutoBackupState, Frequency, Problem } from './settings.ts';

export const FREQUENCY_NAMES: Record<Frequency, string> = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };
/** What the page offers. Any other number from 1 to 100 that is stored is shown and counts as well. */
export const KEEP_CHOICES = [1, 2, 3, 5, 10, 20, 50, 100];

export const MAKING = 'Making a backup...';
export const MADE = 'Backup made and checked';
export const TURNED_ON = 'Automatic backup is on';
export const TURNED_OFF = 'Automatic backup is off. The files stay in the folder.';

/** What happened, what to do about it, and the short form for the row in the settings. */
export const PROBLEM_TEXTS: Record<Problem, { text: string; action: string; row: string }> = {
  folder: { text: "The backup folder is gone or can't be used any more.", action: 'Choose folder', row: 'Choose the folder again' },
  storage: { text: 'The storage is full. Free some space, then try again.', action: 'Try again', row: 'Storage full' },
  check: { text: 'The last file could not be checked.', action: 'Try again', row: 'Last backup failed' },
  failed: { text: 'The last backup failed.', action: 'Try again', row: 'Last backup failed' },
};

/** Whole days of the phone's calendar between the two. UTC only so that every day has 24 hours. */
function daysBetween(from: number, to: number): number {
  const day = (ms: number) => {
    const d = new Date(ms);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
  };
  return day(to) - day(from);
}

/** For the row in the settings: "Weekly, last one today" */
export function rowText({ on, frequency, lastAt, problem }: AutoBackupState, now: number): string {
  if (!on) return 'Off';
  if (problem) return PROBLEM_TEXTS[problem].row;
  const name = FREQUENCY_NAMES[frequency];
  if (lastAt === null) return `${name}, none yet`;
  const days = daysBetween(lastAt, now);
  return `${name}, last one ${days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}`;
}

/** "2 Jan 2027, 18:30" */
export function dateTimeText(at: number): string {
  const d = new Date(at);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${formatDay(localDateOf(at)).replace(/^\w+, /, '')}, ${time}`;
}

/** "Today, 18:30" */
export function lastText(lastAt: number | null, now: number): string {
  if (lastAt === null) return 'None yet';
  const text = dateTimeText(lastAt);
  const day = ['Today', 'Yesterday'][daysBetween(lastAt, now)];
  return day ? text.replace(/^.*,/, `${day},`) : text;
}
