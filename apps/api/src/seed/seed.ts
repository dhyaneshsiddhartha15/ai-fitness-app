/* Seed a demo user with 4 weeks of realistic data. Usage: npm run seed (from apps/api). */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose, { Model, Types } from 'mongoose';
import os from 'os';
import { mockPlan, mockSummary } from '../ai/mock-data';
import type { MockProfile } from '../ai/mock-data';
import { addDays, isoWeekday, todayStr, weekStart } from '../common/utils/date';
import { loadEnv } from '../config/env';
import { MODEL_DEFS, USER_OWNED_MODELS } from '../database/models.module';
import { applyPlanSafety } from '../safety/safety';

export const DEMO_EMAIL = 'demo@fitdream.app';
export const DEMO_PASSWORD = 'Demo@1234';

/** Small deterministic PRNG so the demo data is the same on every run. */
function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const MEALS = {
  breakfast: [
    { name: 'Moong dal chilla', quantity: '2 chillas', calories: 280, proteinG: 16, carbsG: 30, fatG: 8 },
    { name: 'Vegetable poha', quantity: '1 plate', calories: 320, proteinG: 8, carbsG: 52, fatG: 9 },
    { name: 'Curd with banana', quantity: '1 bowl', calories: 210, proteinG: 12, carbsG: 30, fatG: 5 },
  ],
  lunch: [
    { name: 'Roti', quantity: '2 medium', calories: 240, proteinG: 7, carbsG: 44, fatG: 4 },
    { name: 'Dal tadka', quantity: '1 katori', calories: 180, proteinG: 10, carbsG: 24, fatG: 5 },
    { name: 'Paneer bhurji', quantity: '100 g paneer', calories: 300, proteinG: 18, carbsG: 6, fatG: 22 },
  ],
  snack: [
    { name: 'Roasted chana', quantity: '40 g', calories: 150, proteinG: 8, carbsG: 22, fatG: 3 },
    { name: 'Sprouts chaat', quantity: '1 bowl', calories: 160, proteinG: 10, carbsG: 24, fatG: 2 },
  ],
  dinner: [
    { name: 'Brown rice', quantity: '1 katori', calories: 220, proteinG: 5, carbsG: 45, fatG: 2 },
    { name: 'Rajma', quantity: '1 katori', calories: 210, proteinG: 12, carbsG: 30, fatG: 4 },
    { name: 'Cucumber raita', quantity: '1 katori', calories: 90, proteinG: 5, carbsG: 8, fatG: 4 },
  ],
} as const;

async function main(): Promise<void> {
  const env = loadEnv();
  await mongoose.connect(env.MONGODB_URI, { runtimeAdapters: { os } });
  const models: Record<string, Model<Record<string, unknown>>> = {};
  for (const def of MODEL_DEFS) models[def.name] = mongoose.model(def.name, def.schema) as never;
  await Promise.all(Object.values(models).map((m) => m.syncIndexes()));

  // Fresh start for the demo account.
  const existing = await models.User.findOne({ email: DEMO_EMAIL }).select('_id').lean();
  if (existing) {
    for (const name of USER_OWNED_MODELS) await models[name].deleteMany({ userId: existing._id });
    await models.User.deleteOne({ _id: existing._id });
  }

  const today = todayStr();
  const start = addDays(today, -27);
  const rand = rng(42);
  const user = await models.User.create({
    email: DEMO_EMAIL,
    passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
    name: 'Aarav',
    language: 'en',
  });
  const userId = user._id as Types.ObjectId;

  const profile: MockProfile & { conditions: never[] } = {
    age: 27,
    gender: 'male',
    heightCm: 176,
    weightKg: 81,
    targetWeightKg: 74,
    level: 'intermediate',
    dietType: 'veg',
    goal: 'lose_fat',
    mode: 'home',
    equipment: ['bodyweight', 'dumbbells', 'resistance_bands', 'yoga_mat'],
    conditions: [],
  };
  await models.Profile.create({
    userId,
    ...profile,
    injuries: '',
    disclaimerAcceptedAt: new Date(),
  });

  const { plan, adjustments, warnings } = applyPlanSafety(mockPlan(profile, 13, 'en'), profile);
  const planDoc = await models.Plan.create({
    userId,
    version: 1,
    status: 'active',
    origin: 'generated',
    durationWeeks: 13,
    startDate: start,
    endDate: addDays(start, 13 * 7 - 1),
    content: plan,
    reason: null,
    safetyAdjustments: adjustments,
    warnings,
    promptVersion: 'plan.v1',
    createdAt: new Date(Date.now() - 27 * 86_400_000),
  });
  const workoutDays = new Set(plan.weekTemplate.map((d) => d.dayOfWeek));

  const food: Record<string, unknown>[] = [];
  const workouts: Record<string, unknown>[] = [];
  const ticks: Record<string, unknown>[] = [];
  const water: Record<string, unknown>[] = [];
  const sleep: Record<string, unknown>[] = [];
  const weights: Record<string, unknown>[] = [];
  const weightsUsed = new Map<string, number>();

  for (let i = 0; i < 28; i++) {
    const date = addDays(start, i);
    const isToday = date === today;
    // Food: 3-4 meals, protein a bit under target some days.
    for (const meal of ['breakfast', 'lunch', 'snack', 'dinner'] as const) {
      if (isToday && meal === 'dinner') continue;
      if (meal === 'snack' && rand() < 0.35) continue;
      const items = MEALS[meal].filter(() => rand() > 0.2);
      if (items.length === 0) continue;
      const sum = (k: 'calories' | 'proteinG' | 'carbsG' | 'fatG') => items.reduce((s, it) => s + it[k], 0);
      food.push({
        userId,
        date,
        meal,
        source: rand() < 0.5 ? 'photo' : 'manual',
        items,
        calories: sum('calories'),
        proteinG: sum('proteinG'),
        carbsG: sum('carbsG'),
        fatG: sum('fatG'),
        note: meal === 'lunch' ? 'Good balance. Add curd for extra protein.' : '',
      });
    }
    // Workouts on plan days with ~85% adherence (week 3 has a dip).
    const dow = isoWeekday(date);
    const dip = i >= 14 && i < 21;
    if (workoutDays.has(dow) && !isToday && rand() < (dip ? 0.5 : 0.9)) {
      const day = plan.weekTemplate.find((d) => d.dayOfWeek === dow);
      for (const ex of day?.exercises ?? []) {
        const usesWeight = ex.equipment.includes('dumbbells');
        const key = ex.name.toLowerCase();
        const w = usesWeight ? (weightsUsed.get(key) ?? 10) : 0;
        const hit = rand() < 0.75;
        const sets = Array.from({ length: ex.sets }, () => ({
          reps: hit ? ex.reps : Math.max(1, ex.reps - 2),
          weightKg: w,
        }));
        workouts.push({
          userId,
          date,
          planId: planDoc._id,
          exerciseName: ex.name,
          exerciseKey: key,
          targetReps: ex.reps,
          targetSets: ex.sets,
          sets,
          workingWeightKg: w,
          hitAllTargets: hit,
        });
        if (usesWeight && hit && rand() < 0.4) weightsUsed.set(key, w + 1);
      }
      ticks.push({ userId, planId: planDoc._id, date, kind: 'workout' });
    }
    if (!isToday && rand() < 0.7) ticks.push({ userId, planId: planDoc._id, date, kind: 'diet' });
    // Water: 5-10 glasses.
    const glasses = 5 + Math.floor(rand() * 6);
    for (let g = 0; g < (isToday ? 3 : glasses); g++) water.push({ userId, date, ml: 300 });
    // Sleep
    sleep.push({ userId, date, hours: Math.round((6 + rand() * 2.5) * 2) / 2, quality: 2 + Math.floor(rand() * 4) });
    // Weight every other day, trending down ~0.45 kg/week.
    if (i % 2 === 0 || isToday) {
      const kg = 81 - i * 0.065 + (rand() - 0.5) * 0.4;
      weights.push({
        userId,
        date,
        weightKg: Math.round(kg * 10) / 10,
        waistCm: i % 7 === 0 ? Math.round((90 - i * 0.08) * 10) / 10 : null,
        chestCm: null,
        armCm: null,
      });
    }
  }

  await models.FoodLog.insertMany(food);
  await models.WorkoutLog.insertMany(workouts);
  await models.PlanCompletion.insertMany(ticks);
  await models.WaterLog.insertMany(water);
  await models.SleepLog.insertMany(sleep);
  await models.WeightLog.insertMany(weights);
  const latestWeight = weights.at(-1)?.weightKg as number;
  await models.Profile.updateOne({ userId }, { $set: { weightKg: latestWeight } });

  for (const type of ['first_workout', 'workouts_10', 'streak_7']) {
    await models.Milestone.create({ userId, type, achievedAt: new Date(Date.now() - 5 * 86_400_000), seen: true });
  }
  const lastWeek = weekStart(addDays(today, -7));
  await models.WeeklySummary.create({
    userId,
    weekStart: lastWeek,
    stats: { avgProtein: 104, proteinTarget: plan.diet.proteinG, workoutsDone: 3, workoutsPlanned: 4 },
    text: mockSummary({ avgProtein: 104, proteinTarget: plan.diet.proteinG, workoutsDone: 3, workoutsPlanned: 4 }, 'en'),
    language: 'en',
  });
  await models.CoachMessage.insertMany([
    { userId, role: 'user', content: 'Is it okay to train when my legs are sore?', createdAt: new Date(Date.now() - 3 * 86_400_000) },
    {
      userId,
      role: 'assistant',
      content: 'Mild soreness is normal. Warm up well and train; if it is sharp pain or swelling, rest that area and check with a doctor.',
      createdAt: new Date(Date.now() - 3 * 86_400_000 + 5000),
    },
  ]);
  await models.Reminder.create({ userId });

  console.warn(
    `Seeded ${DEMO_EMAIL} / ${DEMO_PASSWORD}: ${food.length} meals, ${workouts.length} exercise logs, ${ticks.length} ticks, ${water.length} water, ${sleep.length} sleep, ${weights.length} weigh-ins.`,
  );
  await mongoose.disconnect();
}

main().catch(async (err: unknown) => {
  console.error('Seed failed:', err instanceof Error ? err.message : err);
  await mongoose.disconnect();
  process.exit(1);
});
