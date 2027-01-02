/** A text with sets as a screen reader should say it: "60 kg × 8" -> "60 kilograms, 8 reps". */
export function spoken(text: string): string {
  return text
    .replace(/(\d+(?:\.\d+)?) (kg|lb)\b/g, (_, n: string, unit: string) =>
      `${n} ${unit === 'kg' ? 'kilogram' : 'pound'}${n === '1' ? '' : 's'}`)
    .replace(/ × (\d+)/g, (_, n: string) => `, ${n} ${n === '1' ? 'rep' : 'reps'}`)
    .replaceAll(' · ', ', ');
}
