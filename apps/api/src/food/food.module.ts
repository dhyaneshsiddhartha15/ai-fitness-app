import { Module } from '@nestjs/common';
import { PhotosModule } from '../photos/photos.module';
import { FoodController } from './food.controller';
import { FoodService } from './food.service';
import { OpenFoodFactsService } from './open-food-facts.service';

@Module({
  imports: [PhotosModule],
  controllers: [FoodController],
  providers: [FoodService, OpenFoodFactsService],
  exports: [FoodService],
})
export class FoodModule {}
