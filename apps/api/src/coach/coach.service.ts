import type Anthropic from '@anthropic-ai/sdk';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AiService } from '../ai/ai.service';
import { mockCoachReply } from '../ai/mock-data';
import { coachSystemPrompt } from '../ai/prompts/coach.v1';
import { DashboardService } from '../dashboard/dashboard.service';
import { PlansService } from '../plans/plans.service';
import { healthFlags, scrubText } from '../safety/safety';
import { UsersService } from '../users/users.service';
import { CoachMessage } from './schemas/coach-message.schema';

export const MAX_HISTORY = 20;

@Injectable()
export class CoachService {
  constructor(
    @InjectModel(CoachMessage.name) private readonly messages: Model<CoachMessage>,
    private readonly ai: AiService,
    private readonly users: UsersService,
    private readonly plans: PlansService,
    private readonly dashboard: DashboardService,
  ) {}

  async history(userId: string) {
    const docs = await this.messages
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1, _id: -1 })
      .limit(MAX_HISTORY)
      .lean();
    return docs
      .reverse()
      .map((m) => ({
        id: String(m._id),
        role: m.role,
        content: m.content,
        createdAt: m.createdAt,
      }));
  }

  /** Memory = profile + current plan + last 7 days of stats + last 20 messages. */
  private async context(userId: string): Promise<string> {
    const [profile, plan, week] = await Promise.all([
      this.users.getProfile(userId),
      this.plans.active(userId),
      this.dashboard.overview(userId, 'week'),
    ]);
    const flags = healthFlags(profile);
    return JSON.stringify({
      profile: {
        age: profile.age,
        gender: profile.gender,
        heightCm: profile.heightCm,
        weightKg: profile.weightKg,
        targetWeightKg: profile.targetWeightKg,
        level: profile.level,
        goal: profile.goal,
        dietType: profile.dietType,
        mode: profile.mode,
        equipment: profile.equipment,
        injuries: profile.injuries,
        needsDoctor: flags.needsDoctor,
      },
      plan: plan
        ? {
            title: plan.content.title,
            version: plan.version,
            workoutDaysPerWeek: plan.content.workoutDaysPerWeek,
            days: plan.content.weekTemplate.map((d) => ({
              dayOfWeek: d.dayOfWeek,
              focus: d.focus,
            })),
            calories: plan.content.diet.calories,
            proteinG: plan.content.diet.proteinG,
            latestChangeReason: plan.reason?.en ?? null,
          }
        : null,
      last7Days: {
        avgCalories: week.nutrition.avgCalories,
        avgProtein: week.nutrition.avgProtein,
        workoutsDone: week.workouts.completed,
        workoutsPlanned: week.workouts.planned,
        weightChangeKg: week.weight.change,
        avgWaterMl: week.water.avgMl,
        avgSleepHours: week.sleep.avgHours,
        streakDays: week.streaks.current,
      },
    });
  }

  async send(userId: string, content: string) {
    const uid = new Types.ObjectId(userId);
    const [lang, ctx, past] = await Promise.all([
      this.users.getLanguage(userId),
      this.context(userId),
      this.history(userId),
    ]);
    // Keep the most recent MAX_HISTORY - 1 previous messages plus the new one.
    const prior = past.slice(-(MAX_HISTORY - 1));
    while (prior.length && prior[0].role !== 'user') prior.shift();
    const messages: Anthropic.MessageParam[] = [
      ...prior.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content },
    ];
    const reply = await this.ai.generateText({
      userId,
      tier: 'fast',
      system: coachSystemPrompt(lang, ctx),
      messages,
      mock: () => mockCoachReply(content, lang),
      maxTokens: 800,
    });
    const clean = scrubText(reply).text || reply;
    await this.messages.create({ userId: uid, role: 'user', content });
    const saved = await this.messages.create({
      userId: uid,
      role: 'assistant',
      content: clean.slice(0, 4000),
    });
    await this.prune(uid);
    return {
      id: String(saved._id),
      role: 'assistant' as const,
      content: saved.content,
      createdAt: saved.createdAt,
    };
  }

  private async prune(uid: Types.ObjectId): Promise<void> {
    const keep = await this.messages
      .find({ userId: uid })
      .sort({ createdAt: -1, _id: -1 })
      .limit(MAX_HISTORY)
      .select('_id')
      .lean();
    await this.messages.deleteMany({ userId: uid, _id: { $nin: keep.map((k) => k._id) } });
  }

  async clear(userId: string): Promise<void> {
    await this.messages.deleteMany({ userId: new Types.ObjectId(userId) });
  }
}
