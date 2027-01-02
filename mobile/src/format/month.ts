/** Weeks from Monday to Sunday with YYYY-MM-DD, null outside the month. The month is 1 to 12. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const cells: (string | null)[] = [];
  const before = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  for (let i = 0; i < before; i++) cells.push(null);
  const days = new Date(year, month, 0).getDate();
  const two = (n: number) => String(n).padStart(2, '0');
  for (let day = 1; day <= days; day++) cells.push(`${year}-${two(month)}-${two(day)}`);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}
