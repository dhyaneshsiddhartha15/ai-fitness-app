import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { sniffFormat, StorageService, mediaTypeFor } from '../storage/storage.service';
import {
  ListPhotosQueryDto,
  PhysiqueAnalysisDto,
  ProgressUploadDto,
  UploadPhotoDto,
} from './dto/photo.dto';
import { PhotosService, toPhotoView } from './photos.service';
import { assertImage, imageUploadOptions } from './upload';

const AI_THROTTLE = { default: { limit: 5, ttl: 60_000 } };
const FILE_BODY = {
  schema: {
    type: 'object',
    properties: {
      file: { type: 'string', format: 'binary' },
      kind: { type: 'string' },
      date: { type: 'string' },
    },
  },
};

@ApiTags('photos')
@ApiBearerAuth()
@Controller('photos')
export class PhotosController {
  constructor(
    private readonly photos: PhotosService,
    private readonly storage: StorageService,
  ) {}

  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiBody(FILE_BODY)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  async upload(
    @CurrentUser() u: AuthUser,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: UploadPhotoDto,
  ) {
    const doc = await this.photos.upload(u.userId, dto.kind, assertImage(file), dto.date);
    return toPhotoView(doc);
  }

  @Get()
  list(@CurrentUser() u: AuthUser, @Query() q: ListPhotosQueryDto) {
    return this.photos.list(u.userId, q.kind);
  }

  @Get('physique-analysis/latest')
  latestPhysique(@CurrentUser() u: AuthUser) {
    return this.photos.latestPhysique(u.userId);
  }

  @Post('physique-analysis')
  @Throttle(AI_THROTTLE)
  analyze(@CurrentUser() u: AuthUser, @Body() dto: PhysiqueAnalysisDto) {
    return this.photos.analyzePhysique(u.userId, dto.currentPhotoId, dto.dreamPhotoId);
  }

  @Post('progress')
  @ApiConsumes('multipart/form-data')
  @ApiBody(FILE_BODY)
  @Throttle(AI_THROTTLE)
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  progress(
    @CurrentUser() u: AuthUser,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: ProgressUploadDto,
  ) {
    return this.photos.addProgress(u.userId, assertImage(file), dto.date, dto.force === 'true');
  }

  @Get('progress/timeline')
  timeline(@CurrentUser() u: AuthUser) {
    return this.photos.list(u.userId, 'progress');
  }

  /** Short-lived signed URL; ownership verified before signing. */
  @Get(':id/url')
  url(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) {
    return this.photos.signedUrl(u.userId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<void> {
    await this.photos.remove(u.userId, id);
  }

  /** Dev-only local storage: serves bytes for an HMAC-signed, expiring token. */
  @Public()
  @SkipThrottle()
  @Get('local/:token')
  async local(@Param('token') token: string, @Res() res: Response): Promise<void> {
    const bytes = await this.storage.readLocal(token);
    res.setHeader('Content-Type', mediaTypeFor(sniffFormat(bytes)));
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(bytes);
  }
}
