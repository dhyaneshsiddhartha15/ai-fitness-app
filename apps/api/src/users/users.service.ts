import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { healthFlags, HealthFlags } from '../safety/safety';
import { todayStr } from '../common/utils/date';
import { WeightLog } from '../water-sleep/schemas/tracking.schemas';
import { UpdateMeDto, UpsertProfileDto } from './dto/profile.dto';
import { Profile, ProfileDocument } from './schemas/profile.schema';
import { Language, User } from './schemas/user.schema';

export interface MeResponse {
  id: string;
  email: string;
  name: string;
  language: Language;
  onboardingComplete: boolean;
  flags: HealthFlags | null;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(Profile.name) private readonly profiles: Model<Profile>,
    @InjectModel(WeightLog.name) private readonly weights: Model<WeightLog>,
  ) {}

  async me(userId: string): Promise<MeResponse> {
    const user = await this.users.findById(userId).lean();
    if (!user) throw new NotFoundException('User not found');
    const profile = await this.profiles.findOne({ userId: new Types.ObjectId(userId) }).lean();
    return {
      id: userId,
      email: user.email,
      name: user.name,
      language: user.language,
      onboardingComplete: Boolean(profile),
      flags: profile ? healthFlags(profile) : null,
    };
  }

  async updateMe(userId: string, dto: UpdateMeDto): Promise<MeResponse> {
    await this.users.updateOne({ _id: userId }, { $set: dto });
    return this.me(userId);
  }

  async getLanguage(userId: string): Promise<Language> {
    const u = await this.users.findById(userId).select('language').lean();
    return u?.language ?? 'en';
  }

  async getProfile(userId: string): Promise<ProfileDocument> {
    const p = await this.profiles.findOne({ userId: new Types.ObjectId(userId) });
    if (!p) throw new NotFoundException('Complete onboarding first');
    return p;
  }

  async findProfile(userId: string): Promise<ProfileDocument | null> {
    return this.profiles.findOne({ userId: new Types.ObjectId(userId) });
  }

  async upsertProfile(
    userId: string,
    dto: UpsertProfileDto,
  ): Promise<{ profile: Profile; flags: HealthFlags }> {
    const { disclaimerAccepted: _accepted, ...rest } = dto;
    const uid = new Types.ObjectId(userId);
    const equipment = Array.from(
      new Set(['bodyweight', ...rest.equipment]),
    ) as Profile['equipment'];
    const profile = await this.profiles.findOneAndUpdate(
      { userId: uid },
      {
        $set: {
          ...rest,
          equipment,
          injuries: rest.injuries ?? '',
          targetWeightKg: rest.targetWeightKg ?? null,
          disclaimerAcceptedAt: new Date(),
        },
      },
      { upsert: true, new: true, runValidators: true },
    );
    // Keep the weight series in sync with the profile weight.
    await this.weights.updateOne(
      { userId: uid, date: todayStr() },
      { $set: { weightKg: rest.weightKg }, $setOnInsert: { userId: uid, date: todayStr() } },
      { upsert: true },
    );
    return { profile: profile.toObject(), flags: healthFlags(profile) };
  }
}
