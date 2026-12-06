import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import { DATE_RE } from '../../common/utils/date';

export class GeneratePlanDto {
  @ApiProperty({
    description: '4 (1 month) to 52 (12 months)',
    minimum: 4,
    maximum: 52,
    example: 13,
  })
  @IsInt()
  @Min(4)
  @Max(52)
  durationWeeks: number;

  @ApiPropertyOptional({ example: '2026-12-07', description: 'Defaults to today' })
  @IsOptional()
  @Matches(DATE_RE)
  startDate?: string;
}

export class TickDto {
  @ApiProperty({ enum: ['workout', 'diet'] })
  @IsIn(['workout', 'diet'])
  kind: 'workout' | 'diet';

  @ApiPropertyOptional({ example: '2026-12-05' })
  @IsOptional()
  @Matches(DATE_RE)
  date?: string;
}
