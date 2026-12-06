import { Global, Module } from '@nestjs/common';
import { AiUsageService } from './ai-usage.service';
import { AiService } from './ai.service';

@Global()
@Module({ providers: [AiService, AiUsageService], exports: [AiService, AiUsageService] })
export class AiModule {}
