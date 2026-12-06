/**
 * Progressive overload, computed by RULES (never AI):
 *  If the user hit all target reps in the last 2 sessions in a row (at the same working
 *  weight), increase the weight by 2.5%, rounded to the nearest plate step:
 *    - 1 kg steps below 20 kg (dumbbells / light loads)
 *    - 2.5 kg steps from 20 kg up (barbells / machines)
 *  If rounding would leave the weight unchanged, add one step so progress actually happens.
 *  Bodyweight exercises (0 kg) progress by +1 target rep instead.
 */

export const OVERLOAD_PCT = 0.025;
export const SESSIONS_REQUIRED = 2;
export const SMALL_STEP_KG = 1;
export const LARGE_STEP_KG = 2.5;
export const SMALL_STEP_LIMIT_KG = 20;

export interface SessionResult {
  workingWeightKg: number;
  hitAllTargets: boolean;
}

export interface SetEntry {
  reps: number;
  weightKg: number;
}

export interface OverloadSuggestion {
  weightKg: number;
  increased: boolean;
  /** Extra target reps (bodyweight progression). */
  addReps: number;
  reason: 'not_enough_history' | 'targets_missed' | 'progress';
}

export function stepFor(weightKg: number): number {
  return weightKg < SMALL_STEP_LIMIT_KG ? SMALL_STEP_KG : LARGE_STEP_KG;
}

export function roundToStep(value: number, step: number): number {
  return Math.round(Math.round(value / step) * step * 100) / 100;
}

/** true when at least `targetSets` sets reached `targetReps`. */
export function hitAllTargets(sets: SetEntry[], targetSets: number, targetReps: number): boolean {
  return sets.filter((s) => s.reps >= targetReps).length >= targetSets;
}

/** Working weight = heaviest weight used for a set that reached the target reps (or heaviest overall). */
export function workingWeight(sets: SetEntry[], targetReps: number): number {
  const qualifying = sets.filter((s) => s.reps >= targetReps);
  const pool = qualifying.length ? qualifying : sets;
  return pool.reduce((m, s) => Math.max(m, s.weightKg), 0);
}

/** @param history most recent session first */
export function suggestNext(history: SessionResult[]): OverloadSuggestion {
  if (history.length === 0)
    return { weightKg: 0, increased: false, addReps: 0, reason: 'not_enough_history' };
  const current = history[0].workingWeightKg;
  if (history.length < SESSIONS_REQUIRED)
    return { weightKg: current, increased: false, addReps: 0, reason: 'not_enough_history' };
  const recent = history.slice(0, SESSIONS_REQUIRED);
  const qualifies = recent.every((s) => s.hitAllTargets && s.workingWeightKg === current);
  if (!qualifies)
    return { weightKg: current, increased: false, addReps: 0, reason: 'targets_missed' };
  if (current <= 0) return { weightKg: 0, increased: true, addReps: 1, reason: 'progress' };
  const step = stepFor(current);
  let next = roundToStep(current * (1 + OVERLOAD_PCT), step);
  if (next <= current) next = roundToStep(current + step, step);
  return { weightKg: next, increased: true, addReps: 0, reason: 'progress' };
}
