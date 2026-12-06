import type { PlanAi, PlanWorkoutDay } from '../ai/schemas';
import { addDays, diffDays, isoWeekday } from '../common/utils/date';

/** Pure helpers to expand a plan's week template + phases into concrete weeks/days. */

export function weekNumberFor(startDate: string, date: string): number {
  return Math.floor(diffDays(date, startDate) / 7) + 1;
}

export function phaseForWeek(plan: PlanAi, week: number): PlanAi['phases'][number] | null {
  return (
    plan.phases.find((p) => week >= p.fromWeek && week <= p.toWeek) ?? plan.phases.at(-1) ?? null
  );
}

/** Applies the phase volume multiplier to sets (1..8). */
export function scaleDay(day: PlanWorkoutDay, multiplier: number): PlanWorkoutDay {
  return {
    ...day,
    exercises: day.exercises.map((e) => ({
      ...e,
      sets: Math.min(8, Math.max(1, Math.round(e.sets * multiplier))),
    })),
  };
}

export interface PlanDayView {
  date: string;
  week: number;
  dayOfWeek: number;
  isRestDay: boolean;
  phase: string | null;
  workout: PlanWorkoutDay | null;
}

export function dayView(plan: PlanAi, startDate: string, date: string): PlanDayView {
  const week = weekNumberFor(startDate, date);
  const dow = isoWeekday(date);
  const phase = phaseForWeek(plan, week);
  const tmpl = plan.weekTemplate.find((d) => d.dayOfWeek === dow) ?? null;
  return {
    date,
    week,
    dayOfWeek: dow,
    isRestDay: !tmpl,
    phase: phase?.name ?? null,
    workout: tmpl ? scaleDay(tmpl, phase?.volumeMultiplier ?? 1) : null,
  };
}

/** The 7 calendar days of plan week `week` (week 1 starts on startDate). */
export function weekView(plan: PlanAi, startDate: string, week: number): PlanDayView[] {
  const first = addDays(startDate, (week - 1) * 7);
  return Array.from({ length: 7 }, (_, i) => dayView(plan, startDate, addDays(first, i)));
}

/** Number of planned workout days between two dates (inclusive). */
export function plannedWorkoutsBetween(plan: PlanAi, from: string, to: string): number {
  const days = new Set(plan.weekTemplate.map((d) => d.dayOfWeek));
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) if (days.has(isoWeekday(d))) n++;
  return n;
}
