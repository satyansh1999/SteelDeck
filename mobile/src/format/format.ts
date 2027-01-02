export type Unit = 'kg' | 'lb';
const LB = 0.45359237;

/** The number to show for a stored weight, with at most 2 decimals. */
export function fromKg(kg: number, unit: Unit): number {
  return Math.round((unit === 'kg' ? kg : kg / LB) * 100) / 100;
}
export function toKg(value: number, unit: Unit): number {
  return unit === 'kg' ? value : value * LB;
}
export function formatWeight(kg: number, unit: Unit): string {
  return `${fromKg(kg, unit)} ${unit}`;
}
/** Text of a number field. Accepts "62,5". Empty or not a number: null. */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(',', '.');
  return /^-?\d+(\.\d*)?$|^-?\.\d+$/.test(t) ? Number(t) : null;
}
/** 75 -> "1:15", 3675 -> "1:01:15" */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
/** The date on the phone's calendar, YYYY-MM-DD. Not UTC. */
export function localDateOf(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
