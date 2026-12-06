import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CompletionKind = 'workout' | 'diet';

/** "Done today" ticks. */
@Schema({ timestamps: true, collection: 'plancompletions' })
export class PlanCompletion {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Plan', required: true })
  planId: Types.ObjectId;

  @Prop({ type: String, required: true })
  date: string;

  @Prop({ type: String, enum: ['workout', 'diet'], required: true })
  kind: CompletionKind;
}

export type PlanCompletionDocument = HydratedDocument<PlanCompletion>;
export const PlanCompletionSchema = SchemaFactory.createForClass(PlanCompletion);
PlanCompletionSchema.index({ userId: 1, date: 1, kind: 1 }, { unique: true });
