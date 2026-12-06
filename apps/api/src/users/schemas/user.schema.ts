import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type Language = 'en' | 'hi';

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true, select: false })
  passwordHash: string;

  @Prop({ type: String, enum: ['en', 'hi'], default: 'en' })
  language: Language;

  @Prop({ type: String, default: '' })
  name: string;

  /** Per-user daily AI cap bookkeeping. */
  @Prop({ type: String, default: '' })
  aiCallsDate: string;

  @Prop({ type: Number, default: 0 })
  aiCallsCount: number;

  @Prop({ type: String, select: false, default: null })
  passwordResetHash: string | null;

  @Prop({ type: Date, select: false, default: null })
  passwordResetExpires: Date | null;

  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
