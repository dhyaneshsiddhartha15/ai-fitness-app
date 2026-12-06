import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { DATE_RE } from '../../common/utils/date';
import { MEALS } from '../schemas/food-log.schema';
import type { FoodSource, MealType } from '../schemas/food-log.schema';

export class FoodItemDto {
  @ApiProperty({ example: 'Dal tadka' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name: string;

  @ApiProperty({ example: '1 katori' })
  @IsString()
  @MaxLength(40)
  quantity: string;

  @ApiProperty({ example: 180 })
  @IsNumber()
  @Min(0)
  @Max(5000)
  calories: number;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(0)
  @Max(400)
  proteinG: number;

  @ApiPropertyOptional({ example: 24 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(800)
  carbsG?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(400)
  fatG?: number;
}

export class CreateFoodLogDto {
  @ApiPropertyOptional({ example: '2026-12-05' })
  @IsOptional()
  @Matches(DATE_RE)
  date?: string;

  @ApiProperty({ enum: MEALS })
  @IsIn(MEALS)
  meal: MealType;

  @ApiProperty({ enum: ['photo', 'barcode', 'manual'] })
  @IsIn(['photo', 'barcode', 'manual'])
  source: FoodSource;

  @ApiProperty({ type: [FoodItemDto] })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => FoodItemDto)
  items: FoodItemDto[];

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  photoId?: string;

  @ApiPropertyOptional({ example: '8901058000290' })
  @IsOptional()
  @Matches(/^\d{8,14}$/)
  barcode?: string;
}

export class UpdateFoodLogDto {
  @ApiPropertyOptional({ enum: MEALS })
  @IsOptional()
  @IsIn(MEALS)
  meal?: MealType;

  @ApiPropertyOptional({ type: [FoodItemDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => FoodItemDto)
  items?: FoodItemDto[];

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class AnalyzeFoodDto {
  @ApiPropertyOptional({ example: '2026-12-05' })
  @IsOptional()
  @Matches(DATE_RE)
  date?: string;
}
