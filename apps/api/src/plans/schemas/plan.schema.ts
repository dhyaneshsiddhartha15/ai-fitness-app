import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import type { PlanAi } from '../../ai/schemas';

export type PlanStatus = 'active' | 'archived';
export type PlanOrigin = 'generated' | 'adaptive' | 'regenerated';

export interface PlanReason {
  en: string;
  hi: string;
}

/**
 * One plan version. Every adaptive change creates a new document with version+1 and the
 * previous one is archived, so the full history is kept.
 */
@Schema({ timestamps: true, collection: 'plans' })
export class Plan {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true, min: 1 })
  version: number;

  @Prop({ type: String, enum: ['active', 'archived'], default: 'active' })
  status: PlanStatus;

  @Prop({ type: String, enum: ['generated', 'adaptive', 'regenerated'], default: 'generated' })
  origin: PlanOrigin;

  @Prop({ required: true, min: 4, max: 52 })
  durationWeeks: number;

  @Prop({ type: String, required: true })
  startDate: string;

  @Prop({ type: String, required: true })
  endDate: string;

  /** Validated (zod) and safety-clamped AI plan content. */
  @Prop({ type: Object, required: true })
  content: PlanAi;

  /** Plain-language reason this version exists, in both languages. */
  @Prop({ type: Object, default: null })
  reason: PlanReason | null;

  /** Safety adjustments applied in code after the AI responded. */
  @Prop({ type: [String], default: [] })
  safetyAdjustments: string[];

  @Prop({ type: [String], default: [] })
  warnings: string[];

  @Prop({ type: Types.ObjectId, ref: 'Plan', default: null })
  parentPlanId: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'PhysiqueAnalysis', default: null })
  physiqueAnalysisId: Types.ObjectId | null;

  @Prop({ type: String, required: true })
  promptVersion: string;

  createdAt: Date;
  updatedAt: Date;
}

export type PlanDocument = HydratedDocument<Plan>;
export const PlanSchema = SchemaFactory.createForClass(Plan);
PlanSchema.index({ userId: 1, version: -1 }, { unique: true });
PlanSchema.index({ userId: 1, status: 1 });
