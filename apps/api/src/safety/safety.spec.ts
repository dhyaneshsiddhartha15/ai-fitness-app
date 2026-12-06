import { mockPhysique, mockPlan } from '../ai/mock-data';
import type { MockProfile } from '../ai/mock-data';
import {
  applyPhysiqueSafety,
  applyPlanSafety,
  clampCalories,
  enforceEquipment,
  estimateTdee,
  healthFlags,
  minWeeklyChange,
  scrubText,
} from './safety';
import type { SafetyProfile } from './safety';

const man: SafetyProfile = {
  age: 30,
  gender: 'male',
  heightCm: 170,
  weightKg: 60,
  goal: 'lose_fat',
  conditions: [],
  equipment: ['bodyweight'],
};
const woman: SafetyProfile = { ...man, gender: 'female', heightCm: 155, weightKg: 48 };

const mock = (p: Partial<MockProfile> = {}): MockProfile => ({
  age: 30,
  gender: 'male',
  heightCm: 175,
  weightKg: 80,
  targetWeightKg: 72,
  level: 'intermediate',
  dietType: 'veg',
  goal: 'lose_fat',
  mode: 'gym',
  equipment: ['barbell', 'dumbbells', 'bench', 'cable_machine', 'leg_press'],
  ...p,
});

describe('calorie clamps', () => {
  it('never allows below 1500 for men and 1200 for women', () => {
    expect(clampCalories(900, man)).toBeGreaterThanOrEqual(1500);
    expect(clampCalories(900, woman)).toBeGreaterThanOrEqual(1200);
  });

  it('limits the deficit to ~1 kg/week (1100 kcal/day)', () => {
    const big: SafetyProfile = { ...man, weightKg: 130, heightCm: 185 };
    expect(clampCalories(1500, big)).toBeGreaterThanOrEqual(estimateTdee(big) - 1100);
  });

  it('keeps higher values untouched', () => {
    expect(clampCalories(2600, man)).toBe(2600);
  });

  it('gives minors no calorie deficit', () => {
    const teen: SafetyProfile = { ...man, age: 16 };
    expect(clampCalories(1600, teen)).toBe(estimateTdee(teen));
    expect(minWeeklyChange(teen)).toBe(0);
  });

  it('uses conservative limits for serious conditions', () => {
    const diabetic: SafetyProfile = { ...man, weightKg: 95, conditions: ['diabetes'] };
    expect(clampCalories(1000, diabetic)).toBeGreaterThanOrEqual(estimateTdee(diabetic) - 500);
    expect(minWeeklyChange(diabetic)).toBe(-0.5);
    expect(minWeeklyChange({ ...woman, conditions: ['pregnancy'] })).toBe(0);
  });
});

describe('healthFlags', () => {
  it('flags minors and serious conditions', () => {
    expect(healthFlags({ age: 17, conditions: [] })).toMatchObject({
      minor: true,
      warnings: ['minor_doctor'],
    });
    expect(healthFlags({ age: 40, conditions: ['heart_disease', 'asthma'] })).toMatchObject({
      seriousConditions: ['heart_disease'],
      warnings: ['consult_doctor'],
    });
    expect(healthFlags({ age: 40, conditions: ['asthma'] }).needsDoctor).toBe(false);
  });
});

describe('applyPlanSafety', () => {
  it('raises too-low calories and caps loss rate', () => {
    const plan = mockPlan(mock(), 12, 'en');
    plan.diet.calories = 1000;
    plan.weeklyWeightChangeKg = -2;
    const { plan: safe, adjustments } = applyPlanSafety(plan, { ...mock(), conditions: [] });
    expect(safe.diet.calories).toBeGreaterThanOrEqual(1500);
    expect(safe.weeklyWeightChangeKg).toBe(-1);
    expect(adjustments).toEqual(
      expect.arrayContaining(['calories_raised', 'weight_loss_rate_capped']),
    );
    expect(safe.safetyNotes.join(' ')).toMatch(/not medical advice/);
  });

  it('makes training conservative for heart disease', () => {
    const p = mock({ level: 'advanced' });
    const plan = mockPlan(p, 12, 'en');
    plan.weekTemplate[0].exercises[0].sets = 6;
    plan.weekTemplate[0].exercises[0].reps = 3;
    const {
      plan: safe,
      warnings,
      adjustments,
    } = applyPlanSafety(plan, { ...p, conditions: ['heart_disease'] });
    expect(warnings).toContain('consult_doctor');
    expect(adjustments).toContain('conservative_training');
    expect(safe.weekTemplate.length).toBeLessThanOrEqual(4);
    for (const d of safe.weekTemplate)
      for (const e of d.exercises) {
        expect(e.sets).toBeLessThanOrEqual(3);
        expect(e.reps).toBeGreaterThanOrEqual(8);
      }
    expect(safe.workoutDaysPerWeek + safe.restDaysPerWeek).toBe(7);
  });

  it('swaps exercises that need unavailable equipment (home mode)', () => {
    const gym = mockPlan(mock({ mode: 'gym' }), 8, 'en');
    const home = { ...mock({ mode: 'home', equipment: ['dumbbells'] }), conditions: [] };
    const { plan: safe, adjustments } = applyPlanSafety(gym, home);
    expect(adjustments).toContain('equipment_swapped');
    const allowed = new Set(['bodyweight', 'dumbbells']);
    for (const d of safe.weekTemplate)
      for (const e of d.exercises) for (const eq of e.equipment) expect(allowed.has(eq)).toBe(true);
  });

  it('removes shaming / extreme-diet / body-fat % sentences', () => {
    const plan = mockPlan(mock(), 4, 'en');
    plan.summary =
      'You look flabby right now. This plan builds strength. Get to 12% body fat fast.';
    plan.diet.tips = ['Try a crash diet for a week.'];
    const { plan: safe, adjustments } = applyPlanSafety(plan, { ...mock(), conditions: [] });
    expect(safe.summary).toBe('This plan builds strength.');
    expect(safe.diet.tips[0]).toBe('Eat mostly whole foods.');
    expect(adjustments).toContain('language_scrubbed');
  });
});

describe('equipment + text helpers', () => {
  it('normalizes equipment synonyms', () => {
    const days = [
      {
        dayOfWeek: 1,
        focus: 'x',
        durationMin: 30,
        exercises: [
          {
            name: 'Curl',
            equipment: ['Dumbbell'],
            sets: 3,
            reps: 10,
            restSec: 60,
            progression: 'p',
          },
          {
            name: 'Lat Pulldown',
            equipment: ['cable'],
            sets: 3,
            reps: 10,
            restSec: 60,
            progression: 'p',
          },
        ],
      },
    ];
    expect(enforceEquipment(days, ['dumbbells', 'pullup_bar'])).toBe(1);
    expect(days[0].exercises[0].equipment).toEqual(['dumbbells']);
    expect(days[0].exercises[1].name).toBe('Pull-Up');
  });

  it('scrubText keeps safe sentences', () => {
    expect(scrubText('Great work. Keep going!').text).toBe('Great work. Keep going!');
    expect(scrubText('You will look exactly like him in 4 weeks. Stay consistent.').text).toBe(
      'Stay consistent.',
    );
  });
});

describe('applyPhysiqueSafety', () => {
  it('enforces genetics note and realistic timeline, removes body-fat numbers', () => {
    const r = mockPhysique({ goal: 'lose_fat', level: 'beginner' }, 'en');
    r.geneticsNote = 'Stay positive.';
    r.timeline = { minWeeks: 4, maxWeeks: 6 };
    r.currentDescription = 'You are around 25% body fat. Shoulders are a strength.';
    const { result, adjustments } = applyPhysiqueSafety(r);
    expect(result.geneticsNote).toMatch(/genetic/i);
    expect(result.timeline.minWeeks).toBe(8);
    expect(result.timeline.maxWeeks).toBeGreaterThanOrEqual(8);
    expect(result.currentDescription).toBe('Shoulders are a strength.');
    expect(adjustments).toEqual(
      expect.arrayContaining(['genetics_note_added', 'timeline_extended', 'language_scrubbed']),
    );
  });
});
