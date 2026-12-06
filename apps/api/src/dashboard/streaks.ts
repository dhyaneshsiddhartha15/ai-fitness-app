import { addDays, diffDays } from '../common/utils/date';

/**
 * Current streak counts consecutive active days ending today, or ending yesterday if today
 * has no activity yet (so the streak isn't "lost" in the morning).
 * @param activeDates distinct YYYY-MM-DD dates, any order
 */
export function computeStreaks(
  activeDates: string[],
  today: string,
): { current: number; longest: number } {
  const days = Array.from(new Set(activeDates))
    .filter((d) => d <= today)
    .sort();
  if (days.length === 0) return { current: 0, longest: 0 };
  let longest = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    run = diffDays(days[i], days[i - 1]) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  const set = new Set(days);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, longest };
}

/** Days whose protein is below `threshold` (default 80%) of target. */
export function lowProteinDays(
  days: { date: string; proteinG: number }[],
  target: number,
  threshold = 0.8,
): string[] {
  return days.filter((d) => d.proteinG < target * threshold).map((d) => d.date);
}
