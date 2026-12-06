import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AiService } from '../ai/ai.service';
import { mockPhysique, mockProgress } from '../ai/mock-data';
import {
  PHYSIQUE_PROMPT_VERSION,
  physiqueSystemPrompt,
  physiqueUserPrompt,
} from '../ai/prompts/physique.v1';
import {
  PROGRESS_PROMPT_VERSION,
  progressSystemPrompt,
  progressUserPrompt,
} from '../ai/prompts/progress.v1';
import { PhysiqueAiSchema, ProgressCompareAiSchema } from '../ai/schemas';
import type { PhysiqueAi } from '../ai/schemas';
import { diffDays, todayStr } from '../common/utils/date';
import { Milestone } from '../dashboard/schemas/dashboard.schemas';
import { applyPhysiqueSafety, scrubText } from '../safety/safety';
import { mediaTypeFor, StorageService } from '../storage/storage.service';
import { UsersService } from '../users/users.service';
import type { PhotoView } from './dto/photo.dto';
import { PhysiqueAnalysis } from './schemas/physique-analysis.schema';
import { Photo, PHOTO_FOLDER } from './schemas/photo.schema';
import type { PhotoDocument, PhotoKind } from './schemas/photo.schema';

export const MIN_PROGRESS_INTERVAL_DAYS = 14;

export function toPhotoView(p: PhotoDocument | (Photo & { _id: Types.ObjectId })): PhotoView {
  return {
    id: String(p._id),
    kind: p.kind,
    takenOn: p.takenOn,
    width: p.width,
    height: p.height,
    analysis: p.analysis ?? null,
    comparedToPhotoId: p.comparedToPhotoId ? String(p.comparedToPhotoId) : null,
  };
}

@Injectable()
export class PhotosService {
  constructor(
    @InjectModel(Photo.name) private readonly photos: Model<Photo>,
    @InjectModel(PhysiqueAnalysis.name) private readonly analyses: Model<PhysiqueAnalysis>,
    @InjectModel(Milestone.name) private readonly milestones: Model<Milestone>,
    private readonly storage: StorageService,
    private readonly ai: AiService,
    private readonly users: UsersService,
  ) {}

  async upload(
    userId: string,
    kind: PhotoKind,
    file: Express.Multer.File,
    date = todayStr(),
  ): Promise<PhotoDocument> {
    const folder = `fitdream/${userId}/${PHOTO_FOLDER[kind]}`;
    const stored = await this.storage.upload(file.buffer, folder);
    return this.photos.create({
      userId: new Types.ObjectId(userId),
      kind,
      takenOn: date,
      ...stored,
    });
  }

  /** Ownership check: returns 404 (not 403) so other users' photo ids are not revealed. */
  async getOwned(userId: string, photoId: string): Promise<PhotoDocument> {
    if (!Types.ObjectId.isValid(photoId)) throw new NotFoundException('Photo not found');
    const p = await this.photos.findOne({ _id: photoId, userId: new Types.ObjectId(userId) });
    if (!p) throw new NotFoundException('Photo not found');
    return p;
  }

  async list(userId: string, kind?: PhotoKind): Promise<PhotoView[]> {
    const filter: Record<string, unknown> = { userId: new Types.ObjectId(userId) };
    if (kind) filter.kind = kind;
    const docs = await this.photos.find(filter).sort({ takenOn: -1, createdAt: -1 }).limit(200);
    return docs.map(toPhotoView);
  }

  async signedUrl(userId: string, photoId: string): Promise<{ url: string; expiresAt: number }> {
    const p = await this.getOwned(userId, photoId);
    return this.storage.signedUrl(p.publicId, p.format);
  }

  async remove(userId: string, photoId: string): Promise<void> {
    const p = await this.getOwned(userId, photoId);
    await this.storage.deleteMany([p.publicId]);
    await p.deleteOne();
  }

  private async bytesOf(
    p: PhotoDocument,
  ): Promise<{ data: Buffer; mediaType: ReturnType<typeof mediaTypeFor> }> {
    return {
      data: await this.storage.read(p.publicId, p.format),
      mediaType: mediaTypeFor(p.format),
    };
  }

  async analyzePhysique(userId: string, currentPhotoId: string, dreamPhotoId: string) {
    const [current, dream] = await Promise.all([
      this.getOwned(userId, currentPhotoId),
      this.getOwned(userId, dreamPhotoId),
    ]);
    if (current.kind !== 'physique_current' || dream.kind !== 'physique_dream')
      throw new BadRequestException('Use a current physique photo and a dream physique photo');
    const [profile, lang] = await Promise.all([
      this.users.getProfile(userId),
      this.users.getLanguage(userId),
    ]);
    const raw = await this.ai.generateJson<PhysiqueAi>({
      userId,
      tier: 'plan',
      system: physiqueSystemPrompt(lang),
      text: physiqueUserPrompt(profile),
      images: this.ai.isMock ? [] : [await this.bytesOf(current), await this.bytesOf(dream)],
      schema: PhysiqueAiSchema,
      mock: () => mockPhysique(profile, lang),
      maxTokens: 8_000,
    });
    const { result, adjustments } = applyPhysiqueSafety(raw);
    const doc = await this.analyses.create({
      userId: new Types.ObjectId(userId),
      currentPhotoId: current._id,
      dreamPhotoId: dream._id,
      result,
      promptVersion: PHYSIQUE_PROMPT_VERSION,
    });
    return {
      id: String(doc._id),
      result,
      safetyAdjustments: adjustments,
      createdAt: doc.createdAt,
    };
  }

  async latestPhysique(userId: string) {
    const doc = await this.analyses
      .findOne({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      result: doc.result,
      currentPhotoId: String(doc.currentPhotoId),
      dreamPhotoId: String(doc.dreamPhotoId),
      createdAt: doc.createdAt,
    };
  }

  /** Uploads a progress photo and compares it with the previous one using AI. */
  async addProgress(userId: string, file: Express.Multer.File, date = todayStr(), force = false) {
    const uid = new Types.ObjectId(userId);
    const previous = await this.photos
      .findOne({ userId: uid, kind: 'progress' })
      .sort({ takenOn: -1 });
    if (previous && !force) {
      const days = diffDays(date, previous.takenOn);
      if (days < MIN_PROGRESS_INTERVAL_DAYS)
        throw new BadRequestException({
          message: `Progress photos work best every 2-4 weeks. Your last one was ${days} days ago.`,
          code: 'PROGRESS_TOO_SOON',
          daysSinceLast: days,
        });
    }
    const photo = await this.upload(userId, 'progress', file, date);
    if (!previous) {
      await this.milestones.updateOne(
        { userId: uid, type: 'first_progress_photo' },
        { $setOnInsert: { userId: uid, type: 'first_progress_photo', achievedAt: new Date() } },
        { upsert: true },
      );
      return { photo: toPhotoView(photo), comparison: null };
    }
    const [profile, lang] = await Promise.all([
      this.users.getProfile(userId),
      this.users.getLanguage(userId),
    ]);
    const days = Math.max(1, diffDays(date, previous.takenOn));
    const comparison = await this.ai.generateJson({
      userId,
      tier: 'fast',
      system: progressSystemPrompt(lang),
      text: progressUserPrompt(days, profile.goal),
      images: this.ai.isMock
        ? []
        : [
            await this.bytesOf(previous),
            { data: file.buffer, mediaType: mediaTypeFor(photo.format) },
          ],
      schema: ProgressCompareAiSchema,
      mock: () => mockProgress(days, lang),
    });
    const safe = {
      ...comparison,
      feedback: scrubText(comparison.feedback).text || comparison.encouragement,
      visibleChanges: comparison.visibleChanges.filter((c) => scrubText(c).removed === 0),
      promptVersion: PROGRESS_PROMPT_VERSION,
      daysBetween: days,
    };
    photo.analysis = safe;
    photo.comparedToPhotoId = previous._id;
    await photo.save();
    return { photo: toPhotoView(photo), comparison: safe };
  }
}
