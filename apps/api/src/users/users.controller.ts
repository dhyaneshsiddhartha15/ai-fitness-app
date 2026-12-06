import { Body, Controller, Delete, Get, HttpCode, Patch, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { AccountService } from './account.service';
import { UpdateMeDto, UpsertProfileDto } from './dto/profile.dto';
import { UsersService } from './users.service';
import type { MeResponse } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller()
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly account: AccountService,
  ) {}

  @Get('users/me')
  me(@CurrentUser() u: AuthUser): Promise<MeResponse> {
    return this.users.me(u.userId);
  }

  @Patch('users/me')
  updateMe(@CurrentUser() u: AuthUser, @Body() dto: UpdateMeDto): Promise<MeResponse> {
    return this.users.updateMe(u.userId, dto);
  }

  /** Export all my data as JSON. */
  @Get('users/me/export')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  export(@CurrentUser() u: AuthUser): Promise<Record<string, unknown>> {
    return this.account.exportData(u.userId);
  }

  /** Delete my account and ALL data (MongoDB + Cloudinary). Irreversible. */
  @Delete('users/me')
  @HttpCode(200)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  deleteMe(
    @CurrentUser() u: AuthUser,
  ): Promise<{ deletedPhotos: number; deletedDocuments: number }> {
    return this.account.deleteAccount(u.userId);
  }

  @Get('profile')
  async getProfile(@CurrentUser() u: AuthUser) {
    const p = await this.users.getProfile(u.userId);
    return p.toObject();
  }

  @Put('profile')
  upsertProfile(@CurrentUser() u: AuthUser, @Body() dto: UpsertProfileDto) {
    return this.users.upsertProfile(u.userId, dto);
  }
}
