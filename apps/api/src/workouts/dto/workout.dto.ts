import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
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

export class SetDto {
  @ApiProperty({ example: 10 })
  @IsInt()
  @Min(0)
  @Max(100)
  reps: number;

  @ApiProperty({ example: 40 })
  @IsNumber()
  @Min(0)
  @Max(500)
  weightKg: number;
}

export class LogWorkoutDto {
  @ApiPropertyOptional({ example: '2026-12-05' })
  @IsOptional()
  @Matches(DATE_RE)
  date?: string;

  @ApiProperty({ example: 'Goblet Squat' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  exerciseName: string;

  @ApiProperty({ example: 12 })
  @IsInt()
  @Min(1)
  @Max(30)
  targetReps: number;

  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(1)
  @Max(8)
  targetSets: number;

  @ApiProperty({ type: [SetDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => SetDto)
  sets: SetDto[];
}

export class NextWeightsQueryDto {
  @ApiProperty({ description: 'Comma-separated exercise names', example: 'Goblet Squat,Push-Up' })
  @IsString()
  @MaxLength(1000)
  exercises: string;
}
