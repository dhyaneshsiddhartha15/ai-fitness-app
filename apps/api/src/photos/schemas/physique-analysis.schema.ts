import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import type { PhysiqueAi } from '../../ai/schemas';

@Schema({ timestamps: true, collection: 'physiqueanalyses' })
export class PhysiqueAnalysis {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Photo', required: true })
  currentPhotoId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Photo', required: true })
  dreamPhotoId: Types.ObjectId;

  @Prop({ type: Object, required: true })
  result: PhysiqueAi;

  @Prop({ type: String, required: true })
  promptVersion: string;

  createdAt: Date;
  updatedAt: Date;
}

export type PhysiqueAnalysisDocument = HydratedDocument<PhysiqueAnalysis>;
export const PhysiqueAnalysisSchema = SchemaFactory.createForClass(PhysiqueAnalysis);
PhysiqueAnalysisSchema.index({ userId: 1, createdAt: -1 });
