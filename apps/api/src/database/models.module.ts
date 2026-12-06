import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RefreshToken, RefreshTokenSchema } from '../auth/schemas/refresh-token.schema';
import { CoachMessage, CoachMessageSchema } from '../coach/schemas/coach-message.schema';
import {
  Milestone,
  MilestoneSchema,
  WeeklySummary,
  WeeklySummarySchema,
} from '../dashboard/schemas/dashboard.schemas';
import { FoodLog, FoodLogSchema } from '../food/schemas/food-log.schema';
import { Reminder, ReminderSchema } from '../notifications/schemas/reminder.schema';
import {
  PhysiqueAnalysis,
  PhysiqueAnalysisSchema,
} from '../photos/schemas/physique-analysis.schema';
import { Photo, PhotoSchema } from '../photos/schemas/photo.schema';
import { PlanCompletion, PlanCompletionSchema } from '../plans/schemas/plan-completion.schema';
import { Plan, PlanSchema } from '../plans/schemas/plan.schema';
import { Profile, ProfileSchema } from '../users/schemas/profile.schema';
import { User, UserSchema } from '../users/schemas/user.schema';
import {
  SleepLog,
  SleepLogSchema,
  WaterLog,
  WaterLogSchema,
  WeightLog,
  WeightLogSchema,
} from '../water-sleep/schemas/tracking.schemas';
import { WorkoutLog, WorkoutLogSchema } from '../workouts/schemas/workout-log.schema';

/** Every collection in the app. Used for registration and for delete-my-data / export. */
export const MODEL_DEFS = [
  { name: User.name, schema: UserSchema },
  { name: Profile.name, schema: ProfileSchema },
  { name: RefreshToken.name, schema: RefreshTokenSchema },
  { name: Photo.name, schema: PhotoSchema },
  { name: PhysiqueAnalysis.name, schema: PhysiqueAnalysisSchema },
  { name: Plan.name, schema: PlanSchema },
  { name: PlanCompletion.name, schema: PlanCompletionSchema },
  { name: WorkoutLog.name, schema: WorkoutLogSchema },
  { name: FoodLog.name, schema: FoodLogSchema },
  { name: WaterLog.name, schema: WaterLogSchema },
  { name: SleepLog.name, schema: SleepLogSchema },
  { name: WeightLog.name, schema: WeightLogSchema },
  { name: WeeklySummary.name, schema: WeeklySummarySchema },
  { name: Milestone.name, schema: MilestoneSchema },
  { name: CoachMessage.name, schema: CoachMessageSchema },
  { name: Reminder.name, schema: ReminderSchema },
];

/** Names of collections keyed by `userId` (everything except the users collection itself). */
export const USER_OWNED_MODELS = MODEL_DEFS.map((m) => m.name).filter((n) => n !== User.name);

const feature = MongooseModule.forFeature(MODEL_DEFS);

@Global()
@Module({ imports: [feature], exports: [feature] })
export class ModelsModule {}
