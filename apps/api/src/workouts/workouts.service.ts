import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { addDays, todayStr } from '../common/utils/date';
import { Milestone } from '../dashboard/schemas/dashboard.schemas';
import type { MilestoneType } from '../dashboard/schemas/dashboard.schemas';
import { Plan } from '../plans/schemas/plan.schema';
import type { LogWorkoutDto } from './dto/workout.dto';
import { hitAllTargets, suggestNext, workingWeight } from './overload';
import type { OverloadSuggestion } from './overload';
import { WorkoutLog } from './schemas/workout-log.schema';

export const exerciseKey = (name: string): string => name.trim().toLowerCase().replace(/\s+/g, ' ');

@Injectable()
export class WorkoutsService {
  constructor(
    @InjectModel(WorkoutLog.name) private readonly logs: Model<WorkoutLog>,
    @InjectModel(Plan.name) private readonly plans: Model<Plan>,
    @InjectModel(Milestone.name) private readonly milestones: Model<Milestone>,
  ) {}

  /** One log per exercise per day (re-logging replaces it). Returns the next-session suggestion. */
  async log(userId: string, dto: LogWorkoutDto) {
    const uid = new Types.ObjectId(userId);
    const date = dto.date ?? todayStr();
    const key = exerciseKey(dto.exerciseName);
    const plan = await this.plans.findOne({ userId: uid, status: 'active' }).select('_id').lean();
    const doc = await this.logs.findOneAndUpdate(
      { userId: uid, date, exerciseKey: key },
      {
        $set: {
          exerciseName: dto.exerciseName.trim(),
          targetReps: dto.targetReps,
          targetSets: dto.targetSets,
          sets: dto.sets,
          workingWeightKg: workingWeight(dto.sets, dto.targetReps),
          hitAllTargets: hitAllTargets(dto.sets, dto.targetSets, dto.targetReps),
          planId: plan?._id ?? null,
        },
        $setOnInsert: { userId: uid, date, exerciseKey: key },
      },
      { upsert: true, new: true, runValidators: true },
    );
    const newMilestones = await this.checkMilestones(uid);
    return {
      log: doc.toObject(),
      next: await this.nextFor(userId, dto.exerciseName),
      newMilestones,
    };
  }

  async list(userId: string, from?: string, to?: string) {
    const end = to ?? todayStr();
    const start = from ?? addDays(end, -27);
    return this.logs
      .find({ userId: new Types.ObjectId(userId), date: { $gte: start, $lte: end } })
      .sort({ date: -1, createdAt: 1 })
      .lean();
  }

  async nextFor(
    userId: string,
    exerciseName: string,
  ): Promise<OverloadSuggestion & { exercise: string }> {
    const history = await this.logs
      .find({ userId: new Types.ObjectId(userId), exerciseKey: exerciseKey(exerciseName) })
      .sort({ date: -1 })
      .limit(2)
      .select('workingWeightKg hitAllTargets')
      .lean();
    return { exercise: exerciseName, ...suggestNext(history) };
  }

  async nextWeights(userId: string, names: string[]) {
    const unique = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean))).slice(0, 30);
    return Promise.all(unique.map((n) => this.nextFor(userId, n)));
  }

  private async checkMilestones(uid: Types.ObjectId): Promise<MilestoneType[]> {
    const days = await this.logs.distinct('date', { userId: uid });
    const earned: MilestoneType[] = [];
    if (days.length >= 1) earned.push('first_workout');
    if (days.length >= 10) earned.push('workouts_10');
    if (days.length >= 50) earned.push('workouts_50');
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
}
