/** All log dates are user-local calendar days stored as YYYY-MM-DD strings. */
export const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateStr(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayStr(): string {
  return toDateStr(new Date());
}

export function addDays(s: string, days: number): string {
  const d = parseDateStr(s);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseDateStr(a).getTime() - parseDateStr(b).getTime()) / 86_400_000);
}

/** ISO weekday 1 (Mon) .. 7 (Sun). */
export function isoWeekday(s: string): number {
  const wd = parseDateStr(s).getDay();
  return wd === 0 ? 7 : wd;
}

/** Monday of the week that contains `s`. */
export function weekStart(s: string): string {
  return addDays(s, 1 - isoWeekday(s));
}

export function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
