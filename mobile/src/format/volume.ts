import { fromKg, type Unit } from '@/format/format';

/** The volume of a workout as a whole number, the same on every screen: "1,235 kg". */
export function formatVolume(kg: number, unit: Unit): string {
  return `${Math.round(fromKg(kg, unit)).toLocaleString('en')} ${unit}`;
}
