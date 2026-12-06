import { hitAllTargets, roundToStep, stepFor, suggestNext, workingWeight } from './overload';

const hit = (w: number) => ({ workingWeightKg: w, hitAllTargets: true });
const miss = (w: number) => ({ workingWeightKg: w, hitAllTargets: false });

describe('progressive overload rules', () => {
  it('needs two sessions of history', () => {
    expect(suggestNext([])).toMatchObject({
      increased: false,
      reason: 'not_enough_history',
      weightKg: 0,
    });
    expect(suggestNext([hit(50)])).toMatchObject({
      increased: false,
      reason: 'not_enough_history',
      weightKg: 50,
    });
  });

  it('increases 2.5% rounded to 2.5 kg after two successful sessions', () => {
    expect(suggestNext([hit(100), hit(100)])).toMatchObject({
      weightKg: 102.5,
      increased: true,
      reason: 'progress',
    });
    // 60 * 1.025 = 61.5 -> nearest 2.5 = 62.5
    expect(suggestNext([hit(60), hit(60)]).weightKg).toBe(62.5);
    // 200 * 1.025 = 205 -> exact
    expect(suggestNext([hit(200), hit(200)]).weightKg).toBe(205);
  });

  it('uses 1 kg steps below 20 kg', () => {
    // 12 * 1.025 = 12.3 -> rounds to 12 -> bumped one step to 13
    expect(suggestNext([hit(12), hit(12)]).weightKg).toBe(13);
    expect(stepFor(19.5)).toBe(1);
    expect(stepFor(20)).toBe(2.5);
  });

  it('adds one step when rounding would not change the weight', () => {
    // 40 * 1.025 = 41 -> nearest 2.5 = 40 -> bump to 42.5
    expect(suggestNext([hit(40), hit(40)]).weightKg).toBe(42.5);
  });

  it('does not increase if either of the last two sessions missed a target', () => {
    expect(suggestNext([hit(50), miss(50)])).toMatchObject({
      weightKg: 50,
      increased: false,
      reason: 'targets_missed',
    });
    expect(suggestNext([miss(50), hit(50)])).toMatchObject({ increased: false });
  });

  it('requires both sessions at the same working weight', () => {
    // Just increased from 50 to 52.5: one session at the new weight is not enough.
    expect(suggestNext([hit(52.5), hit(50)])).toMatchObject({ weightKg: 52.5, increased: false });
  });

  it('only looks at the last two sessions', () => {
    // 30 kg uses 2.5 kg steps: 30.75 -> 30 -> bumped to 32.5
    expect(suggestNext([hit(30), hit(30), miss(30)]).weightKg).toBe(32.5);
  });

  it('progresses bodyweight exercises by reps', () => {
    expect(suggestNext([hit(0), hit(0)])).toMatchObject({
      weightKg: 0,
      increased: true,
      addReps: 1,
    });
  });

  it('computes targets and working weight from sets', () => {
    const sets = [
      { reps: 10, weightKg: 40 },
      { reps: 10, weightKg: 40 },
      { reps: 8, weightKg: 42.5 },
    ];
    expect(hitAllTargets(sets, 3, 10)).toBe(false);
    expect(hitAllTargets(sets, 2, 10)).toBe(true);
    expect(workingWeight(sets, 10)).toBe(40);
    expect(workingWeight([{ reps: 5, weightKg: 30 }], 10)).toBe(30);
  });

  it('rounds to step cleanly', () => {
    expect(roundToStep(61.5, 2.5)).toBe(62.5);
    expect(roundToStep(10.4, 1)).toBe(10);
  });
});
