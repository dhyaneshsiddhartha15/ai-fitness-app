import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { InjectModel } from '@nestjs/mongoose';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Model, Types } from 'mongoose';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { Reminder } from './schemas/reminder.schema';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export class ReminderDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enabled?: boolean;
  @ApiPropertyOptional({ example: '07:00' }) @IsOptional() @Matches(HHMM) workoutTime?: string;
  @ApiPropertyOptional({ example: ['08:30', '13:30', '20:00'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @Matches(HHMM, { each: true })
  mealTimes?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() waterEnabled?: boolean;
  @ApiPropertyOptional({ example: 120 })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(480)
  waterIntervalMin?: number;
  @ApiPropertyOptional({ example: '09:00' }) @IsOptional() @Matches(HHMM) waterStart?: string;
  @ApiPropertyOptional({ example: '21:00' }) @IsOptional() @Matches(HHMM) waterEnd?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() weighInEnabled?: boolean;
  @ApiPropertyOptional({ example: 1 }) @IsOptional() @IsInt() @Min(1) @Max(7) weighInDay?: number;
  @ApiPropertyOptional({ example: '07:30' }) @IsOptional() @Matches(HHMM) weighInTime?: string;
}

/** Reminder preferences; the device schedules local notifications from these. */
@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications/reminders')
export class NotificationsController {
  constructor(@InjectModel(Reminder.name) private readonly reminders: Model<Reminder>) {}

  @Get()
  async get(@CurrentUser() u: AuthUser) {
    const uid = new Types.ObjectId(u.userId);
    const doc = await this.reminders.findOneAndUpdate(
      { userId: uid },
      { $setOnInsert: { userId: uid } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    return doc.toObject();
  }

  @Put()
  async put(@CurrentUser() u: AuthUser, @Body() dto: ReminderDto) {
    const uid = new Types.ObjectId(u.userId);
    const doc = await this.reminders.findOneAndUpdate(
      { userId: uid },
      { $set: dto, $setOnInsert: { userId: uid } },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
    );
    return doc.toObject();
  }
}
