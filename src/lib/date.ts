/** Local-date helpers. Day keys are 'YYYY-MM-DD' in the user's local time zone. */

const DAY = 86_400_000;

export function dateKey(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function parseKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(k: string, n: number): string {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

/** whole days from a to b (b later → positive); DST-safe */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / DAY);
}

/** key of the Monday of the week containing k (weeks start on Monday) */
export function weekKey(k: string): string {
  const d = parseKey(k);
  const dow = (d.getDay() + 6) % 7; // Mon=0 … Sun=6
  return addDays(k, -dow);
}

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export function weekdayShort(k: string): string {
  return WD[parseKey(k).getDay()];
}

/** the last n day keys, oldest first, ending with `today` */
export function lastNDays(n: number, today: string = dateKey()): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
}

export function fmtDateDe(k: string): string {
  return parseKey(k).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' });
}
