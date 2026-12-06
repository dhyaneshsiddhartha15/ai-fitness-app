import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RangeQueryDto } from '../common/dto/range.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { DashboardService } from './dashboard.service';

@ApiTags('dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dash: DashboardService) {}

  /** All dashboard numbers (aggregation pipelines). range = week | month | all. */
  @Get()
  overview(@CurrentUser() u: AuthUser, @Query() q: RangeQueryDto) {
    return this.dash.overview(u.userId, q.range, q.to);
  }

  @Get('protein-week')
  proteinWeek(@CurrentUser() u: AuthUser, @Query() q: RangeQueryDto) {
    return this.dash.proteinWeek(u.userId, q.to);
  }

  @Get('summary/latest')
  latest(@CurrentUser() u: AuthUser) {
    return this.dash.latestSummary(u.userId);
  }

  /** Writes this week's AI summary now (normally done by the Sunday cron). */
  @Post('summary/generate')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  generate(@CurrentUser() u: AuthUser) {
    return this.dash.generateSummary(u.userId, true);
  }

  @Get('milestones')
  milestones(@CurrentUser() u: AuthUser) {
    return this.dash.listMilestones(u.userId);
  }

  @Post('milestones/:id/seen')
  @HttpCode(204)
  async seen(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<void> {
    await this.dash.markSeen(u.userId, id);
  }
}
