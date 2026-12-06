import { Module } from '@nestjs/common';
import { WaterSleepController } from './water-sleep.controller';
import { WaterSleepService } from './water-sleep.service';

@Module({ controllers: [WaterSleepController], providers: [WaterSleepService] })
export class WaterSleepModule {}
