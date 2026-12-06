import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

/**
 * Reminder preferences. Notifications themselves are scheduled locally on the device;
 * the server stores preferences so they survive reinstall / new device.
 */
@Schema({ timestamps: true, collection: 'reminders' })
export class Reminder {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  @Prop({ type: Boolean, default: true })
  enabled: boolean;

  @Prop({ type: String, default: '07:00' })
  workoutTime: string;

  @Prop({ type: [String], default: ['08:30', '13:30', '20:00'] })
  mealTimes: string[];

  @Prop({ type: Boolean, default: true })
  waterEnabled: boolean;

  @Prop({ type: Number, default: 120, min: 30, max: 480 })
  waterIntervalMin: number;

  @Prop({ type: String, default: '09:00' })
  waterStart: string;

  @Prop({ type: String, default: '21:00' })
  waterEnd: string;

  @Prop({ type: Boolean, default: true })
  weighInEnabled: boolean;

  /** ISO weekday 1-7 for the weekly weigh-in reminder. */
  @Prop({ type: Number, default: 1, min: 1, max: 7 })
  weighInDay: number;

  @Prop({ type: String, default: '07:30' })
  weighInTime: string;
}
export type ReminderDocument = HydratedDocument<Reminder>;
export const ReminderSchema = SchemaFactory.createForClass(Reminder);
