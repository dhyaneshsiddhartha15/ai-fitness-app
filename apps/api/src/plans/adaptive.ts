import type { PlanAi } from '../ai/schemas';
import { addDays, diffDays } from '../common/utils/date';
import type { Goal } from '../users/schemas/profile.schema';
import type { PlanReason } from './schemas/plan.schema';

/**
 * Adaptive plan rules (pure, unit-tested). Runs daily from a cron.
 *  - Missed >= 3 planned workouts in the last 7 days -> fewer days + 1 set less per exercise.
 *  - Weight has not moved toward the goal over ~2 weeks -> calories -150 (fat loss) or +150 (muscle).
 *  - Cooldown: no new version within 7 days of the previous one.
 */

export const MISSED_WORKOUTS_THRESHOLD = 3;
export const COOLDOWN_DAYS = 7;
export const CALORIE_STEP = 150;
const MIN_DAYS = 2;
const MIN_SETS = 2;
/** Fat-loss plateau: lost less than this over 2 weeks. */
const LOSS_PLATEAU_KG = 0.3;
/** Muscle-gain plateau: gained less than this over 2 weeks. */
const GAIN_PLATEAU_KG = 0.2;

export interface WeightPoint {
  date: string;
  weightKg: number;
}

export interface AdaptInput {
  today: string;
  goal: Goal;
  workoutDaysPerWeek: number;
  plannedLast7: number;
  completedLast7: number;
  /** Weigh-ins from at least the last 21 days. */
  weights: WeightPoint[];
  lastVersionCreatedOn: string;
}

export interface AdaptChanges {
  newWorkoutDays?: number;
  reduceSetsBy?: number;
  calorieDelta?: number;
}

export type AdaptDecision =
  | { action: 'none'; why: 'cooldown' | 'on_track' }
  | { action: 'adapt'; codes: string[]; changes: AdaptChanges; reason: PlanReason };

function avg(points: WeightPoint[]): number | null {
  if (points.length === 0) return null;
  return points.reduce((s, p) => s + p.weightKg, 0) / points.length;
}

/** Weight change across ~2 weeks: avg(days 14..20 ago) -> avg(last 7 days). null if not enough data. */
export function twoWeekWeightChange(today: string, weights: WeightPoint[]): number | null {
  const oldFrom = addDays(today, -20);
  const oldTo = addDays(today, -14);
  const newFrom = addDays(today, -6);
  const before = avg(weights.filter((w) => w.date >= oldFrom && w.date <= oldTo));
  const after = avg(weights.filter((w) => w.date >= newFrom && w.date <= today));
  if (before === null || after === null) return null;
  return Math.round((after - before) * 100) / 100;
}

export function evaluateAdaptation(input: AdaptInput): AdaptDecision {
  if (diffDays(input.today, input.lastVersionCreatedOn) < COOLDOWN_DAYS)
    return { action: 'none', why: 'cooldown' };

  const codes: string[] = [];
  const changes: AdaptChanges = {};
  const en: string[] = [];
  const hi: string[] = [];

  const missed = input.plannedLast7 - input.completedLast7;
  if (input.plannedLast7 > 0 && missed >= MISSED_WORKOUTS_THRESHOLD) {
    const newDays = Math.max(
      MIN_DAYS,
      Math.min(input.workoutDaysPerWeek - 1, input.completedLast7 + 1),
    );
    codes.push('missed_workouts');
    changes.reduceSetsBy = 1;
    if (newDays < input.workoutDaysPerWeek) changes.newWorkoutDays = newDays;
    const daysTxtEn = changes.newWorkoutDays ? `${newDays} days a week` : 'the same days';
    const daysTxtHi = changes.newWorkoutDays ? `हफ्ते में ${newDays} दिन` : 'उतने ही दिन';
    en.push(
      `You missed ${missed} of ${input.plannedLast7} workouts last week, so we made the plan easier to fit your life: ${daysTxtEn} with one set less per exercise.`,
    );
    hi.push(
      `पिछले हफ्ते ${input.plannedLast7} में से ${missed} वर्कआउट छूट गए, इसलिए प्लान आसान किया गया है: ${daysTxtHi} और हर एक्सरसाइज़ में एक सेट कम।`,
    );
  }

  const change = twoWeekWeightChange(input.today, input.weights);
  if (change !== null) {
    if (input.goal === 'lose_fat' && change > -LOSS_PLATEAU_KG) {
      codes.push('weight_plateau_loss');
      changes.calorieDelta = -CALORIE_STEP;
      en.push(
        `Your weight changed by ${change >= 0 ? '+' : ''}${change} kg over two weeks, so daily calories are lowered by ${CALORIE_STEP} kcal (still within safe limits).`,
      );
      hi.push(
        `दो हफ्तों में आपका वज़न ${change >= 0 ? '+' : ''}${change} किलो बदला, इसलिए रोज़ की कैलोरी ${CALORIE_STEP} कम की गई है (सुरक्षित सीमा में)।`,
      );
    } else if (input.goal === 'build_muscle' && change < GAIN_PLATEAU_KG) {
      codes.push('weight_plateau_gain');
      changes.calorieDelta = CALORIE_STEP;
      en.push(
        `Your weight changed by ${change >= 0 ? '+' : ''}${change} kg over two weeks, so daily calories are raised by ${CALORIE_STEP} kcal to support muscle growth.`,
      );
      hi.push(
        `दो हफ्तों में आपका वज़न ${change >= 0 ? '+' : ''}${change} किलो बदला, इसलिए मांसपेशियां बढ़ाने के लिए रोज़ की कैलोरी ${CALORIE_STEP} बढ़ाई गई है।`,
      );
    }
  }

  if (codes.length === 0) return { action: 'none', why: 'on_track' };
  return { action: 'adapt', codes, changes, reason: { en: en.join(' '), hi: hi.join(' ') } };
}

/** Applies the changes to a copy of the plan. Safety clamps are applied afterwards by the caller. */
export function adaptPlan(plan: PlanAi, changes: AdaptChanges): PlanAi {
  const next: PlanAi = structuredClone(plan);
  if (changes.newWorkoutDays && changes.newWorkoutDays < next.weekTemplate.length) {
    next.weekTemplate = next.weekTemplate.slice(0, changes.newWorkoutDays);
  }
  if (changes.reduceSetsBy) {
    for (const day of next.weekTemplate)
      for (const ex of day.exercises) ex.sets = Math.max(MIN_SETS, ex.sets - changes.reduceSetsBy);
  }
  next.workoutDaysPerWeek = next.weekTemplate.length;
  next.restDaysPerWeek = 7 - next.workoutDaysPerWeek;
  if (changes.calorieDelta) {
    next.diet.calories = Math.round(next.diet.calories + changes.calorieDelta);
    next.diet.carbsG = Math.max(0, Math.round(next.diet.carbsG + changes.calorieDelta / 4));
  }
  return next;
}
