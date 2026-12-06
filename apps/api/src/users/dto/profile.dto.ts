import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  CONDITIONS,
  DIET_TYPES,
  EQUIPMENT,
  GENDERS,
  GOALS,
  LEVELS,
  MODES,
} from '../schemas/profile.schema';
import type {
  Condition,
  DietType,
  Equipment,
  Gender,
  Goal,
  Level,
  Mode,
} from '../schemas/profile.schema';

export class UpsertProfileDto {
  @ApiProperty({ minimum: 13, maximum: 100 })
  @IsInt()
  @Min(13)
  @Max(100)
  age: number;

  @ApiProperty({ enum: GENDERS })
  @IsIn(GENDERS)
  gender: Gender;

  @ApiProperty({ minimum: 100, maximum: 250 })
  @IsNumber()
  @Min(100)
  @Max(250)
  heightCm: number;

  @ApiProperty({ minimum: 30, maximum: 300 })
  @IsNumber()
  @Min(30)
  @Max(300)
  weightKg: number;

  @ApiPropertyOptional({ minimum: 30, maximum: 300, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(30)
  @Max(300)
  targetWeightKg?: number | null;

  @ApiProperty({ enum: LEVELS })
  @IsIn(LEVELS)
  level: Level;

  @ApiProperty({ enum: DIET_TYPES })
  @IsIn(DIET_TYPES)
  dietType: DietType;

  @ApiProperty({ enum: CONDITIONS, isArray: true })
  @IsArray()
  @ArrayMaxSize(CONDITIONS.length)
  @IsIn(CONDITIONS, { each: true })
  conditions: Condition[];

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  injuries?: string;

  @ApiProperty({ enum: GOALS })
  @IsIn(GOALS)
  goal: Goal;

  @ApiProperty({ enum: MODES })
  @IsIn(MODES)
  mode: Mode;

  @ApiProperty({ enum: EQUIPMENT, isArray: true })
  @IsArray()
  @ArrayMaxSize(EQUIPMENT.length)
  @IsIn(EQUIPMENT, { each: true })
  equipment: Equipment[];

  @ApiProperty({ description: 'Medical disclaimer must be accepted', example: true })
  @IsBoolean()
  @Equals(true, { message: 'You must accept the medical disclaimer' })
  disclaimerAccepted: boolean;
}

export class UpdateMeDto {
  @ApiPropertyOptional({ enum: ['en', 'hi'] })
  @IsOptional()
  @IsIn(['en', 'hi'])
  language?: 'en' | 'hi';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  name?: string;
}
