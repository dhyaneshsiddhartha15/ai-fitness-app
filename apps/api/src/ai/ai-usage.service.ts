import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { loadEnv } from '../config/env';
import { todayStr } from '../common/utils/date';
import { User } from '../users/schemas/user.schema';

/** Per-user daily AI call cap, enforced atomically in MongoDB. */
@Injectable()
export class AiUsageService {
  constructor(@InjectModel(User.name) private readonly users: Model<User>) {}

  async consume(userId: string): Promise<void> {
    const cap = loadEnv().AI_DAILY_CAP;
    const today = todayStr();
    const updated = await this.users.findOneAndUpdate(
      {
        _id: new Types.ObjectId(userId),
        $or: [{ aiCallsDate: { $ne: today } }, { aiCallsCount: { $lt: cap } }],
      },
      [
        {
          $set: {
            aiCallsCount: {
              $cond: [{ $eq: ['$aiCallsDate', today] }, { $add: ['$aiCallsCount', 1] }, 1],
            },
            aiCallsDate: today,
          },
        },
      ],
      { new: true, updatePipeline: true },
    );
    if (!updated)
      throw new HttpException(
        { message: 'Daily AI limit reached. Try again tomorrow.', code: 'AI_DAILY_CAP' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
  }

  async remaining(userId: string): Promise<number> {
    const cap = loadEnv().AI_DAILY_CAP;
    const u = await this.users.findById(userId).select('aiCallsDate aiCallsCount').lean();
    if (!u || u.aiCallsDate !== todayStr()) return cap;
    return Math.max(0, cap - u.aiCallsCount);
  }
}
