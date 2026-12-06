import 'reflect-metadata';
import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';
import { loadEnv } from './config/env';

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    logger: env.NODE_ENV === 'production' ? ['error', 'warn', 'log'] : undefined,
  });
  configureApp(app, { swagger: env.NODE_ENV !== 'production' });
  app.enableShutdownHooks();
  await app.listen(env.PORT, '0.0.0.0');
  Logger.log(
    `FitDream API on http://localhost:${env.PORT}/api/v1  (docs: /docs, MOCK_AI=${env.MOCK_AI})`,
    'Bootstrap',
  );
}

void bootstrap();
