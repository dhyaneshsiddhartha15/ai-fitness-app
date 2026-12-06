import { Module } from '@nestjs/common';
import { AdaptiveService } from './adaptive.service';
import { PlansController } from './plans.controller';
import { PlansService } from './plans.service';

@Module({
  controllers: [PlansController],
  providers: [PlansService, AdaptiveService],
  exports: [PlansService, AdaptiveService],
})
export class PlansModule {}
