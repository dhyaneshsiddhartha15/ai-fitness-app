import { findForbiddenKey } from '../common/middleware/nosql-sanitize.middleware';
import { addDays, isoWeekday, weekStart } from '../common/utils/date';
import { dayView, plannedWorkoutsBetween, weekView } from '../plans/plan-view';
import { mockPlan } from '../ai/mock-data';
import { computeStreaks, lowProteinDays } from './streaks';

describe('streaks', () => {
  const today = '2026-12-10';
  it('counts consecutive days ending today', () => {
    expect(computeStreaks(['2026-12-08', '2026-12-09', '2026-12-10'], today)).toEqual({
      current: 3,
      longest: 3,
    });
  });
  it('keeps the streak alive until the day ends', () => {
    expect(computeStreaks(['2026-12-08', '2026-12-09'], today).current).toBe(2);
  });
  it('breaks on a gap and tracks the longest run', () => {
    const s = computeStreaks(
      ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-08', '2026-12-10'],
      today,
    );
    expect(s).toEqual({ current: 1, longest: 4 });
  });
  it('handles empty and duplicate input', () => {
    expect(computeStreaks([], today)).toEqual({ current: 0, longest: 0 });
    expect(computeStreaks([today, today], today)).toEqual({ current: 1, longest: 1 });
  });
  it('flags low-protein days under 80%', () => {
    expect(
      lowProteinDays(
        [
          { date: 'a', proteinG: 79 },
          { date: 'b', proteinG: 80 },
        ],
        100,
      ),
    ).toEqual(['a']);
  });
});

describe('date + plan view helpers', () => {
  it('date math', () => {
    expect(isoWeekday('2026-12-07')).toBe(1); // Monday
    expect(isoWeekday('2026-12-13')).toBe(7);
    expect(weekStart('2026-12-10')).toBe('2026-12-07');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('expands week template with phases', () => {
    const plan = mockPlan(
      {
        age: 30,
        gender: 'male',
        heightCm: 175,
        weightKg: 80,
        targetWeightKg: null,
        level: 'beginner',
        dietType: 'veg',
        goal: 'general_fitness',
        mode: 'home',
        equipment: ['dumbbells'],
      },
      12,
      'en',
    );
    const days = weekView(plan, '2026-12-07', 1);
    expect(days).toHaveLength(7);
    expect(days.filter((d) => !d.isRestDay)).toHaveLength(3);
    const mon = dayView(plan, '2026-12-07', '2026-12-07');
    expect(mon.workout?.exercises[0].sets).toBe(
      Math.round(plan.weekTemplate[0].exercises[0].sets * plan.phases[0].volumeMultiplier),
    );
    expect(plannedWorkoutsBetween(plan, '2026-12-07', '2026-12-13')).toBe(3);
  });
});

describe('NoSQL key sanitizer', () => {
  it('finds $ and dotted keys at any depth', () => {
    expect(findForbiddenKey({ email: { $gt: '' } })).toBe('email.$gt');
    expect(findForbiddenKey({ a: [{ 'b.c': 1 }] })).toBe('a[0].b.c');
    expect(findForbiddenKey({ a: 'x', b: [1, 2, { c: 'ok' }] })).toBeNull();
    expect(findForbiddenKey('$where')).toBeNull();
  });
});
