import { Module } from '@nestjs/common';
import { DashboardModule } from '../dashboard/dashboard.module';
import { PlansModule } from '../plans/plans.module';
import { CoachController } from './coach.controller';
import { CoachService } from './coach.service';

@Module({
  imports: [DashboardModule, PlansModule],
  controllers: [CoachController],
  providers: [CoachService],
})
export class CoachModule {}
