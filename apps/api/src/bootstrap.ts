import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { loadEnv } from './config/env';

/** Shared app configuration for main.ts and e2e tests. */
export function configureApp(app: INestApplication, opts: { swagger?: boolean } = {}): void {
  const env = loadEnv();
  const express = app as NestExpressApplication;
  express.set('trust proxy', 1);
  express.useBodyParser('json', { limit: '200kb' });
  app.use(helmet());
  const origins = env.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors({
    // Native mobile apps send no Origin header; browsers must be on the allow-list.
    origin: (origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) =>
      cb(null, !origin || origins.includes(origin)),
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  if (opts.swagger) {
    const config = new DocumentBuilder()
      .setTitle('FitDream API')
      .setDescription('AI fitness app backend')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  }
}
