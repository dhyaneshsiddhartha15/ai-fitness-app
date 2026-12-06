import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from './common/decorators/public.decorator';
import { loadEnv } from './config/env';
import { StorageService } from './storage/storage.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly storage: StorageService) {}

  @Public()
  @SkipThrottle()
  @Get()
  health(): { ok: true; mockAi: boolean; storage: string } {
    return { ok: true, mockAi: loadEnv().MOCK_AI, storage: this.storage.driver };
  }
}
