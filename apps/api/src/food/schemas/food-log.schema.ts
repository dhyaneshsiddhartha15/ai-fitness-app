import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type MealType = (typeof MEALS)[number];
export type FoodSource = 'photo' | 'barcode' | 'manual';

export interface FoodItem {
  name: string;
  quantity: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

@Schema({ timestamps: true, collection: 'foodlogs' })
export class FoodLog {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true })
  date: string;

  @Prop({ type: String, enum: MEALS, required: true })
  meal: MealType;

  @Prop({ type: String, enum: ['photo', 'barcode', 'manual'], required: true })
  source: FoodSource;

  @Prop({
    type: [
      {
        name: String,
        quantity: String,
        calories: Number,
        proteinG: Number,
        carbsG: Number,
        fatG: Number,
        _id: false,
      },
    ],
    default: [],
  })
  items: FoodItem[];

  @Prop({ type: Number, default: 0 })
  calories: number;

  @Prop({ type: Number, default: 0 })
  proteinG: number;

  @Prop({ type: Number, default: 0 })
  carbsG: number;

  @Prop({ type: Number, default: 0 })
  fatG: number;

  /** AI note or user note (editable). */
  @Prop({ type: String, default: '', maxlength: 1000 })
  note: string;

  @Prop({ type: Types.ObjectId, ref: 'Photo', default: null })
  photoId: Types.ObjectId | null;

  @Prop({ type: String, default: null })
  barcode: string | null;

  createdAt: Date;
  updatedAt: Date;
}

export type FoodLogDocument = HydratedDocument<FoodLog>;
export const FoodLogSchema = SchemaFactory.createForClass(FoodLog);
FoodLogSchema.index({ userId: 1, date: -1 });
