/** Local-calendar date helpers. The API stores days as YYYY-MM-DD in the user's local time. */

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today(): string {
  return toDateStr(new Date());
}

export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

/** 1 = Monday ... 7 = Sunday */
export function isoWeekday(s: string): number {
  const w = parseDate(s).getDay();
  return w === 0 ? 7 : w;
}

export function formatDay(s: string, lang: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string {
  try {
    return parseDate(s).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', opts);
  } catch {
    return s;
  }
}

export function weekdayShort(s: string, lang: string): string {
  return formatDay(s, lang, { weekday: 'short' });
}

export function monthGrid(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7; // Monday-first
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(toDateStr(new Date(year, month, d)));
  while (cells.length % 7) cells.push(null);
  return cells;
}

export function greetingKey(): 'morning' | 'afternoon' | 'evening' {
  const h = new Date().getHours();
  return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening';
}
