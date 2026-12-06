import { Body, Controller, Delete, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { CoachService } from './coach.service';

export class SendMessageDto {
  @ApiProperty({ example: 'How can I get more protein as a vegetarian?' })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  content: string;
}

@ApiTags('coach')
@ApiBearerAuth()
@Controller('coach')
export class CoachController {
  constructor(private readonly coach: CoachService) {}

  @Get('messages')
  history(@CurrentUser() u: AuthUser) {
    return this.coach.history(u.userId);
  }

  @Post('messages')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  send(@CurrentUser() u: AuthUser, @Body() dto: SendMessageDto) {
    return this.coach.send(u.userId, dto.content.trim());
  }

  @Delete('messages')
  @HttpCode(204)
  async clear(@CurrentUser() u: AuthUser): Promise<void> {
    await this.coach.clear(u.userId);
  }
}
