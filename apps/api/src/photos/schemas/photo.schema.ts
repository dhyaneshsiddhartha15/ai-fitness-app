import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export const PHOTO_KINDS = ['physique_current', 'physique_dream', 'meal', 'progress'] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];

/** Storage sub-folder for each kind: fitdream/{userId}/{physique|meals|progress}/ */
export const PHOTO_FOLDER: Record<PhotoKind, 'physique' | 'meals' | 'progress'> = {
  physique_current: 'physique',
  physique_dream: 'physique',
  meal: 'meals',
  progress: 'progress',
};

@Schema({ timestamps: true, collection: 'photos' })
export class Photo {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, enum: PHOTO_KINDS, required: true })
  kind: PhotoKind;

  /** Storage public_id only. Never a public URL. */
  @Prop({ required: true, unique: true })
  publicId: string;

  @Prop({ type: String, default: 'jpg' })
  format: string;

  @Prop({ type: Number, default: 0 })
  bytes: number;

  @Prop({ type: Number, default: 0 })
  width: number;

  @Prop({ type: Number, default: 0 })
  height: number;

  @Prop({ type: String, required: true })
  takenOn: string;

  /** AI analysis attached to this photo (e.g. progress comparison). */
  @Prop({ type: Object, default: null })
  analysis: Record<string, unknown> | null;

  @Prop({ type: Types.ObjectId, ref: 'Photo', default: null })
  comparedToPhotoId: Types.ObjectId | null;

  createdAt: Date;
  updatedAt: Date;
}

export type PhotoDocument = HydratedDocument<Photo>;
export const PhotoSchema = SchemaFactory.createForClass(Photo);
PhotoSchema.index({ userId: 1, kind: 1, takenOn: -1 });
