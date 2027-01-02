// English names as lists: Intl can differ between phones and Node.
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2027-01-31" -> that day at 00:00 on the phone's clock. Not written like this or no real day: null. */
export function parseDay(text: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  // new Date turns 30 February into 2 March, and the years 0 to 99 into 1900 to 1999.
  const same = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return same ? date : null;
}

/** "2027-01-01" -> "Fri, 1 Jan 2027". A text that is no day comes back as it is. */
export function formatDay(localDate: string): string {
  const date = parseDay(localDate);
  if (!date) return localDate;
  return `${DAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()].slice(0, 3)} ${date.getFullYear()}`;
}

/** (2027, 1) -> "January 2027". The month is 1 to 12. */
export function formatMonth(year: number, month: number): string {
  return `${MONTHS[month - 1]} ${year}`;
}

/** "2026-12-31" -> "31 Dec". A text that is no day comes back as it is. */
export function shortDay(localDate: string): string {
  const date = parseDay(localDate);
  return date ? `${date.getDate()} ${MONTHS[date.getMonth()].slice(0, 3)}` : localDate;
}
