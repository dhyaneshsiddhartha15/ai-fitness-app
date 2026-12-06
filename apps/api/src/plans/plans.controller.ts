import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { DateQueryDto } from '../common/dto/date-query.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { AdaptiveService } from './adaptive.service';
import { GeneratePlanDto, TickDto } from './dto/plan.dto';
import { PlansService } from './plans.service';
import type { PlanDocument } from './schemas/plan.schema';

function view(p: PlanDocument) {
  return {
    id: String(p._id),
    version: p.version,
    status: p.status,
    origin: p.origin,
    durationWeeks: p.durationWeeks,
    startDate: p.startDate,
    endDate: p.endDate,
    content: p.content,
    reason: p.reason,
    safetyAdjustments: p.safetyAdjustments,
    warnings: p.warnings,
    createdAt: p.createdAt,
  };
}

@ApiTags('plans')
@ApiBearerAuth()
@Controller('plans')
export class PlansController {
  constructor(
    private readonly plans: PlansService,
    private readonly adaptive: AdaptiveService,
  ) {}

  @Post('generate')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async generate(@CurrentUser() u: AuthUser, @Body() dto: GeneratePlanDto) {
    return view(await this.plans.generate(u.userId, dto.durationWeeks, dto.startDate));
  }

  @Get('active')
  async active(@CurrentUser() u: AuthUser) {
    const p = await this.plans.active(u.userId);
    return p ? view(p) : null;
  }

  @Get('versions')
  versions(@CurrentUser() u: AuthUser) {
    return this.plans.versions(u.userId);
  }

  @Get('today')
  today(@CurrentUser() u: AuthUser, @Query() q: DateQueryDto) {
    return this.plans.today(u.userId, q.date);
  }

  @Get('week/:n')
  week(@CurrentUser() u: AuthUser, @Param('n', ParseIntPipe) n: number) {
    return this.plans.week(u.userId, n);
  }

  @Get('week')
  currentWeek(@CurrentUser() u: AuthUser) {
    return this.plans.week(u.userId);
  }

  @Post('today/done')
  @HttpCode(204)
  async tick(@CurrentUser() u: AuthUser, @Body() dto: TickDto): Promise<void> {
    await this.plans.tick(u.userId, dto.kind, dto.date);
  }

  @Delete('today/done')
  @HttpCode(204)
  async untick(@CurrentUser() u: AuthUser, @Body() dto: TickDto): Promise<void> {
    await this.plans.untick(u.userId, dto.kind, dto.date);
  }

  /** Runs the adaptive check now for the current user (also runs daily via cron). */
  @Post('adaptive-check')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  adaptiveCheck(@CurrentUser() u: AuthUser) {
    return this.adaptive.checkUser(u.userId);
  }

  @Get(':id')
  async byId(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) {
    return view(await this.plans.byId(u.userId, id));
  }
}
