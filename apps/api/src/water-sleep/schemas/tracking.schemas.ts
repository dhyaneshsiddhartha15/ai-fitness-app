import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

/** Each water entry is one drink; daily totals are aggregated. */
@Schema({ timestamps: true, collection: 'waterlogs' })
export class WaterLog {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true })
  date: string;

  @Prop({ required: true, min: 1, max: 5000 })
  ml: number;
}
export type WaterLogDocument = HydratedDocument<WaterLog>;
export const WaterLogSchema = SchemaFactory.createForClass(WaterLog);
WaterLogSchema.index({ userId: 1, date: -1 });

/** One sleep entry per night (date = the day you woke up). */
@Schema({ timestamps: true, collection: 'sleeplogs' })
export class SleepLog {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true })
  date: string;

  @Prop({ required: true, min: 0, max: 24 })
  hours: number;

  @Prop({ type: Number, min: 1, max: 5, default: 3 })
  quality: number;
}
export type SleepLogDocument = HydratedDocument<SleepLog>;
export const SleepLogSchema = SchemaFactory.createForClass(SleepLog);
SleepLogSchema.index({ userId: 1, date: -1 }, { unique: true });

/** Body weight + optional measurements, one per day. */
@Schema({ timestamps: true, collection: 'weightlogs' })
export class WeightLog {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true })
  date: string;

  @Prop({ required: true, min: 30, max: 300 })
  weightKg: number;

  @Prop({ type: Number, min: 30, max: 250, default: null })
  waistCm: number | null;

  @Prop({ type: Number, min: 40, max: 250, default: null })
  chestCm: number | null;

  @Prop({ type: Number, min: 10, max: 80, default: null })
  armCm: number | null;
}
export type WeightLogDocument = HydratedDocument<WeightLog>;
export const WeightLogSchema = SchemaFactory.createForClass(WeightLog);
WeightLogSchema.index({ userId: 1, date: -1 }, { unique: true });
