import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, Matches } from 'class-validator';
import { addDays, DATE_RE, todayStr } from '../utils/date';

export const RANGES = ['week', 'month', 'all'] as const;
export type Range = (typeof RANGES)[number];

export class RangeQueryDto {
  @ApiPropertyOptional({ enum: RANGES, default: 'week' })
  @IsOptional()
  @IsIn(RANGES)
  range?: Range;

  @ApiPropertyOptional({ description: 'End date (defaults to today)', example: '2026-12-05' })
  @IsOptional()
  @Matches(DATE_RE)
  to?: string;
}

/** Resolves a range into an inclusive [from, to] date window. 'all' = last 365 days. */
export function resolveRange(
  range: Range = 'week',
  to = todayStr(),
): { from: string; to: string; days: number } {
  const days = range === 'week' ? 7 : range === 'month' ? 30 : 365;
  return { from: addDays(to, -(days - 1)), to, days };
}
