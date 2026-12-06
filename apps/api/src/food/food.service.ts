import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AiService } from '../ai/ai.service';
import { mockFoodPhoto } from '../ai/mock-data';
import { FOOD_PROMPT_VERSION, foodSystemPrompt, foodUserPrompt } from '../ai/prompts/food-photo.v1';
import { FoodPhotoAiSchema } from '../ai/schemas';
import { addDays, todayStr } from '../common/utils/date';
import { PhotosService } from '../photos/photos.service';
import { Plan } from '../plans/schemas/plan.schema';
import { estimateTdee, scrubText } from '../safety/safety';
import { mediaTypeFor } from '../storage/storage.service';
import { UsersService } from '../users/users.service';
import type { CreateFoodLogDto, UpdateFoodLogDto } from './dto/food.dto';
import { FoodLog } from './schemas/food-log.schema';
import type { FoodItem } from './schemas/food-log.schema';

export interface Targets {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

function normalizeItems(items: CreateFoodLogDto['items']): FoodItem[] {
  return items.map((i) => ({
    name: i.name.trim(),
    quantity: i.quantity.trim(),
    calories: Math.round(i.calories),
    proteinG: Math.round(i.proteinG * 10) / 10,
    carbsG: Math.round((i.carbsG ?? 0) * 10) / 10,
    fatG: Math.round((i.fatG ?? 0) * 10) / 10,
  }));
}

function totals(items: FoodItem[]) {
  const sum = (k: 'calories' | 'proteinG' | 'carbsG' | 'fatG') =>
    Math.round(items.reduce((s, i) => s + i[k], 0) * 10) / 10;
  return {
    calories: sum('calories'),
    proteinG: sum('proteinG'),
    carbsG: sum('carbsG'),
    fatG: sum('fatG'),
  };
}

@Injectable()
export class FoodService {
  constructor(
    @InjectModel(FoodLog.name) private readonly logs: Model<FoodLog>,
    @InjectModel(Plan.name) private readonly plans: Model<Plan>,
    private readonly ai: AiService,
    private readonly photos: PhotosService,
    private readonly users: UsersService,
  ) {}

  /** Daily targets from the active plan (fallback: estimate from profile). */
  async targets(userId: string): Promise<Targets> {
    const plan = await this.plans
      .findOne({ userId: new Types.ObjectId(userId), status: 'active' })
      .select('content.diet')
      .lean();
    if (plan) {
      const d = plan.content.diet;
      return { calories: d.calories, proteinG: d.proteinG, carbsG: d.carbsG, fatG: d.fatG };
    }
    const profile = await this.users.findProfile(userId);
    if (!profile) return { calories: 2000, proteinG: 100, carbsG: 230, fatG: 60 };
    const calories = estimateTdee(profile);
    const proteinG = Math.round(profile.weightKg * 1.6);
    const fatG = Math.round((calories * 0.25) / 9);
    return {
      calories,
      proteinG,
      fatG,
      carbsG: Math.round((calories - proteinG * 4 - fatG * 9) / 4),
    };
  }

  /** Uploads the meal photo (private) and asks the AI for items. Not saved as a log until confirmed. */
  async analyzePhoto(userId: string, file: Express.Multer.File, date = todayStr()) {
    const [photo, profile, lang] = await Promise.all([
      this.photos.upload(userId, 'meal', file, date),
      this.users.getProfile(userId),
      this.users.getLanguage(userId),
    ]);
    const result = await this.ai.generateJson({
      userId,
      tier: 'fast',
      system: foodSystemPrompt(lang),
      text: foodUserPrompt(profile.dietType),
      images: this.ai.isMock ? [] : [{ data: file.buffer, mediaType: mediaTypeFor(photo.format) }],
      schema: FoodPhotoAiSchema,
      mock: () => mockFoodPhoto(profile.dietType, lang),
    });
    const note = scrubText(result.note).text || '';
    photo.analysis = { ...result, note, promptVersion: FOOD_PROMPT_VERSION };
    await photo.save();
    return {
      photoId: String(photo._id),
      ...result,
      note,
      totals: totals(normalizeItems(result.items)),
    };
  }

  async create(userId: string, dto: CreateFoodLogDto) {
    if (dto.photoId) await this.photos.getOwned(userId, dto.photoId);
    const items = normalizeItems(dto.items);
    const doc = await this.logs.create({
      userId: new Types.ObjectId(userId),
      date: dto.date ?? todayStr(),
      meal: dto.meal,
      source: dto.source,
      items,
      ...totals(items),
      note: dto.note ?? '',
      photoId: dto.photoId ? new Types.ObjectId(dto.photoId) : null,
      barcode: dto.barcode ?? null,
    });
    return doc.toObject();
  }

  private async owned(userId: string, id: string) {
    const doc = await this.logs.findOne({ _id: id, userId: new Types.ObjectId(userId) });
    if (!doc) throw new NotFoundException('Food log not found');
    return doc;
  }

  async update(userId: string, id: string, dto: UpdateFoodLogDto) {
    const doc = await this.owned(userId, id);
    if (dto.meal) doc.meal = dto.meal;
    if (dto.note !== undefined) doc.note = dto.note;
    if (dto.items) {
      doc.items = normalizeItems(dto.items);
      Object.assign(doc, totals(doc.items));
    }
    await doc.save();
    return doc.toObject();
  }

  async remove(userId: string, id: string): Promise<void> {
    const doc = await this.owned(userId, id);
    await doc.deleteOne();
  }

  /** One day: all meals (with short-lived photo URLs), totals vs target. */
  async day(userId: string, date = todayStr()) {
    const uid = new Types.ObjectId(userId);
    const [logs, target] = await Promise.all([
      this.logs.find({ userId: uid, date }).sort({ createdAt: 1 }).lean(),
      this.targets(userId),
    ]);
    const withPhotos = await Promise.all(
      logs.map(async (l) => {
        let photoUrl: string | null = null;
        if (l.photoId) {
          try {
            photoUrl = (await this.photos.signedUrl(userId, String(l.photoId))).url;
          } catch {
            photoUrl = null;
          }
        }
        return { ...l, id: String(l._id), photoUrl };
      }),
    );
    const [agg] = await this.logs.aggregate<{
      calories: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
    }>([
      { $match: { userId: uid, date } },
      {
        $group: {
          _id: null,
          calories: { $sum: '$calories' },
          proteinG: { $sum: '$proteinG' },
          carbsG: { $sum: '$carbsG' },
          fatG: { $sum: '$fatG' },
        },
      },
    ]);
    const total = {
      calories: Math.round(agg?.calories ?? 0),
      proteinG: Math.round(agg?.proteinG ?? 0),
      carbsG: Math.round(agg?.carbsG ?? 0),
      fatG: Math.round(agg?.fatG ?? 0),
    };
    return { date, logs: withPhotos, totals: total, target };
  }

  /** Calendar view: per-day totals (aggregation) and the weekly average protein. */
  async diary(userId: string, from?: string, to?: string) {
    const end = to ?? todayStr();
    const start = from ?? addDays(end, -34);
    const uid = new Types.ObjectId(userId);
    const [days, target] = await Promise.all([
      this.logs.aggregate<{
        date: string;
        calories: number;
        proteinG: number;
        meals: number;
        photos: number;
      }>([
        { $match: { userId: uid, date: { $gte: start, $lte: end } } },
        {
          $group: {
            _id: '$date',
            calories: { $sum: '$calories' },
            proteinG: { $sum: '$proteinG' },
            meals: { $sum: 1 },
            photos: { $sum: { $cond: [{ $ifNull: ['$photoId', false] }, 1, 0] } },
          },
        },
        {
          $project: {
            _id: 0,
            date: '$_id',
            calories: { $round: ['$calories', 0] },
            proteinG: { $round: ['$proteinG', 0] },
            meals: 1,
            photos: 1,
          },
        },
        { $sort: { date: 1 } },
      ]),
      this.targets(userId),
    ]);
    const weekFrom = addDays(end, -6);
    const week = days.filter((d) => d.date >= weekFrom);
    const avgProteinWeek = week.length
      ? Math.round(week.reduce((s, d) => s + d.proteinG, 0) / week.length)
      : 0;
    return { from: start, to: end, days, target, avgProteinWeek, loggedDaysWeek: week.length };
  }
}
