import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { DateQueryDto, DateRangeQueryDto } from '../common/dto/date-query.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { assertImage, imageUploadOptions } from '../photos/upload';
import { AnalyzeFoodDto, CreateFoodLogDto, UpdateFoodLogDto } from './dto/food.dto';
import { FoodService } from './food.service';
import { OpenFoodFactsService } from './open-food-facts.service';

@ApiTags('food')
@ApiBearerAuth()
@Controller('food')
export class FoodController {
  constructor(
    private readonly food: FoodService,
    private readonly off: OpenFoodFactsService,
  ) {}

  @Post('analyze-photo')
  @ApiConsumes('multipart/form-data')
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  analyze(
    @CurrentUser() u: AuthUser,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: AnalyzeFoodDto,
  ) {
    return this.food.analyzePhoto(u.userId, assertImage(file), dto.date);
  }

  @Get('barcode/:code')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  barcode(@Param('code') code: string) {
    if (!/^\d{8,14}$/.test(code)) throw new BadRequestException('Barcode must be 8-14 digits');
    return this.off.lookup(code);
  }

  @Post('logs')
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateFoodLogDto) {
    return this.food.create(u.userId, dto);
  }

  @Patch('logs/:id')
  update(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateFoodLogDto,
  ) {
    return this.food.update(u.userId, id, dto);
  }

  @Delete('logs/:id')
  @HttpCode(204)
  async remove(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<void> {
    await this.food.remove(u.userId, id);
  }

  @Get('day')
  day(@CurrentUser() u: AuthUser, @Query() q: DateQueryDto) {
    return this.food.day(u.userId, q.date);
  }

  @Get('diary')
  diary(@CurrentUser() u: AuthUser, @Query() q: DateRangeQueryDto) {
    return this.food.diary(u.userId, q.from, q.to);
  }

  @Get('targets')
  targets(@CurrentUser() u: AuthUser) {
    return this.food.targets(u.userId);
  }
}
