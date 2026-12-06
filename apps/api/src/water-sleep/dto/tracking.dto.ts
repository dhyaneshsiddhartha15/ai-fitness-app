import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, Matches, Max, Min } from 'class-validator';
import { DATE_RE } from '../../common/utils/date';

class Dated {
  @ApiPropertyOptional({ example: '2026-12-05' })
  @IsOptional()
  @Matches(DATE_RE)
  date?: string;
}

export class WaterDto extends Dated {
  @ApiProperty({ example: 250 })
  @IsInt()
  @Min(1)
  @Max(5000)
  ml: number;
}

export class SleepDto extends Dated {
  @ApiProperty({ example: 7.5 })
  @IsNumber()
  @Min(0)
  @Max(24)
  hours: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 5, example: 4 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  quality?: number;
}

export class WeightDto extends Dated {
  @ApiProperty({ example: 78.4 })
  @IsNumber()
  @Min(30)
  @Max(300)
  weightKg: number;

  @ApiPropertyOptional({ example: 84 })
  @IsOptional()
  @IsNumber()
  @Min(30)
  @Max(250)
  waistCm?: number;

  @ApiPropertyOptional({ example: 98 })
  @IsOptional()
  @IsNumber()
  @Min(40)
  @Max(250)
  chestCm?: number;

  @ApiPropertyOptional({ example: 34 })
  @IsOptional()
  @IsNumber()
  @Min(10)
  @Max(80)
  armCm?: number;
}
