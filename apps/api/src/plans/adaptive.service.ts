import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { addDays, todayStr, toDateStr } from '../common/utils/date';
import { applyPlanSafety } from '../safety/safety';
import { UsersService } from '../users/users.service';
import { WeightLog } from '../water-sleep/schemas/tracking.schemas';
import { adaptPlan, evaluateAdaptation } from './adaptive';
import type { AdaptDecision } from './adaptive';
import { plannedWorkoutsBetween } from './plan-view';
import { PlansService, toSafetyProfile } from './plans.service';
import { PlanCompletion } from './schemas/plan-completion.schema';
import { Plan } from './schemas/plan.schema';

@Injectable()
export class AdaptiveService {
  private readonly logger = new Logger(AdaptiveService.name);

  constructor(
    @InjectModel(Plan.name) private readonly plans: Model<Plan>,
    @InjectModel(PlanCompletion.name) private readonly completions: Model<PlanCompletion>,
    @InjectModel(WeightLog.name) private readonly weights: Model<WeightLog>,
    private readonly plansService: PlansService,
    private readonly users: UsersService,
  ) {}

  /** Daily at 03:00 server time. */
  @Cron('0 3 * * *', { name: 'adaptive-plans' })
  async runDaily(): Promise<void> {
    const active = await this.plans.find({ status: 'active' }).select('userId').lean();
    let adapted = 0;
    for (const p of active) {
      try {
        const res = await this.checkUser(String(p.userId));
        if (res.action === 'adapt') adapted++;
      } catch {
        this.logger.warn('Adaptive check failed for one user');
      }
    }
    this.logger.log(`Adaptive check done: ${adapted}/${active.length} plans adapted`);
  }

  /** Evaluates one user and, if needed, creates a new plan version with a plain-language reason. */
  async checkUser(userId: string, today = todayStr()): Promise<AdaptDecision> {
    const plan = await this.plansService.active(userId);
    if (!plan) return { action: 'none', why: 'on_track' };
    const uid = new Types.ObjectId(userId);
    const from = addDays(today, -7);
    const to = addDays(today, -1);
    // Only count days covered by the plan.
    const effectiveFrom = from < plan.startDate ? plan.startDate : from;
    const plannedLast7 =
      effectiveFrom > to ? 0 : plannedWorkoutsBetween(plan.content, effectiveFrom, to);
    const completedLast7 = await this.completions.countDocuments({
      userId: uid,
      kind: 'workout',
      date: { $gte: effectiveFrom, $lte: to },
    });
    const weights = await this.weights
      .find({ userId: uid, date: { $gte: addDays(today, -21), $lte: today } })
      .select('date weightKg')
      .lean();
    const decision = evaluateAdaptation({
      today,
      goal: (await this.users.getProfile(userId)).goal,
      workoutDaysPerWeek: plan.content.workoutDaysPerWeek,
      plannedLast7,
      completedLast7,
      weights: weights.map((w) => ({ date: w.date, weightKg: w.weightKg })),
      lastVersionCreatedOn: toDateStr(plan.createdAt),
    });
    if (decision.action === 'none') return decision;

    const profile = await this.users.getProfile(userId);
    const {
      plan: content,
      adjustments,
      warnings,
    } = applyPlanSafety(adaptPlan(plan.content, decision.changes), toSafetyProfile(profile));
    await this.plansService.createVersion(userId, {
      content,
      durationWeeks: plan.durationWeeks,
      startDate: plan.startDate,
      endDate: plan.endDate,
      origin: 'adaptive',
      reason: decision.reason,
      safetyAdjustments: [...decision.codes, ...adjustments],
      warnings,
      parentPlanId: plan._id,
      physiqueAnalysisId: plan.physiqueAnalysisId,
      promptVersion: plan.promptVersion,
    });
    return decision;
  }
}
