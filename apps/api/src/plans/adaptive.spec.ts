import { mockPlan } from '../ai/mock-data';
import { addDays } from '../common/utils/date';
import { adaptPlan, CALORIE_STEP, evaluateAdaptation, twoWeekWeightChange } from './adaptive';
import type { AdaptInput, WeightPoint } from './adaptive';

const TODAY = '2026-12-14';

function weights(start: number, end: number): WeightPoint[] {
  // 21 days of weigh-ins moving linearly from start to end.
  return Array.from({ length: 21 }, (_, i) => ({
    date: addDays(TODAY, -20 + i),
    weightKg: Math.round((start + ((end - start) * i) / 20) * 10) / 10,
  }));
}

const base: AdaptInput = {
  today: TODAY,
  goal: 'lose_fat',
  workoutDaysPerWeek: 4,
  plannedLast7: 4,
  completedLast7: 4,
  weights: weights(80, 79),
  lastVersionCreatedOn: '2026-11-01',
};

describe('adaptive plan rules', () => {
  it('does nothing when on track', () => {
    expect(evaluateAdaptation(base)).toEqual({ action: 'none', why: 'on_track' });
  });

  it('respects the 7-day cooldown', () => {
    const d = evaluateAdaptation({
      ...base,
      completedLast7: 0,
      lastVersionCreatedOn: addDays(TODAY, -3),
    });
    expect(d).toEqual({ action: 'none', why: 'cooldown' });
  });

  it('reduces volume and days when 3+ workouts were missed', () => {
    const d = evaluateAdaptation({ ...base, completedLast7: 1 });
    expect(d.action).toBe('adapt');
    if (d.action !== 'adapt') return;
    expect(d.codes).toContain('missed_workouts');
    expect(d.changes).toMatchObject({ reduceSetsBy: 1, newWorkoutDays: 2 });
    expect(d.reason.en).toMatch(/missed 3 of 4/);
    expect(d.reason.hi.length).toBeGreaterThan(10);
  });

  it('does not trigger with only 2 missed', () => {
    expect(evaluateAdaptation({ ...base, completedLast7: 2 }).action).toBe('none');
  });

  it('lowers calories on a fat-loss plateau', () => {
    const d = evaluateAdaptation({ ...base, weights: weights(80, 79.9) });
    expect(d.action).toBe('adapt');
    if (d.action === 'adapt') {
      expect(d.codes).toEqual(['weight_plateau_loss']);
      expect(d.changes.calorieDelta).toBe(-CALORIE_STEP);
    }
  });

  it('raises calories when muscle gain stalls', () => {
    const d = evaluateAdaptation({ ...base, goal: 'build_muscle', weights: weights(70, 70) });
    expect(d.action === 'adapt' && d.changes.calorieDelta).toBe(CALORIE_STEP);
  });

  it('ignores weight when there is not enough data', () => {
    expect(twoWeekWeightChange(TODAY, weights(80, 80).slice(-5))).toBeNull();
    expect(evaluateAdaptation({ ...base, weights: [] }).action).toBe('none');
  });

  it('can combine both rules', () => {
    const d = evaluateAdaptation({ ...base, completedLast7: 0, weights: weights(80, 80) });
    expect(d.action === 'adapt' && d.codes).toEqual(['missed_workouts', 'weight_plateau_loss']);
  });

  it('adaptPlan applies changes to a copy', () => {
    const plan = mockPlan(
      {
        age: 30,
        gender: 'male',
        heightCm: 175,
        weightKg: 80,
        targetWeightKg: 72,
        level: 'intermediate',
        dietType: 'veg',
        goal: 'lose_fat',
        mode: 'gym',
        equipment: ['barbell'],
      },
      12,
      'en',
    );
    const next = adaptPlan(plan, { newWorkoutDays: 3, reduceSetsBy: 1, calorieDelta: -150 });
    expect(next.weekTemplate).toHaveLength(3);
    expect(next.workoutDaysPerWeek + next.restDaysPerWeek).toBe(7);
    expect(next.diet.calories).toBe(plan.diet.calories - 150);
    expect(next.weekTemplate[0].exercises[0].sets).toBe(
      Math.max(2, plan.weekTemplate[0].exercises[0].sets - 1),
    );
    expect(plan.weekTemplate).toHaveLength(4); // original untouched
  });
});
