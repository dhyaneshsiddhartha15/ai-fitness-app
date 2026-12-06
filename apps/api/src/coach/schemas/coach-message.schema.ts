import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

@Schema({ timestamps: true, collection: 'coachmessages' })
export class CoachMessage {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, enum: ['user', 'assistant'], required: true })
  role: 'user' | 'assistant';

  @Prop({ type: String, required: true, maxlength: 4000 })
  content: string;

  createdAt: Date;
}
export type CoachMessageDocument = HydratedDocument<CoachMessage>;
export const CoachMessageSchema = SchemaFactory.createForClass(CoachMessage);
CoachMessageSchema.index({ userId: 1, createdAt: -1 });
