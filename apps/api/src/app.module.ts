import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import os from 'os';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AiModule } from './ai/ai.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { NoSqlSanitizeMiddleware } from './common/middleware/nosql-sanitize.middleware';
import { loadEnv } from './config/env';
import { ModelsModule } from './database/models.module';
import { HealthController } from './health.controller';
import { MailModule } from './mail/mail.module';
import { StorageModule } from './storage/storage.module';
import { UsersModule } from './users/users.module';
import { CoachModule } from './coach/coach.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { FoodModule } from './food/food.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PhotosModule } from './photos/photos.module';
import { PlansModule } from './plans/plans.module';
import { WaterSleepModule } from './water-sleep/water-sleep.module';
import { WorkoutsModule } from './workouts/workouts.module';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      // runtimeAdapters: give the driver Node's os module directly instead of its dynamic
      // import('os'), which Jest's sandbox rejects (breaks the handshake under tests).
      useFactory: () => ({ uri: loadEnv().MONGODB_URI, autoIndex: true, runtimeAdapters: { os } }),
    }),
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }]),
    ScheduleModule.forRoot(),
    ModelsModule,
    MailModule,
    StorageModule,
    AiModule,
    AuthModule,
    UsersModule,
    PhotosModule,
    PlansModule,
    WorkoutsModule,
    FoodModule,
    WaterSleepModule,
    DashboardModule,
    CoachModule,
    NotificationsModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(NoSqlSanitizeMiddleware).forRoutes('*');
  }
}
