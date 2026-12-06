import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

@Schema({ timestamps: true, collection: 'weeklysummaries' })
export class WeeklySummary {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  /** Monday of the summarised week. */
  @Prop({ type: String, required: true })
  weekStart: string;

  /** Snapshot of the aggregation results the summary was written from. */
  @Prop({ type: Object, required: true })
  stats: Record<string, unknown>;

  @Prop({ type: String, required: true })
  text: string;

  @Prop({ type: String, enum: ['en', 'hi'], default: 'en' })
  language: 'en' | 'hi';

  createdAt: Date;
}
export type WeeklySummaryDocument = HydratedDocument<WeeklySummary>;
export const WeeklySummarySchema = SchemaFactory.createForClass(WeeklySummary);
WeeklySummarySchema.index({ userId: 1, weekStart: -1 }, { unique: true });

export const MILESTONE_TYPES = [
  'first_workout',
  'streak_7',
  'streak_30',
  'workouts_10',
  'workouts_50',
  'weight_goal_halfway',
  'weight_goal_reached',
  'first_progress_photo',
] as const;
export type MilestoneType = (typeof MILESTONE_TYPES)[number];

@Schema({ timestamps: true, collection: 'milestones' })
export class Milestone {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, enum: MILESTONE_TYPES, required: true })
  type: MilestoneType;

  @Prop({ type: Date, default: () => new Date() })
  achievedAt: Date;

  @Prop({ type: Boolean, default: false })
  seen: boolean;
}
export type MilestoneDocument = HydratedDocument<Milestone>;
export const MilestoneSchema = SchemaFactory.createForClass(Milestone);
MilestoneSchema.index({ userId: 1, type: 1 }, { unique: true });
