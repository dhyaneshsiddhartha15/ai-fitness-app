import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DateRangeQueryDto } from '../common/dto/date-query.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { LogWorkoutDto, NextWeightsQueryDto } from './dto/workout.dto';
import { WorkoutsService } from './workouts.service';

@ApiTags('workouts')
@ApiBearerAuth()
@Controller('workouts')
export class WorkoutsController {
  constructor(private readonly workouts: WorkoutsService) {}

  @Post('logs')
  log(@CurrentUser() u: AuthUser, @Body() dto: LogWorkoutDto) {
    return this.workouts.log(u.userId, dto);
  }

  @Get('logs')
  list(@CurrentUser() u: AuthUser, @Query() q: DateRangeQueryDto) {
    return this.workouts.list(u.userId, q.from, q.to);
  }

  /** Progressive overload suggestion for each exercise (rule-based). */
  @Get('next-weights')
  next(@CurrentUser() u: AuthUser, @Query() q: NextWeightsQueryDto) {
    return this.workouts.nextWeights(u.userId, q.exercises.split(','));
  }
}
