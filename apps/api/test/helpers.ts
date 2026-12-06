import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { resetEnvCache } from '../src/config/env';

export interface TestCtx {
  app: INestApplication;
  mongo: MongoMemoryServer;
  http: () => ReturnType<typeof request>;
}

/** Boots the full Nest app against an in-memory MongoDB, MOCK_AI=true, local storage. */
export async function createTestApp(extraEnv: Record<string, string> = {}): Promise<TestCtx> {
  const mongo = await MongoMemoryServer.create();
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGODB_URI: mongo.getUri('fitdream-test'),
    JWT_ACCESS_SECRET: 'test-access-secret-0123456789-abcdefghijklmnop',
    JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789-abcdefghijklmnop',
    MOCK_AI: 'true',
    AI_DAILY_CAP: '30',
    CLOUDINARY_CLOUD_NAME: '',
    CLOUDINARY_API_KEY: '',
    CLOUDINARY_API_SECRET: '',
    MAIL_DRIVER: 'console',
    ...extraEnv,
  });
  resetEnvCache();
  // Env is read lazily by providers, so static imports are safe.
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false });
  configureApp(app);
  await app.init();
  const server = app.getHttpServer() as App;
  return { app, mongo, http: () => request(server) };
}

export async function closeTestApp(ctx: TestCtx | undefined): Promise<void> {
  if (!ctx) return;
  await ctx.app.close();
  await ctx.mongo.stop();
}

export const DEMO_PROFILE = {
  age: 28,
  gender: 'male',
  heightCm: 175,
  weightKg: 80,
  targetWeightKg: 72,
  level: 'intermediate',
  dietType: 'veg',
  conditions: [],
  injuries: '',
  goal: 'lose_fat',
  mode: 'home',
  equipment: ['dumbbells', 'yoga_mat'],
  disclaimerAccepted: true,
};

let counter = 0;
/** Registers a fresh user and returns its access token. */
export async function registerUser(
  ctx: TestCtx,
  withProfile: Record<string, unknown> | null = DEMO_PROFILE,
): Promise<{ token: string; refreshToken: string; userId: string; email: string }> {
  const email = `user${Date.now()}${counter++}@test.dev`;
  const res = await ctx.http().post('/api/v1/auth/register').send({ email, password: 'Passw0rd!' });
  if (res.status !== 201)
    throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  const body = res.body as { accessToken: string; refreshToken: string; userId: string };
  if (withProfile) {
    const p = await ctx
      .http()
      .put('/api/v1/profile')
      .set('Authorization', `Bearer ${body.accessToken}`)
      .send(withProfile);
    if (p.status !== 200) throw new Error(`profile failed: ${p.status} ${JSON.stringify(p.body)}`);
  }
  return { token: body.accessToken, refreshToken: body.refreshToken, userId: body.userId, email };
}

/** Smallest valid JPEG header + padding: enough for mime sniffing and local storage. */
export const TINY_JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]),
  Buffer.alloc(200, 0x11),
  Buffer.from([0xff, 0xd9]),
]);
