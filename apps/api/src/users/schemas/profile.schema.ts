import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export const GENDERS = ['male', 'female', 'other'] as const;
export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export const DIET_TYPES = ['veg', 'non_veg', 'eggetarian'] as const;
export const GOALS = ['lose_fat', 'build_muscle', 'recomp', 'strength', 'general_fitness'] as const;
export const MODES = ['home', 'gym'] as const;
/** Conditions that trigger a "consult your doctor first" warning and conservative plans. */
export const SERIOUS_CONDITIONS = [
  'heart_disease',
  'diabetes',
  'pregnancy',
  'eating_disorder',
] as const;
export const CONDITIONS = [
  ...SERIOUS_CONDITIONS,
  'high_blood_pressure',
  'asthma',
  'thyroid',
  'pcos',
  'back_pain',
  'knee_pain',
  'shoulder_pain',
] as const;
export const EQUIPMENT = [
  'bodyweight',
  'dumbbells',
  'barbell',
  'kettlebell',
  'resistance_bands',
  'pullup_bar',
  'bench',
  'cable_machine',
  'leg_press',
  'smith_machine',
  'treadmill',
  'stationary_bike',
  'yoga_mat',
] as const;

export type Gender = (typeof GENDERS)[number];
export type Level = (typeof LEVELS)[number];
export type DietType = (typeof DIET_TYPES)[number];
export type Goal = (typeof GOALS)[number];
export type Mode = (typeof MODES)[number];
export type Condition = (typeof CONDITIONS)[number];
export type Equipment = (typeof EQUIPMENT)[number];

@Schema({ timestamps: true, collection: 'profiles' })
export class Profile {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  @Prop({ required: true, min: 13, max: 100 })
  age: number;

  @Prop({ type: String, enum: GENDERS, required: true })
  gender: Gender;

  @Prop({ required: true, min: 100, max: 250 })
  heightCm: number;

  @Prop({ required: true, min: 30, max: 300 })
  weightKg: number;

  @Prop({ type: Number, min: 30, max: 300, default: null })
  targetWeightKg: number | null;

  @Prop({ type: String, enum: LEVELS, required: true })
  level: Level;

  @Prop({ type: String, enum: DIET_TYPES, required: true })
  dietType: DietType;

  @Prop({ type: [String], enum: CONDITIONS, default: [] })
  conditions: Condition[];

  @Prop({ type: String, default: '', maxlength: 500 })
  injuries: string;

  @Prop({ type: String, enum: GOALS, required: true })
  goal: Goal;

  @Prop({ type: String, enum: MODES, required: true })
  mode: Mode;

  @Prop({ type: [String], enum: EQUIPMENT, default: ['bodyweight'] })
  equipment: Equipment[];

  @Prop({ type: Date, required: true })
  disclaimerAcceptedAt: Date;

  createdAt: Date;
  updatedAt: Date;
}

export type ProfileDocument = HydratedDocument<Profile>;
export const ProfileSchema = SchemaFactory.createForClass(Profile);
