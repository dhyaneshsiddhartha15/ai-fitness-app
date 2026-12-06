import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AiService } from '../ai/ai.service';
import { mockPlan } from '../ai/mock-data';
import { PLAN_PROMPT_VERSION, planSystemPrompt, planUserPrompt } from '../ai/prompts/plan.v1';
import { PlanAiSchema } from '../ai/schemas';
import type { PlanAi } from '../ai/schemas';
import { addDays, todayStr } from '../common/utils/date';
import { PhysiqueAnalysis } from '../photos/schemas/physique-analysis.schema';
import { applyPlanSafety, minAllowedCalories, minWeeklyChange } from '../safety/safety';
import type { ProfileDocument } from '../users/schemas/profile.schema';
import { UsersService } from '../users/users.service';
import { dayView, weekNumberFor, weekView } from './plan-view';
import type { PlanDayView } from './plan-view';
import { PlanCompletion } from './schemas/plan-completion.schema';
import type { CompletionKind } from './schemas/plan-completion.schema';
import { Plan } from './schemas/plan.schema';
import type { PlanDocument, PlanOrigin, PlanReason } from './schemas/plan.schema';

export interface TodayView extends PlanDayView {
  planId: string;
  diet: PlanAi['diet'];
  done: { workout: boolean; diet: boolean };
  totalWeeks: number;
}

@Injectable()
export class PlansService {
  constructor(
    @InjectModel(Plan.name) private readonly plans: Model<Plan>,
    @InjectModel(PlanCompletion.name) private readonly completions: Model<PlanCompletion>,
    @InjectModel(PhysiqueAnalysis.name) private readonly analyses: Model<PhysiqueAnalysis>,
    private readonly ai: AiService,
    private readonly users: UsersService,
  ) {}

  /** AI plan generation -> zod validation (+1 retry inside AiService) -> safety clamps -> new version. */
  async generate(
    userId: string,
    durationWeeks: number,
    startDate = todayStr(),
  ): Promise<PlanDocument> {
    const [profile, lang] = await Promise.all([
      this.users.getProfile(userId),
      this.users.getLanguage(userId),
    ]);
    const analysis = await this.analyses
      .findOne({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .lean();
    const safetyProfile = toSafetyProfile(profile);
    const raw = await this.ai.generateJson<PlanAi>({
      userId,
      tier: 'plan',
      system: planSystemPrompt(lang),
      text: planUserPrompt({
        language: lang,
        durationWeeks,
        profile: {
          age: profile.age,
          gender: profile.gender,
          heightCm: profile.heightCm,
          weightKg: profile.weightKg,
          targetWeightKg: profile.targetWeightKg,
          level: profile.level,
          dietType: profile.dietType,
          goal: profile.goal,
          mode: profile.mode,
          equipment: profile.equipment,
          conditions: profile.conditions,
          injuries: profile.injuries,
        },
        minCalories: minAllowedCalories(safetyProfile),
        minWeeklyChangeKg: minWeeklyChange(safetyProfile),
        physiqueGap: analysis
          ? {
              musclesToBuild: analysis.result.musclesToBuild,
              areasToLoseFat: analysis.result.areasToLoseFat,
            }
          : null,
      }),
      schema: PlanAiSchema,
      mock: () => mockPlan(profile, durationWeeks, lang),
    });
    const { plan, adjustments, warnings } = applyPlanSafety(raw, safetyProfile);
    const hadPlan = await this.plans.exists({ userId: new Types.ObjectId(userId) });
    return this.createVersion(userId, {
      content: plan,
      durationWeeks,
      startDate,
      origin: hadPlan ? 'regenerated' : 'generated',
      reason: null,
      safetyAdjustments: adjustments,
      warnings,
      physiqueAnalysisId: analysis?._id ?? null,
      promptVersion: PLAN_PROMPT_VERSION,
    });
  }

  /** Archives the active plan and inserts the next version. */
  async createVersion(
    userId: string,
    data: {
      content: PlanAi;
      durationWeeks: number;
      startDate: string;
      endDate?: string;
      origin: PlanOrigin;
      reason: PlanReason | null;
      safetyAdjustments: string[];
      warnings: string[];
      physiqueAnalysisId?: Types.ObjectId | null;
      parentPlanId?: Types.ObjectId | null;
      promptVersion: string;
    },
  ): Promise<PlanDocument> {
    const uid = new Types.ObjectId(userId);
    const last = await this.plans
      .findOne({ userId: uid })
      .sort({ version: -1 })
      .select('version')
      .lean();
    await this.plans.updateMany(
      { userId: uid, status: 'active' },
      { $set: { status: 'archived' } },
    );
    return this.plans.create({
      userId: uid,
      version: (last?.version ?? 0) + 1,
      status: 'active',
      endDate: data.endDate ?? addDays(data.startDate, data.durationWeeks * 7 - 1),
      ...data,
    });
  }

  async active(userId: string): Promise<PlanDocument | null> {
    return this.plans.findOne({ userId: new Types.ObjectId(userId), status: 'active' });
  }

  async activeOrThrow(userId: string): Promise<PlanDocument> {
    const p = await this.active(userId);
    if (!p) throw new NotFoundException({ message: 'No active plan yet', code: 'NO_PLAN' });
    return p;
  }

  async versions(userId: string) {
    const docs = await this.plans
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ version: -1 })
      .select(
        'version status origin reason createdAt durationWeeks startDate endDate safetyAdjustments content.diet.calories content.workoutDaysPerWeek',
      )
      .lean();
    return docs.map((d) => ({
      id: String(d._id),
      version: d.version,
      status: d.status,
      origin: d.origin,
      reason: d.reason,
      createdAt: d.createdAt,
      durationWeeks: d.durationWeeks,
      startDate: d.startDate,
      endDate: d.endDate,
      calories: d.content?.diet?.calories,
      workoutDaysPerWeek: d.content?.workoutDaysPerWeek,
      safetyAdjustments: d.safetyAdjustments,
    }));
  }

  async byId(userId: string, id: string): Promise<PlanDocument> {
    const p = await this.plans.findOne({ _id: id, userId: new Types.ObjectId(userId) });
    if (!p) throw new NotFoundException('Plan not found');
    return p;
  }

  async week(userId: string, week?: number) {
    const plan = await this.activeOrThrow(userId);
    const totalWeeks = plan.durationWeeks;
    const current = Math.min(totalWeeks, Math.max(1, weekNumberFor(plan.startDate, todayStr())));
    const w = Math.min(totalWeeks, Math.max(1, week ?? current));
    const days = weekView(plan.content, plan.startDate, w);
    const done = await this.completions
      .find({ userId: plan.userId, date: { $gte: days[0].date, $lte: days[6].date } })
      .lean();
    return {
      planId: String(plan._id),
      week: w,
      currentWeek: current,
      totalWeeks,
      days: days.map((d) => ({
        ...d,
        done: {
          workout: done.some((c) => c.date === d.date && c.kind === 'workout'),
          diet: done.some((c) => c.date === d.date && c.kind === 'diet'),
        },
      })),
    };
  }

  async today(userId: string, date = todayStr()): Promise<TodayView> {
    const plan = await this.activeOrThrow(userId);
    const view = dayView(plan.content, plan.startDate, date);
    const done = await this.completions.find({ userId: plan.userId, date }).lean();
    return {
      ...view,
      planId: String(plan._id),
      diet: plan.content.diet,
      totalWeeks: plan.durationWeeks,
      done: {
        workout: done.some((c) => c.kind === 'workout'),
        diet: done.some((c) => c.kind === 'diet'),
      },
    };
  }

  async tick(userId: string, kind: CompletionKind, date = todayStr()): Promise<void> {
    const plan = await this.activeOrThrow(userId);
    await this.completions.updateOne(
      { userId: plan.userId, date, kind },
      { $setOnInsert: { userId: plan.userId, planId: plan._id, date, kind } },
      { upsert: true },
    );
  }

  async untick(userId: string, kind: CompletionKind, date = todayStr()): Promise<void> {
    await this.completions.deleteOne({ userId: new Types.ObjectId(userId), date, kind });
  }
}

export function toSafetyProfile(
  p: Pick<
    ProfileDocument,
    'age' | 'gender' | 'heightCm' | 'weightKg' | 'goal' | 'conditions' | 'equipment' | 'level'
  >,
) {
  return {
    age: p.age,
    gender: p.gender,
    heightCm: p.heightCm,
    weightKg: p.weightKg,
    goal: p.goal,
    conditions: p.conditions,
    equipment: p.equipment,
    level: p.level,
  };
}
