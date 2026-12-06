import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { Model, PipelineStage, Types } from 'mongoose';
import { AiService } from '../ai/ai.service';
import { mockSummary } from '../ai/mock-data';
import { summarySystemPrompt } from '../ai/prompts/coach.v1';
import { resolveRange } from '../common/dto/range.dto';
import type { Range } from '../common/dto/range.dto';
import { addDays, dateRange, todayStr, weekStart } from '../common/utils/date';
import { FoodService } from '../food/food.service';
import { FoodLog } from '../food/schemas/food-log.schema';
import { plannedWorkoutsBetween } from '../plans/plan-view';
import { PlanCompletion } from '../plans/schemas/plan-completion.schema';
import { Plan } from '../plans/schemas/plan.schema';
import { scrubText } from '../safety/safety';
import { Profile } from '../users/schemas/profile.schema';
import { User } from '../users/schemas/user.schema';
import type { Language } from '../users/schemas/user.schema';
import { SleepLog, WaterLog, WeightLog } from '../water-sleep/schemas/tracking.schemas';
import { WATER_TARGET_ML, SLEEP_TARGET_HOURS } from '../water-sleep/water-sleep.service';
import { WorkoutLog } from '../workouts/schemas/workout-log.schema';
import { Milestone, WeeklySummary } from './schemas/dashboard.schemas';
import type { MilestoneType } from './schemas/dashboard.schemas';
import { computeStreaks, lowProteinDays } from './streaks';

interface DayNutrition {
  date: string;
  calories: number;
  proteinG: number;
}

const r1 = (n: number): number => Math.round(n * 10) / 10;

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    @InjectModel(FoodLog.name) private readonly food: Model<FoodLog>,
    @InjectModel(WorkoutLog.name) private readonly workouts: Model<WorkoutLog>,
    @InjectModel(PlanCompletion.name) private readonly completions: Model<PlanCompletion>,
    @InjectModel(Plan.name) private readonly plans: Model<Plan>,
    @InjectModel(WaterLog.name) private readonly water: Model<WaterLog>,
    @InjectModel(SleepLog.name) private readonly sleep: Model<SleepLog>,
    @InjectModel(WeightLog.name) private readonly weight: Model<WeightLog>,
    @InjectModel(Milestone.name) private readonly milestones: Model<Milestone>,
    @InjectModel(WeeklySummary.name) private readonly summaries: Model<WeeklySummary>,
    @InjectModel(Profile.name) private readonly profiles: Model<Profile>,
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly foodService: FoodService,
    private readonly ai: AiService,
  ) {}

  // ------------------------------------------------------------------ pipelines

  private nutritionByDay(uid: Types.ObjectId, from: string, to: string) {
    return this.food.aggregate<DayNutrition>([
      { $match: { userId: uid, date: { $gte: from, $lte: to } } },
      {
        $group: { _id: '$date', calories: { $sum: '$calories' }, proteinG: { $sum: '$proteinG' } },
      },
      {
        $project: {
          _id: 0,
          date: '$_id',
          calories: { $round: ['$calories', 0] },
          proteinG: { $round: ['$proteinG', 0] },
        },
      },
      { $sort: { date: 1 } },
    ]);
  }

  private async nutritionAverages(uid: Types.ObjectId, from: string, to: string) {
    const [row] = await this.food.aggregate<{
      avgCalories: number;
      avgProtein: number;
      days: number;
    }>([
      { $match: { userId: uid, date: { $gte: from, $lte: to } } },
      {
        $group: { _id: '$date', calories: { $sum: '$calories' }, proteinG: { $sum: '$proteinG' } },
      },
      {
        $group: {
          _id: null,
          avgCalories: { $avg: '$calories' },
          avgProtein: { $avg: '$proteinG' },
          days: { $sum: 1 },
        },
      },
    ]);
    return {
      avgCalories: Math.round(row?.avgCalories ?? 0),
      avgProtein: Math.round(row?.avgProtein ?? 0),
      loggedDays: row?.days ?? 0,
    };
  }

  private async workoutStats(uid: Types.ObjectId, from: string, to: string) {
    const [done] = await this.completions.aggregate<{ count: number; dates: string[] }>([
      { $match: { userId: uid, kind: 'workout', date: { $gte: from, $lte: to } } },
      { $group: { _id: null, count: { $sum: 1 }, dates: { $addToSet: '$date' } } },
    ]);
    const volume = await this.workouts.aggregate<{
      date: string;
      volumeKg: number;
      exercises: number;
    }>([
      { $match: { userId: uid, date: { $gte: from, $lte: to } } },
      { $unwind: '$sets' },
      {
        $group: {
          _id: '$date',
          volumeKg: { $sum: { $multiply: ['$sets.reps', '$sets.weightKg'] } },
          exercises: { $addToSet: '$exerciseKey' },
        },
      },
      {
        $project: {
          _id: 0,
          date: '$_id',
          volumeKg: { $round: ['$volumeKg', 0] },
          exercises: { $size: '$exercises' },
        },
      },
      { $sort: { date: 1 } },
    ]);
    return { completed: done?.count ?? 0, completedDates: done?.dates ?? [], volume };
  }

  private weightSeries(uid: Types.ObjectId, from: string, to: string) {
    return this.weight.aggregate<{ date: string; weightKg: number; waistCm: number | null }>([
      { $match: { userId: uid, date: { $gte: from, $lte: to } } },
      { $project: { _id: 0, date: 1, weightKg: 1, waistCm: 1 } },
      { $sort: { date: 1 } },
    ]);
  }

  private waterByDay(uid: Types.ObjectId, from: string, to: string) {
    return this.water.aggregate<{ date: string; ml: number }>([
      { $match: { userId: uid, date: { $gte: from, $lte: to } } },
      { $group: { _id: '$date', ml: { $sum: '$ml' } } },
      { $project: { _id: 0, date: '$_id', ml: 1 } },
      { $sort: { date: 1 } },
    ]);
  }

  private sleepByDay(uid: Types.ObjectId, from: string, to: string) {
    return this.sleep.aggregate<{ date: string; hours: number; quality: number }>([
      { $match: { userId: uid, date: { $gte: from, $lte: to } } },
      { $project: { _id: 0, date: 1, hours: 1, quality: 1 } },
      { $sort: { date: 1 } },
    ]);
  }

  /** Distinct active dates across food, workouts, water and plan ticks ($unionWith). */
  private async activeDates(uid: Types.ObjectId, since: string): Promise<string[]> {
    const match = { userId: uid, date: { $gte: since } };
    const pipeline: PipelineStage[] = [
      { $match: match },
      { $project: { _id: 0, date: 1 } },
      {
        $unionWith: {
          coll: 'workoutlogs',
          pipeline: [{ $match: match }, { $project: { _id: 0, date: 1 } }],
        },
      },
      {
        $unionWith: {
          coll: 'waterlogs',
          pipeline: [{ $match: match }, { $project: { _id: 0, date: 1 } }],
        },
      },
      {
        $unionWith: {
          coll: 'plancompletions',
          pipeline: [{ $match: match }, { $project: { _id: 0, date: 1 } }],
        },
      },
      { $group: { _id: '$date' } },
      { $sort: { _id: -1 } },
    ];
    const rows = await this.food.aggregate<{ _id: string }>(pipeline);
    return rows.map((r) => r._id);
  }

  // ------------------------------------------------------------------ API

  async overview(userId: string, range: Range = 'week', to = todayStr()) {
    const uid = new Types.ObjectId(userId);
    const win = resolveRange(range, to);
    const [nutrition, averages, workouts, weight, water, sleep, target, plan, active] =
      await Promise.all([
        this.nutritionByDay(uid, win.from, win.to),
        this.nutritionAverages(uid, win.from, win.to),
        this.workoutStats(uid, win.from, win.to),
        this.weightSeries(uid, win.from, win.to),
        this.waterByDay(uid, win.from, win.to),
        this.sleepByDay(uid, win.from, win.to),
        this.foodService.targets(userId),
        this.plans
          .findOne({ userId: uid, status: 'active' })
          .select('content.weekTemplate startDate')
          .lean(),
        this.activeDates(uid, addDays(to, -400)),
      ]);
    const planFrom = plan && plan.startDate > win.from ? plan.startDate : win.from;
    const planned =
      plan && planFrom <= win.to ? plannedWorkoutsBetween(plan.content, planFrom, win.to) : 0;
    const streaks = computeStreaks(active, to);
    const avgWater = water.length ? Math.round(water.reduce((s, d) => s + d.ml, 0) / win.days) : 0;
    const avgSleep = sleep.length ? r1(sleep.reduce((s, d) => s + d.hours, 0) / sleep.length) : 0;
    const first = weight[0]?.weightKg ?? null;
    const last = weight.at(-1)?.weightKg ?? null;
    const newMilestones = await this.checkMilestones(userId, streaks.current, last);
    return {
      range,
      from: win.from,
      to: win.to,
      nutrition: {
        series: nutrition,
        avgCalories: averages.avgCalories,
        avgProtein: averages.avgProtein,
        loggedDays: averages.loggedDays,
        target,
        lowProteinDays: lowProteinDays(nutrition, target.proteinG),
      },
      workouts: {
        planned,
        completed: workouts.completed,
        consistencyPct: planned
          ? Math.min(100, Math.round((workouts.completed / planned) * 100))
          : 0,
        volume: workouts.volume,
      },
      weight: {
        series: weight,
        first,
        last,
        change: first !== null && last !== null ? r1(last - first) : null,
      },
      water: { series: water, avgMl: avgWater, targetMl: WATER_TARGET_ML },
      sleep: { series: sleep, avgHours: avgSleep, targetHours: SLEEP_TARGET_HOURS },
      streaks,
      newMilestones,
    };
  }

  /** Weekly protein detail: each day's protein vs target, highlighting days below 80%. */
  async proteinWeek(userId: string, to = todayStr()) {
    const uid = new Types.ObjectId(userId);
    const from = addDays(to, -6);
    const [rows, target] = await Promise.all([
      this.nutritionByDay(uid, from, to),
      this.foodService.targets(userId),
    ]);
    const byDate = new Map(rows.map((r) => [r.date, r.proteinG]));
    const days = dateRange(from, to).map((date) => {
      const proteinG = byDate.get(date) ?? 0;
      return {
        date,
        proteinG,
        pct: target.proteinG ? Math.round((proteinG / target.proteinG) * 100) : 0,
        below80: proteinG < target.proteinG * 0.8,
      };
    });
    const logged = days.filter((d) => byDate.has(d.date));
    return {
      from,
      to,
      targetG: target.proteinG,
      avgG: logged.length
        ? Math.round(logged.reduce((s, d) => s + d.proteinG, 0) / logged.length)
        : 0,
      days,
    };
  }

  private async checkMilestones(
    userId: string,
    streak: number,
    latestWeight: number | null,
  ): Promise<MilestoneType[]> {
    const uid = new Types.ObjectId(userId);
    const earned: MilestoneType[] = [];
    if (streak >= 7) earned.push('streak_7');
    if (streak >= 30) earned.push('streak_30');
    const profile = await this.profiles.findOne({ userId: uid }).select('targetWeightKg').lean();
    if (profile?.targetWeightKg && latestWeight !== null) {
      const firstW = await this.weight
        .findOne({ userId: uid })
        .sort({ date: 1 })
        .select('weightKg')
        .lean();
      if (firstW && firstW.weightKg !== profile.targetWeightKg) {
        const total = profile.targetWeightKg - firstW.weightKg;
        const doneFrac = (latestWeight - firstW.weightKg) / total;
        if (doneFrac >= 0.5) earned.push('weight_goal_halfway');
        if (doneFrac >= 1) earned.push('weight_goal_reached');
      }
    }
    const fresh: MilestoneType[] = [];
    for (const type of earned) {
      const res = await this.milestones.updateOne(
        { userId: uid, type },
        { $setOnInsert: { userId: uid, type, achievedAt: new Date(), seen: false } },
        { upsert: true },
      );
      if (res.upsertedCount) fresh.push(type);
    }
    return fresh;
  }

  async listMilestones(userId: string) {
    const docs = await this.milestones
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ achievedAt: -1 })
      .lean();
    return docs.map((m) => ({
      id: String(m._id),
      type: m.type,
      achievedAt: m.achievedAt,
      seen: m.seen,
    }));
  }

  async markSeen(userId: string, id: string): Promise<void> {
    await this.milestones.updateOne(
      { _id: id, userId: new Types.ObjectId(userId) },
      { $set: { seen: true } },
    );
  }

  // ------------------------------------------------------------------ weekly summary

  /** Numbers come from the pipelines; the AI only writes the text. */
  async generateSummary(userId: string, chargeUser: boolean, to = todayStr()) {
    const overview = await this.overview(userId, 'week', to);
    const user = await this.users.findById(userId).select('language').lean();
    const lang: Language = user?.language ?? 'en';
    const stats = {
      weekFrom: overview.from,
      weekTo: overview.to,
      avgCalories: overview.nutrition.avgCalories,
      calorieTarget: overview.nutrition.target.calories,
      avgProtein: overview.nutrition.avgProtein,
      proteinTarget: overview.nutrition.target.proteinG,
      daysFoodLogged: overview.nutrition.loggedDays,
      lowProteinDays: overview.nutrition.lowProteinDays.length,
      workoutsDone: overview.workouts.completed,
      workoutsPlanned: overview.workouts.planned,
      weightChangeKg: overview.weight.change,
      avgWaterMl: overview.water.avgMl,
      avgSleepHours: overview.sleep.avgHours,
      currentStreakDays: overview.streaks.current,
    };
    const text = await this.ai.generateText({
      userId: chargeUser ? userId : undefined,
      tier: 'fast',
      system: summarySystemPrompt(lang),
      messages: [{ role: 'user', content: `Weekly statistics JSON:\n${JSON.stringify(stats)}` }],
      mock: () => mockSummary(stats, lang),
      maxTokens: 600,
    });
    const clean = scrubText(text).text || text;
    const ws = weekStart(to);
    const doc = await this.summaries.findOneAndUpdate(
      { userId: new Types.ObjectId(userId), weekStart: ws },
      {
        $set: { stats, text: clean, language: lang },
        $setOnInsert: { userId: new Types.ObjectId(userId), weekStart: ws },
      },
      { upsert: true, new: true },
    );
    return { weekStart: doc.weekStart, text: doc.text, stats: doc.stats, createdAt: doc.createdAt };
  }

  async latestSummary(userId: string) {
    const doc = await this.summaries
      .findOne({ userId: new Types.ObjectId(userId) })
      .sort({ weekStart: -1 })
      .lean();
    return doc
      ? { weekStart: doc.weekStart, text: doc.text, stats: doc.stats, createdAt: doc.createdAt }
      : null;
  }

  /** Every Sunday at 20:00 server time. System job: does not count against users' daily AI cap. */
  @Cron('0 20 * * 0', { name: 'weekly-summaries' })
  async weeklyCron(): Promise<void> {
    const since = addDays(todayStr(), -7);
    const active = await this.food.distinct('userId', { date: { $gte: since } });
    let ok = 0;
    for (const uid of active) {
      try {
        await this.generateSummary(String(uid), false);
        ok++;
      } catch {
        this.logger.warn('Weekly summary failed for one user');
      }
    }
    this.logger.log(`Weekly summaries written: ${ok}/${active.length}`);
  }
}
