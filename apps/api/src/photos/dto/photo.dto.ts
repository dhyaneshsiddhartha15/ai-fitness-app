import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsMongoId, IsOptional, Matches } from 'class-validator';
import { DATE_RE } from '../../common/utils/date';
import { PHOTO_KINDS } from '../schemas/photo.schema';
import type { PhotoKind } from '../schemas/photo.schema';

export class UploadPhotoDto {
  @ApiProperty({ enum: PHOTO_KINDS })
  @IsIn(PHOTO_KINDS)
  kind: PhotoKind;

  @ApiPropertyOptional({ example: '2026-12-05' })
  @IsOptional()
  @Matches(DATE_RE)
  date?: string;
}

export class ListPhotosQueryDto {
  @ApiPropertyOptional({ enum: PHOTO_KINDS })
  @IsOptional()
  @IsIn(PHOTO_KINDS)
  kind?: PhotoKind;
}

export class PhysiqueAnalysisDto {
  @ApiProperty()
  @IsMongoId()
  currentPhotoId: string;

  @ApiProperty()
  @IsMongoId()
  dreamPhotoId: string;
}

export class ProgressUploadDto {
  @ApiPropertyOptional({ example: '2026-12-05' })
  @IsOptional()
  @Matches(DATE_RE)
  date?: string;

  @ApiPropertyOptional({ description: 'Upload even if less than 14 days since the last one' })
  @IsOptional()
  @IsIn(['true', 'false'])
  force?: 'true' | 'false';
}

export interface PhotoView {
  id: string;
  kind: PhotoKind;
  takenOn: string;
  width: number;
  height: number;
  analysis: Record<string, unknown> | null;
  comparedToPhotoId: string | null;
}
