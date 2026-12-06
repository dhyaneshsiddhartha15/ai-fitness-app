import type { PhysiqueAi, PlanAi, PlanExercise, PlanWorkoutDay } from '../ai/schemas';
import {
  Condition,
  Equipment,
  EQUIPMENT,
  Gender,
  Goal,
  SERIOUS_CONDITIONS,
} from '../users/schemas/profile.schema';

/**
 * Safety rules enforced in code AFTER the AI responds. Pure functions so they are
 * easy to unit-test. Codes returned here are translated on the client.
 */

export const MIN_CALORIES: Record<Gender, number> = { male: 1500, female: 1200, other: 1500 };
export const MAX_WEEKLY_LOSS_KG = 1;
/** ~7700 kcal per kg of body fat. */
export const KCAL_PER_KG = 7700;
const MAX_DAILY_DEFICIT = Math.round((MAX_WEEKLY_LOSS_KG * KCAL_PER_KG) / 7); // 1100
const CONSERVATIVE_MAX_DEFICIT = 500;
const CONSERVATIVE_MAX_WEEKLY_LOSS = 0.5;
const CONSERVATIVE_MAX_SETS = 3;
const CONSERVATIVE_MIN_REPS = 8;
const CONSERVATIVE_MAX_DAYS = 4;
/** Conditions where no calorie deficit is allowed at all. */
const NO_DEFICIT_CONDITIONS: readonly Condition[] = ['pregnancy', 'eating_disorder'];

export interface SafetyProfile {
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  goal: Goal;
  conditions: Condition[];
  equipment: Equipment[];
  level?: string;
}

export interface HealthFlags {
  minor: boolean;
  seriousConditions: Condition[];
  /** Show "talk to / consult your doctor" UI. */
  needsDoctor: boolean;
  /** Warning codes for the client: 'minor_doctor', 'consult_doctor'. */
  warnings: string[];
}

export function healthFlags(p: Pick<SafetyProfile, 'age' | 'conditions'>): HealthFlags {
  const minor = p.age < 18;
  const seriousConditions = p.conditions.filter((c) =>
    (SERIOUS_CONDITIONS as readonly string[]).includes(c),
  );
  const warnings: string[] = [];
  if (minor) warnings.push('minor_doctor');
  if (seriousConditions.length) warnings.push('consult_doctor');
  return { minor, seriousConditions, needsDoctor: warnings.length > 0, warnings };
}

/** Mifflin-St Jeor BMR x light activity factor (1.45). */
export function estimateTdee(
  p: Pick<SafetyProfile, 'age' | 'gender' | 'heightCm' | 'weightKg'>,
): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  const bmr = p.gender === 'male' ? base + 5 : p.gender === 'female' ? base - 161 : base - 78;
  return Math.round(bmr * 1.45);
}

/** Lower bound for daily calories given all rules. */
export function minAllowedCalories(p: SafetyProfile): number {
  const flags = healthFlags(p);
  const tdee = estimateTdee(p);
  let floor = Math.max(MIN_CALORIES[p.gender], tdee - MAX_DAILY_DEFICIT);
  if (flags.seriousConditions.length) floor = Math.max(floor, tdee - CONSERVATIVE_MAX_DEFICIT);
  if (flags.minor || p.conditions.some((c) => NO_DEFICIT_CONDITIONS.includes(c)))
    floor = Math.max(floor, tdee);
  return Math.round(floor);
}

export function clampCalories(calories: number, p: SafetyProfile): number {
  return Math.max(Math.round(calories), minAllowedCalories(p));
}

/** Most negative weekly weight change allowed (kg/week, negative = loss). */
export function minWeeklyChange(p: SafetyProfile): number {
  const flags = healthFlags(p);
  if (flags.minor || p.conditions.some((c) => NO_DEFICIT_CONDITIONS.includes(c))) return 0;
  if (flags.seriousConditions.length) return -CONSERVATIVE_MAX_WEEKLY_LOSS;
  return -MAX_WEEKLY_LOSS_KG;
}

// ---------------------------------------------------------------------------
// Equipment matching (home vs gym)
// ---------------------------------------------------------------------------

const EQUIPMENT_SYNONYMS: Record<string, Equipment> = {
  none: 'bodyweight',
  body_weight: 'bodyweight',
  bodyweight: 'bodyweight',
  dumbbell: 'dumbbells',
  dumbbells: 'dumbbells',
  barbell: 'barbell',
  barbells: 'barbell',
  kettlebell: 'kettlebell',
  kettlebells: 'kettlebell',
  band: 'resistance_bands',
  bands: 'resistance_bands',
  resistance_band: 'resistance_bands',
  resistance_bands: 'resistance_bands',
  pull_up_bar: 'pullup_bar',
  pullup_bar: 'pullup_bar',
  chin_up_bar: 'pullup_bar',
  bench: 'bench',
  flat_bench: 'bench',
  cable: 'cable_machine',
  cables: 'cable_machine',
  cable_machine: 'cable_machine',
  leg_press: 'leg_press',
  leg_press_machine: 'leg_press',
  smith_machine: 'smith_machine',
  treadmill: 'treadmill',
  bike: 'stationary_bike',
  stationary_bike: 'stationary_bike',
  mat: 'yoga_mat',
  yoga_mat: 'yoga_mat',
};

export function normalizeEquipment(raw: string): Equipment | null {
  const key = raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if ((EQUIPMENT as readonly string[]).includes(key)) return key as Equipment;
  return EQUIPMENT_SYNONYMS[key] ?? null;
}

interface Substitute {
  match: RegExp;
  options: { name: string; equipment: Equipment[] }[];
}

/** Ordered substitution table: first matching pattern, first option whose equipment is available. */
const SUBSTITUTES: Substitute[] = [
  {
    match: /bench press|chest press|push[- ]?up|fly|flye|dip/i,
    options: [
      { name: 'Dumbbell Floor Press', equipment: ['dumbbells'] },
      { name: 'Band Chest Press', equipment: ['resistance_bands'] },
      { name: 'Push-Up', equipment: ['bodyweight'] },
    ],
  },
  {
    match: /overhead press|shoulder press|military|arnold|lateral raise/i,
    options: [
      { name: 'Dumbbell Shoulder Press', equipment: ['dumbbells'] },
      { name: 'Band Overhead Press', equipment: ['resistance_bands'] },
      { name: 'Pike Push-Up', equipment: ['bodyweight'] },
    ],
  },
  {
    match: /pull[- ]?up|chin[- ]?up|pulldown|pull-down/i,
    options: [
      { name: 'Pull-Up', equipment: ['pullup_bar'] },
      { name: 'Band Lat Pulldown', equipment: ['resistance_bands'] },
      { name: 'Doorway Row', equipment: ['bodyweight'] },
    ],
  },
  {
    match: /row/i,
    options: [
      { name: 'One-Arm Dumbbell Row', equipment: ['dumbbells'] },
      { name: 'Band Seated Row', equipment: ['resistance_bands'] },
      { name: 'Doorway Row', equipment: ['bodyweight'] },
    ],
  },
  {
    match: /deadlift|rdl|hip hinge|good morning|swing/i,
    options: [
      { name: 'Dumbbell Romanian Deadlift', equipment: ['dumbbells'] },
      { name: 'Kettlebell Swing', equipment: ['kettlebell'] },
      { name: 'Glute Bridge', equipment: ['bodyweight'] },
    ],
  },
  {
    match: /squat|leg press|lunge|step[- ]?up|leg extension|hack/i,
    options: [
      { name: 'Goblet Squat', equipment: ['dumbbells'] },
      { name: 'Kettlebell Goblet Squat', equipment: ['kettlebell'] },
      { name: 'Bodyweight Squat', equipment: ['bodyweight'] },
    ],
  },
  {
    match: /leg curl|hamstring/i,
    options: [
      { name: 'Dumbbell Hamstring Curl', equipment: ['dumbbells'] },
      { name: 'Single-Leg Glute Bridge', equipment: ['bodyweight'] },
    ],
  },
  {
    match: /curl/i,
    options: [
      { name: 'Dumbbell Biceps Curl', equipment: ['dumbbells'] },
      { name: 'Band Biceps Curl', equipment: ['resistance_bands'] },
      { name: 'Towel Isometric Curl', equipment: ['bodyweight'] },
    ],
  },
  {
    match: /tricep|extension|pushdown|skull/i,
    options: [
      { name: 'Dumbbell Overhead Triceps Extension', equipment: ['dumbbells'] },
      { name: 'Band Triceps Pushdown', equipment: ['resistance_bands'] },
      { name: 'Diamond Push-Up', equipment: ['bodyweight'] },
    ],
  },
  {
    match: /calf/i,
    options: [{ name: 'Standing Calf Raise', equipment: ['bodyweight'] }],
  },
  {
    match: /run|treadmill|bike|cycle|cardio|elliptical|rower/i,
    options: [
      { name: 'Treadmill Brisk Walk', equipment: ['treadmill'] },
      { name: 'Stationary Bike', equipment: ['stationary_bike'] },
      { name: 'Brisk Walk / Jog in Place', equipment: ['bodyweight'] },
    ],
  },
];

const GENERIC_FALLBACK = { name: 'Plank', equipment: ['bodyweight'] as Equipment[] };

export function isExerciseAvailable(ex: PlanExercise, available: Set<Equipment>): boolean {
  return ex.equipment.every((e) => {
    const n = normalizeEquipment(e);
    // Unknown equipment names are treated as unavailable (safer).
    return n !== null && available.has(n);
  });
}

/** Replaces exercises that need unavailable equipment. Returns the number of replacements. */
export function enforceEquipment(days: PlanWorkoutDay[], equipment: Equipment[]): number {
  const available = new Set<Equipment>(['bodyweight', ...equipment]);
  let replaced = 0;
  for (const day of days) {
    day.exercises = day.exercises.map((ex) => {
      if (isExerciseAvailable(ex, available)) {
        return { ...ex, equipment: ex.equipment.map((e) => normalizeEquipment(e) ?? e) };
      }
      replaced++;
      const sub = SUBSTITUTES.find((s) => s.match.test(ex.name));
      const pick =
        sub?.options.find((o) => o.equipment.every((e) => available.has(e))) ?? GENERIC_FALLBACK;
      return {
        ...ex,
        name: pick.name,
        equipment: [...pick.equipment],
        notes: `Swapped from "${ex.name}" to match your equipment.`.slice(0, 240),
      };
    });
  }
  return replaced;
}

// ---------------------------------------------------------------------------
// Language: no shaming, no body-fat %, no celebrity promises
// ---------------------------------------------------------------------------

const SHAMING =
  /\b(disgusting|ugly|gross|lazy|pathetic|flabby|fatso|obese slob|hideous|worthless|chubby|skinny[- ]fat loser)\b/i;
const BODY_FAT_PCT =
  /(\d{1,2}(\.\d)?\s*(-|–|to)?\s*(\d{1,2}(\.\d)?)?\s*%\s*(body[\s-]?fat|bf)|body[\s-]?fat[^.\n]{0,25}\d{1,2}(\.\d)?\s*%)/i;
const CELEBRITY_PROMISE =
  /\b(guarantee[sd]?|you will look (exactly )?like|identical to|same physique as|become (exactly )?like)\b/i;
const EXTREME_DIET =
  /\b(starv\w*|crash diet|skip (all )?meals|fasting for (3|4|5|6|7) days|water fast|500 (kcal|calories))\b/i;

/** Removes whole sentences that break language rules. */
export function scrubText(text: string): { text: string; removed: number } {
  const sentences = text.split(/(?<=[.!?।])\s+/);
  const kept = sentences.filter(
    (s) =>
      !SHAMING.test(s) &&
      !BODY_FAT_PCT.test(s) &&
      !CELEBRITY_PROMISE.test(s) &&
      !EXTREME_DIET.test(s),
  );
  return { text: kept.join(' ').trim(), removed: sentences.length - kept.length };
}

function scrubOr(text: string, fallback: string): { text: string; removed: number } {
  const r = scrubText(text);
  return { text: r.text || fallback, removed: r.removed };
}

// ---------------------------------------------------------------------------
// Plan safety
// ---------------------------------------------------------------------------

export interface PlanSafetyResult {
  plan: PlanAi;
  /** Codes, e.g. 'calories_raised', 'weight_loss_rate_capped', 'equipment_swapped'. */
  adjustments: string[];
  warnings: string[];
}

export function applyPlanSafety(input: PlanAi, profile: SafetyProfile): PlanSafetyResult {
  const plan: PlanAi = structuredClone(input);
  const adjustments: string[] = [];
  const flags = healthFlags(profile);
  const conservative = flags.seriousConditions.length > 0;

  // 1) Calories: hard floors (1500 men / 1200 women), max 1 kg/week deficit, minors and
  //    serious conditions get maintenance-level or conservative deficits.
  const before = plan.diet.calories;
  const clamped = clampCalories(before, profile);
  if (clamped !== before) {
    adjustments.push(flags.minor ? 'minor_no_deficit' : 'calories_raised');
    const factor = clamped / before;
    plan.diet.calories = clamped;
    plan.diet.carbsG = Math.round(plan.diet.carbsG + (clamped - before) / 4);
    for (const meal of plan.diet.meals)
      for (const item of meal.items) {
        item.calories = Math.round(item.calories * factor);
        item.proteinG = Math.round(item.proteinG * factor);
        item.quantity = `${item.quantity} (x${factor.toFixed(2)})`.slice(0, 40);
      }
  }

  // 2) Weight-change rate.
  const minChange = minWeeklyChange(profile);
  if (plan.weeklyWeightChangeKg < minChange) {
    plan.weeklyWeightChangeKg = minChange;
    adjustments.push('weight_loss_rate_capped');
  }

  // 3) Conservative training for serious conditions.
  if (conservative) {
    let changed = false;
    for (const day of plan.weekTemplate)
      for (const ex of day.exercises) {
        if (ex.sets > CONSERVATIVE_MAX_SETS) {
          ex.sets = CONSERVATIVE_MAX_SETS;
          changed = true;
        }
        if (ex.reps < CONSERVATIVE_MIN_REPS) {
          ex.reps = CONSERVATIVE_MIN_REPS;
          changed = true;
        }
      }
    if (plan.weekTemplate.length > CONSERVATIVE_MAX_DAYS) {
      plan.weekTemplate = plan.weekTemplate.slice(0, CONSERVATIVE_MAX_DAYS);
      changed = true;
    }
    for (const ph of plan.phases)
      if (ph.volumeMultiplier > 1) {
        ph.volumeMultiplier = 1;
        changed = true;
      }
    if (changed) adjustments.push('conservative_training');
  }
  plan.workoutDaysPerWeek = plan.weekTemplate.length;
  plan.restDaysPerWeek = 7 - plan.workoutDaysPerWeek;

  // 4) Equipment (home vs gym).
  if (enforceEquipment(plan.weekTemplate, profile.equipment) > 0)
    adjustments.push('equipment_swapped');

  // 5) Language rules on every free-text field.
  let removed = 0;
  const fix = (t: string, fb: string): string => {
    const r = scrubOr(t, fb);
    removed += r.removed;
    return r.text;
  };
  plan.summary = fix(plan.summary, 'A balanced plan built around your goal.');
  plan.whyThisSchedule = fix(plan.whyThisSchedule, 'This schedule balances training and recovery.');
  plan.realisticExpectation = fix(
    plan.realisticExpectation,
    'Progress depends on consistency, sleep and genetics; expect gradual, steady change.',
  );
  plan.diet.tips = plan.diet.tips.map((t) => fix(t, 'Eat mostly whole foods.'));
  plan.safetyNotes = plan.safetyNotes.map((t) => fix(t, 'Listen to your body.'));
  for (const m of plan.roadmap) m.focus = fix(m.focus, 'Build consistency.');
  if (removed > 0) adjustments.push('language_scrubbed');

  // 6) Mandatory notes.
  const notes = new Set(plan.safetyNotes);
  notes.add('This plan is general guidance, not medical advice.');
  if (flags.minor)
    notes.add('You are under 18: please talk to a doctor before changing your diet.');
  if (conservative) notes.add('Please consult your doctor before starting this plan.');
  plan.safetyNotes = Array.from(notes).slice(0, 8);

  return { plan, adjustments, warnings: flags.warnings };
}

// ---------------------------------------------------------------------------
// Physique analysis safety
// ---------------------------------------------------------------------------

const GENETICS_DEFAULT =
  'Genetics shape where you store fat, your muscle insertions and how fast you respond to training, so your result will be your own best version rather than a copy of another body.';

export function applyPhysiqueSafety(input: PhysiqueAi): {
  result: PhysiqueAi;
  adjustments: string[];
} {
  const r: PhysiqueAi = structuredClone(input);
  const adjustments: string[] = [];
  let removed = 0;
  const fix = (t: string, fb: string): string => {
    const s = scrubOr(t, fb);
    removed += s.removed;
    return s.text;
  };
  r.currentDescription = fix(r.currentDescription, 'A solid starting point to build from.');
  r.dreamDescription = fix(r.dreamDescription, 'An athletic, well-developed physique.');
  r.encouragement = fix(r.encouragement, 'Every consistent week moves you forward.');
  r.geneticsNote = fix(r.geneticsNote, GENETICS_DEFAULT);
  r.musclesToBuild = r.musclesToBuild.filter((m) => scrubText(m).removed === 0);
  r.areasToLoseFat = r.areasToLoseFat.filter((m) => scrubText(m).removed === 0);
  if (!/genetic|आनुवंश|जेनेटिक/i.test(r.geneticsNote)) {
    r.geneticsNote = `${r.geneticsNote} ${GENETICS_DEFAULT}`.trim();
    adjustments.push('genetics_note_added');
  }
  // Realistic timeline: never less than 8 weeks for visible physique change.
  if (r.timeline.minWeeks < 8) {
    r.timeline.minWeeks = 8;
    adjustments.push('timeline_extended');
  }
  if (r.timeline.maxWeeks < r.timeline.minWeeks) r.timeline.maxWeeks = r.timeline.minWeeks;
  if (removed > 0) adjustments.push('language_scrubbed');
  return { result: r, adjustments };
}
