# FitDream — Architecture (Phase 0)

## 1. Folder structure

```
/
├─ package.json                 npm workspaces: apps/*
├─ .env.example                 (copied into apps/api/.env)
├─ README.md
├─ docs/ARCHITECTURE.md
└─ apps/
   ├─ api/                      NestJS 12 + Mongoose 9
   │  ├─ src/
   │  │  ├─ main.ts             helmet, CORS, global pipes, Swagger
   │  │  ├─ app.module.ts
   │  │  ├─ config/             env validation (zod)
   │  │  ├─ common/             guards, decorators, sanitize pipe, date utils, types
   │  │  ├─ auth/               register / login / refresh / logout, JWT strategies
   │  │  ├─ users/              users + profiles (onboarding), delete-my-data
   │  │  ├─ ai/                 Claude client, MOCK_AI, usage cap, zod schemas
   │  │  │  └─ prompts/         versioned prompt files (*.v1.ts)
   │  │  ├─ safety/             post-AI clamps (pure functions + tests)
   │  │  ├─ photos/             Cloudinary upload/sign/delete, physique + progress analysis
   │  │  ├─ plans/              plan generation, versions, daily ticks, adaptive service + cron
   │  │  ├─ workouts/           workout logs, progressive overload service (+tests)
   │  │  ├─ food/               food logs, photo analysis, Open Food Facts barcode
   │  │  ├─ water-sleep/        water + sleep logs
   │  │  ├─ dashboard/          aggregation pipelines, streaks, weekly summary cron
   │  │  ├─ coach/              AI chat with memory (last 20 msgs)
   │  │  ├─ notifications/      reminder preferences (times + language)
   │  │  └─ seed/               demo user + 4 weeks of data
   │  └─ test/                  e2e tests (mongodb-memory-server)
   └─ mobile/                   Expo SDK 58, Expo Router (src/app)
      └─ src/
         ├─ app/                routes (see screen map)
         ├─ theme/              tokens: colors, spacing, radii, shadows, typography
         ├─ components/ui/      Button, Card, GlassCard, Input, Chip, Stepper, ProgressRing,
         │                      StatTile, ChartCard, EmptyState, Skeleton, BottomSheet, Toast
         ├─ components/three/   3D scenes + fallbacks (lazy, paused off-screen)
         ├─ features/           per-feature hooks & components
         ├─ api/                fetch client w/ token refresh, React Query hooks
         ├─ store/              Zustand (auth, settings, offline queue)
         ├─ i18n/               en.json, hi.json
         └─ lib/                image resize, notifications, haptics, motion
```

## 2. Mongoose schemas (all have `timestamps: true`)

| Collection | Key fields | Indexes |
|---|---|---|
| **users** | email (lowercased), passwordHash (argon2/bcrypt), language `en|hi`, role, aiCallsToday, aiCallsDate | `email` unique |
| **profiles** | userId, age, gender `male|female|other`, heightCm, weightKg, level `beginner|intermediate|advanced`, dietType `veg|non_veg|eggetarian`, conditions[] (enum + free text), injuries, goal `lose_fat|build_muscle|recomp|strength|general`, targetWeightKg?, mode `home|gym`, equipment[], disclaimerAcceptedAt, onboardingComplete, flags {minor, needsDoctor} | `userId` unique |
| **plans** | userId, version, status `active|archived`, durationWeeks, startDate, endDate, workout {weeks[{week, days[{dayOfWeek, focus, exercises[{name, sets, reps, restSec, targetWeightKg?, progression, equipment}]}]}]}, diet {calories, proteinG, carbsG, fatG, meals[{name, time, items[{food, qty, calories, proteinG}]}]}, safetyNotes[], reason (why this version exists), parentPlanId?, physiqueAnalysisId?, promptVersion | `{userId, version}` unique, `{userId, status}` |
| **plancompletions** | userId, planId, date (YYYY-MM-DD), kind `workout|diet` | `{userId, date, kind}` unique |
| **workoutlogs** | userId, date, planId?, exerciseName, sets[{reps, weightKg, targetReps}], hitAllTargets, completed | `{userId, date}`, `{userId, exerciseName, date}` |
| **foodlogs** | userId, date, meal `breakfast|lunch|dinner|snack`, source `photo|barcode|manual`, items[{name, qty, unit, calories, proteinG, carbsG, fatG}], totals, note, photoId?, barcode? | `{userId, date}` |
| **waterlogs** | userId, date, ml | `{userId, date}` |
| **sleeplogs** | userId, date, hours, quality 1-5 | `{userId, date}` unique |
| **weightlogs** | userId, date, weightKg | `{userId, date}` unique |
| **photos** | userId, kind `physique_current|physique_dream|meal|progress`, publicId, format, bytes, width, height, takenAt, analysis (AI text/json), comparedToPhotoId? | `{userId, kind, takenAt}`, `publicId` unique |
| **physiqueanalyses** | userId, currentPhotoId, dreamPhotoId, currentDescription, dreamDescription, gap {build[], lose[]}, timelineWeeks {min,max}, geneticsNote | `{userId, createdAt}` |
| **coachmessages** | userId, role `user|assistant`, content | `{userId, createdAt}` (pruned to last 20) |
| **weeklysummaries** | userId, weekStart, stats (aggregation result snapshot), text, language | `{userId, weekStart}` unique |
| **refreshtokens** | userId, tokenHash (sha256), family, expiresAt, revokedAt?, userAgent | `tokenHash` unique, `expiresAt` TTL, `userId` |
| **reminders** | userId, workoutTime, mealTimes[], waterIntervalMin, waterStart/End, enabled | `userId` unique |
| **milestones** | userId, type `streak_7|streak_30|first_plan|weight_goal_50|...`, achievedAt, seen | `{userId, type}` unique |

Dates on log collections are stored as `YYYY-MM-DD` strings (user-local day) so daily grouping and indexes are timezone-safe and cheap.

## 3. API routes (prefix `/api/v1`, all except auth require Bearer access token)

| Method | Path | Notes |
|---|---|---|
| POST | /auth/register, /auth/login | returns access (15m) + refresh (30d, stored hashed, rotated) |
| POST | /auth/refresh, /auth/logout | refresh-token rotation + reuse detection |
| GET/PATCH | /users/me | language etc. |
| DELETE | /users/me | delete all Cloudinary assets + all Mongo docs |
| GET/PUT | /profile | onboarding (disclaimer required) |
| POST | /photos (multipart `file`, `kind`) | multer: 5 MB, jpeg/png/webp → Cloudinary `authenticated` |
| GET | /photos?kind= | metadata list |
| GET | /photos/:id/url | ownership check → signed URL (10 min) |
| DELETE | /photos/:id | destroy w/ invalidate |
| POST | /photos/physique-analysis | {currentPhotoId, dreamPhotoId} → AI (PLAN model) |
| POST | /photos/progress | multipart; AI compares to previous progress photo |
| GET | /photos/progress/timeline | |
| POST | /plans/generate | {durationWeeks 4–52} → AI JSON → zod → safety clamps |
| GET | /plans/active, /plans/versions, /plans/:id | |
| GET | /plans/today | today's workout + diet + done flags |
| POST/DELETE | /plans/today/done | {kind} tick |
| POST | /workouts/logs | logs set data; triggers overload calc |
| GET | /workouts/logs?from&to | |
| GET | /workouts/next-weights | progressive overload suggestion per exercise |
| POST | /food/analyze-photo | multipart → AI items (FAST model), not saved |
| GET | /food/barcode/:code | Open Food Facts lookup |
| POST/GET/PATCH/DELETE | /food/logs | daily totals vs target in GET |
| POST/GET | /water, /sleep, /weight | daily entries + `?days=7` series |
| GET | /dashboard?days=7 | aggregation pipelines: macros vs target, consistency, weight trend, water, sleep, streaks |
| GET | /dashboard/summary/latest | weekly AI summary |
| GET | /dashboard/milestones, POST /dashboard/milestones/:id/seen | |
| GET/POST | /coach/messages | chat (FAST model, throttled) |
| GET/PUT | /notifications/reminders | |
| GET | /health | |

AI endpoints: `@nestjs/throttler` (5/min) + per-user daily cap (`AI_DAILY_CAP`, default 30).

Crons: `0 20 * * 0` weekly summaries (Sunday), `0 3 * * *` adaptive plan check.

## 4. Screen map (Expo Router)

```
src/app/
├─ _layout.tsx                 providers: fonts, theme, QueryClient, i18n, gesture, toasts
├─ index.tsx                   splash gate → (auth) | onboarding | (tabs)
├─ (auth)/welcome.tsx          3D dumbbell hero
├─ (auth)/login.tsx, register.tsx
├─ onboarding/index.tsx        multi-step: basics → body → level/goal → diet → medical → mode+equipment → language → disclaimer
├─ physique.tsx                current + dream photo upload → analysis
├─ plan-generate.tsx           duration picker → 3D loading scene → result
├─ (tabs)/_layout.tsx          custom tab bar, floating “+” button, animated indicator
├─ (tabs)/home.tsx             greeting, streak orb (3D), today rings, quick stats, weekly summary
├─ (tabs)/plan.tsx             week selector, day cards, “done today”, versions + reason banner
├─ (tabs)/log.tsx              today's food log + totals vs target, water, sleep
├─ (tabs)/progress.tsx         dashboard charts, photo timeline, milestones, trophy
├─ (tabs)/coach.tsx            AI chat
├─ quick-log.tsx (modal)       food photo / barcode / water / sleep / weight / workout
├─ food-photo.tsx, barcode.tsx, workout/[day].tsx
├─ progress-photo.tsx, compare.tsx (before/after slider)
├─ plan-versions.tsx
└─ settings.tsx                theme, language, reminders, reduce motion, delete my data, logout
```
