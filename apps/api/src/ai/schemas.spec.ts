import { extractJson, parseWithSchema } from './ai.service';
import { mockFoodPhoto, mockPhysique, mockPlan, mockProgress } from './mock-data';
import type { MockProfile } from './mock-data';
import {
  FoodPhotoAiSchema,
  PhysiqueAiSchema,
  PlanAiSchema,
  ProgressCompareAiSchema,
} from './schemas';

const profile = (p: Partial<MockProfile> = {}): MockProfile => ({
  age: 25,
  gender: 'female',
  heightCm: 160,
  weightKg: 62,
  targetWeightKg: 56,
  level: 'beginner',
  dietType: 'veg',
  goal: 'lose_fat',
  mode: 'home',
  equipment: ['dumbbells'],
  ...p,
});

describe('AI zod schemas', () => {
  it.each([4, 9, 13, 26, 52])('mock plan for %i weeks is valid', (weeks) => {
    for (const lang of ['en', 'hi'] as const) {
      const res = PlanAiSchema.safeParse(mockPlan(profile(), weeks, lang));
      expect(res.success).toBe(true);
    }
  });

  it('mock plans respect diet type (no meat for veg, no eggs for veg)', () => {
    const plan = mockPlan(profile({ dietType: 'veg' }), 8, 'en');
    const foods = plan.diet.meals
      .flatMap((m) => m.items.map((i) => i.food.toLowerCase()))
      .join(' ');
    expect(foods).not.toMatch(/chicken|fish|egg|omelette/);
    const nv = mockPlan(profile({ dietType: 'non_veg', level: 'advanced', mode: 'gym' }), 8, 'en');
    expect(PlanAiSchema.safeParse(nv).success).toBe(true);
  });

  it('plan requires workout + rest days = 7 and matching template length', () => {
    const plan = mockPlan(profile(), 8, 'en');
    expect(PlanAiSchema.safeParse({ ...plan, restDaysPerWeek: 2 }).success).toBe(false);
    expect(
      PlanAiSchema.safeParse({ ...plan, weekTemplate: plan.weekTemplate.slice(1) }).success,
    ).toBe(false);
    const dup = structuredClone(plan);
    dup.weekTemplate[1].dayOfWeek = dup.weekTemplate[0].dayOfWeek;
    expect(PlanAiSchema.safeParse(dup).success).toBe(false);
  });

  it('rejects out-of-range values and missing fields', () => {
    const plan = mockPlan(profile(), 8, 'en');
    const bad = structuredClone(plan);
    bad.weekTemplate[0].exercises[0].sets = 20;
    expect(PlanAiSchema.safeParse(bad).success).toBe(false);
    const { whyThisSchedule: _w, ...noWhy } = plan;
    expect(PlanAiSchema.safeParse(noWhy).success).toBe(false);
    const badTime = structuredClone(plan);
    badTime.diet.meals[0].time = '25:00';
    expect(PlanAiSchema.safeParse(badTime).success).toBe(false);
  });

  it('other mocks are valid', () => {
    expect(
      PhysiqueAiSchema.safeParse(mockPhysique({ goal: 'recomp', level: 'intermediate' }, 'hi'))
        .success,
    ).toBe(true);
    expect(FoodPhotoAiSchema.safeParse(mockFoodPhoto('non_veg', 'en')).success).toBe(true);
    expect(ProgressCompareAiSchema.safeParse(mockProgress(21, 'en')).success).toBe(true);
  });

  it('physique timeline must be ordered', () => {
    const r = mockPhysique({ goal: 'lose_fat', level: 'beginner' }, 'en');
    expect(
      PhysiqueAiSchema.safeParse({ ...r, timeline: { minWeeks: 30, maxWeeks: 10 } }).success,
    ).toBe(false);
  });
});

describe('JSON extraction from model text', () => {
  it('handles fences and surrounding prose', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Here you go: {"a":{"b":2}} thanks')).toEqual({ a: { b: 2 } });
    expect(() => extractJson('no json here')).toThrow();
  });

  it('parseWithSchema reports readable errors', () => {
    const r = parseWithSchema('{"items":[],"note":"x"}', FoodPhotoAiSchema);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/confidence/);
    const ok = parseWithSchema(JSON.stringify(mockFoodPhoto('veg', 'en')), FoodPhotoAiSchema);
    expect(ok.ok).toBe(true);
  });
});
