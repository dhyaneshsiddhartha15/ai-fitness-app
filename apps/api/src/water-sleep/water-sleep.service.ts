import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { resolveRange } from '../common/dto/range.dto';
import type { Range } from '../common/dto/range.dto';
import { todayStr } from '../common/utils/date';
import { Profile } from '../users/schemas/profile.schema';
import type { SleepDto, WaterDto, WeightDto } from './dto/tracking.dto';
import { SleepLog, WaterLog, WeightLog } from './schemas/tracking.schemas';

export const WATER_TARGET_ML = 3000;
export const SLEEP_TARGET_HOURS = 7.5;

@Injectable()
export class WaterSleepService {
  constructor(
    @InjectModel(WaterLog.name) private readonly water: Model<WaterLog>,
    @InjectModel(SleepLog.name) private readonly sleep: Model<SleepLog>,
    @InjectModel(WeightLog.name) private readonly weight: Model<WeightLog>,
    @InjectModel(Profile.name) private readonly profiles: Model<Profile>,
  ) {}

  // ---------- water ----------
  async addWater(userId: string, dto: WaterDto) {
    const date = dto.date ?? todayStr();
    await this.water.create({ userId: new Types.ObjectId(userId), date, ml: dto.ml });
    return this.waterDay(userId, date);
  }

  async waterDay(userId: string, date = todayStr()) {
    const [row] = await this.water.aggregate<{ total: number; count: number }>([
      { $match: { userId: new Types.ObjectId(userId), date } },
      { $group: { _id: null, total: { $sum: '$ml' }, count: { $sum: 1 } } },
    ]);
    return { date, totalMl: row?.total ?? 0, entries: row?.count ?? 0, targetMl: WATER_TARGET_ML };
  }

  /** Removes the most recent entry of the day (undo). */
  async undoWater(userId: string, date = todayStr()) {
    const last = await this.water
      .findOne({ userId: new Types.ObjectId(userId), date })
      .sort({ createdAt: -1 });
    if (last) await last.deleteOne();
    return this.waterDay(userId, date);
  }

  waterSeries(userId: string, range: Range = 'week') {
    const { from, to } = resolveRange(range);
    return this.water.aggregate<{ date: string; ml: number }>([
      { $match: { userId: new Types.ObjectId(userId), date: { $gte: from, $lte: to } } },
      { $group: { _id: '$date', ml: { $sum: '$ml' } } },
      { $project: { _id: 0, date: '$_id', ml: 1 } },
      { $sort: { date: 1 } },
    ]);
  }

  // ---------- sleep ----------
  async upsertSleep(userId: string, dto: SleepDto) {
    const uid = new Types.ObjectId(userId);
    const date = dto.date ?? todayStr();
    return this.sleep
      .findOneAndUpdate(
        { userId: uid, date },
        {
          $set: { hours: dto.hours, quality: dto.quality ?? 3 },
          $setOnInsert: { userId: uid, date },
        },
        { upsert: true, new: true, runValidators: true },
      )
      .lean();
  }

  sleepSeries(userId: string, range: Range = 'week') {
    const { from, to } = resolveRange(range);
    return this.sleep.aggregate<{ date: string; hours: number; quality: number }>([
      { $match: { userId: new Types.ObjectId(userId), date: { $gte: from, $lte: to } } },
      { $project: { _id: 0, date: 1, hours: 1, quality: 1 } },
      { $sort: { date: 1 } },
    ]);
  }

  // ---------- weight ----------
  async upsertWeight(userId: string, dto: WeightDto) {
    const uid = new Types.ObjectId(userId);
    const date = dto.date ?? todayStr();
    const doc = await this.weight
      .findOneAndUpdate(
        { userId: uid, date },
        {
          $set: {
            weightKg: dto.weightKg,
            waistCm: dto.waistCm ?? null,
            chestCm: dto.chestCm ?? null,
            armCm: dto.armCm ?? null,
          },
          $setOnInsert: { userId: uid, date },
        },
        { upsert: true, new: true, runValidators: true },
      )
      .lean();
    // Keep profile weight = latest weigh-in (used for calorie/safety calculations).
    const latest = await this.weight
      .findOne({ userId: uid })
      .sort({ date: -1 })
      .select('weightKg')
      .lean();
    if (latest)
      await this.profiles.updateOne({ userId: uid }, { $set: { weightKg: latest.weightKg } });
    return doc;
  }

  weightSeries(userId: string, range: Range = 'month') {
    const { from, to } = resolveRange(range);
    return this.weight.aggregate<{
      date: string;
      weightKg: number;
      waistCm: number | null;
      chestCm: number | null;
      armCm: number | null;
    }>([
      { $match: { userId: new Types.ObjectId(userId), date: { $gte: from, $lte: to } } },
      { $project: { _id: 0, date: 1, weightKg: 1, waistCm: 1, chestCm: 1, armCm: 1 } },
      { $sort: { date: 1 } },
    ]);
  }

  async deleteWeight(userId: string, date: string): Promise<void> {
    const res = await this.weight.deleteOne({ userId: new Types.ObjectId(userId), date });
    if (!res.deletedCount) throw new NotFoundException('No weigh-in on that date');
  }
}
