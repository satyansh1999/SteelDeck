import type { Tracking } from '../data/muscles.ts';
import { formatDuration, fromKg, type Unit } from '../format/format.ts';
import { setText, type SetValues } from './bestSet.ts';
import type { RecordEvent } from './records.ts';

/** The sentence about new records, or null without one. It counts exercises, not sets; `list` is in the order of the workout. */
export function recordText(list: { name: string; tracking: Tracking; events: RecordEvent[] }[], unit: Unit): string | null {
  const withRecord = list.filter((e) => e.events.length > 0);
  // An exercise can stand twice in one workout. Names are unique.
  const names = [...new Set(withRecord.map((e) => e.name))];
  if (names.length === 0) return null;
  if (names.length === 1) {
    const top = withRecord.flatMap((e) => e.events)
      .reduce((a, b) => (b.weightKg > a.weightKg || (b.weightKg === a.weightKg && b.reps > a.reps) ? b : a));
    return `New record: ${names[0]} ${setText({ ...top, durationS: null }, withRecord[0].tracking, unit)}`;
  }
  const start = names.length > 3 ? names.slice(0, 2) : names.slice(0, -1);
  const end = names.length > 3 ? `${names.length - 2} more` : names.at(-1);
  return `${names.length} new records: ${start.join(', ')} and ${end}`;
}

/**
 * The best set against the best set of the workout before, in words. `now` is null when there were
 * only warm-ups. `old` is for a workout from the history, where "last time" would be wrong.
 */
export function changeText(now: SetValues | null, before: SetValues | null, tracking: Tracking, unit: Unit, old = false): { text: string; better: boolean } {
  if (!now) return { text: 'Only warm-up sets', better: false };
  if (!before) return { text: 'First time', better: false };
  const time = old ? 'the time before' : 'last time';
  const same = { text: `Same as ${time}`, better: false };

  if (tracking === 'duration') {
    const diff = (now.durationS ?? 0) - (before.durationS ?? 0);
    if (diff === 0) return same;
    const size = Math.abs(diff);
    return { text: `${size < 60 ? `${size} s` : formatDuration(size)} ${diff > 0 ? 'longer' : 'shorter'} than ${time}`, better: diff > 0 };
  }

  // From the numbers as shown, so that they add up on screen, also in lb.
  const [weight, weightBefore] = [fromKg(now.weightKg ?? 0, unit), fromKg(before.weightKg ?? 0, unit)];
  const kilos = Math.round((weight - weightBefore) * 100) / 100;
  const reps = (now.reps ?? 0) - (before.reps ?? 0);
  const parts: string[] = [];
  if (kilos !== 0) {
    const help = weight <= 0 && weightBefore <= 0;
    const word = help ? (kilos > 0 ? 'less help' : 'more help') : (kilos > 0 ? 'more' : 'less');
    parts.push(`${Math.abs(kilos)} ${unit} ${word}`);
  }
  if (reps !== 0) {
    const size = Math.abs(reps);
    const count = size > 1 ? `${size} reps` : parts.length ? 'one rep' : 'One rep';
    parts.push(`${count} ${reps > 0 ? 'more' : 'fewer'}`);
  }
  if (parts.length === 0) return same;
  return { text: `${parts.join(', ')} than ${time}`, better: kilos > 0 || (kilos === 0 && reps > 0) };
}
