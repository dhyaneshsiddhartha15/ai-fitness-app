import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export interface LoggedSet {
  reps: number;
  weightKg: number;
}

/** One exercise performed in one session. */
@Schema({ timestamps: true, collection: 'workoutlogs' })
export class WorkoutLog {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true })
  date: string;

  @Prop({ type: Types.ObjectId, ref: 'Plan', default: null })
  planId: Types.ObjectId | null;

  @Prop({ type: String, required: true, trim: true })
  exerciseName: string;

  /** Lower-cased name used for history lookups. */
  @Prop({ type: String, required: true })
  exerciseKey: string;

  @Prop({ required: true, min: 1, max: 30 })
  targetReps: number;

  @Prop({ required: true, min: 1, max: 8 })
  targetSets: number;

  @Prop({ type: [{ reps: Number, weightKg: Number, _id: false }], default: [] })
  sets: LoggedSet[];

  /** Weight used for this session (the working weight). */
  @Prop({ type: Number, default: 0 })
  workingWeightKg: number;

  /** true when every target set reached the target reps. */
  @Prop({ type: Boolean, default: false })
  hitAllTargets: boolean;

  createdAt: Date;
  updatedAt: Date;
}

export type WorkoutLogDocument = HydratedDocument<WorkoutLog>;
export const WorkoutLogSchema = SchemaFactory.createForClass(WorkoutLog);
WorkoutLogSchema.index({ userId: 1, date: -1 });
WorkoutLogSchema.index({ userId: 1, exerciseKey: 1, date: -1 });
