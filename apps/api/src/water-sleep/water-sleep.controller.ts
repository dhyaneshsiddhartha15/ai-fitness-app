import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DateQueryDto } from '../common/dto/date-query.dto';
import { RangeQueryDto } from '../common/dto/range.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { ParseDatePipe } from '../common/pipes/parse-date.pipe';
import { SleepDto, WaterDto, WeightDto } from './dto/tracking.dto';
import { WaterSleepService } from './water-sleep.service';

@ApiTags('water-sleep-weight')
@ApiBearerAuth()
@Controller()
export class WaterSleepController {
  constructor(private readonly svc: WaterSleepService) {}

  @Post('water')
  addWater(@CurrentUser() u: AuthUser, @Body() dto: WaterDto) {
    return this.svc.addWater(u.userId, dto);
  }

  @Get('water/day')
  waterDay(@CurrentUser() u: AuthUser, @Query() q: DateQueryDto) {
    return this.svc.waterDay(u.userId, q.date);
  }

  @Delete('water/last')
  undoWater(@CurrentUser() u: AuthUser, @Query() q: DateQueryDto) {
    return this.svc.undoWater(u.userId, q.date);
  }

  @Get('water')
  water(@CurrentUser() u: AuthUser, @Query() q: RangeQueryDto) {
    return this.svc.waterSeries(u.userId, q.range);
  }

  @Post('sleep')
  sleep(@CurrentUser() u: AuthUser, @Body() dto: SleepDto) {
    return this.svc.upsertSleep(u.userId, dto);
  }

  @Get('sleep')
  sleepSeries(@CurrentUser() u: AuthUser, @Query() q: RangeQueryDto) {
    return this.svc.sleepSeries(u.userId, q.range);
  }

  @Post('weight')
  weight(@CurrentUser() u: AuthUser, @Body() dto: WeightDto) {
    return this.svc.upsertWeight(u.userId, dto);
  }

  @Get('weight')
  weightSeries(@CurrentUser() u: AuthUser, @Query() q: RangeQueryDto) {
    return this.svc.weightSeries(u.userId, q.range);
  }

  @Delete('weight/:date')
  @HttpCode(204)
  async deleteWeight(
    @CurrentUser() u: AuthUser,
    @Param('date', ParseDatePipe) date: string,
  ): Promise<void> {
    await this.svc.deleteWeight(u.userId, date);
  }
}
