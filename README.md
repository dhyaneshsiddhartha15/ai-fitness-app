# FitDream — AI fitness app

FitDream builds a realistic, safe training + Indian-diet plan from your profile, your current photo and a "dream physique" photo, then helps you follow it: workout tracker with progressive overload, food logging by photo / barcode / manual entry, water, sleep and weight tracking, dashboards, progress photos with AI comparison, an adaptive plan that adjusts itself, and a coach chat — in **English and Hindi**.

> FitDream is not a doctor and does not give medical advice. Every AI prompt says so, and safety rules are enforced in code after the AI responds.

```
apps/
  api/      NestJS 11 + MongoDB (Mongoose) backend — all AI calls happen here
  mobile/   Expo (SDK 58) + Expo Router app
docs/
  ARCHITECTURE.md   folder structure, schemas, routes, screen map
```

---

## 1. Quick start (demo mode — no accounts or keys needed)

Requirements: **Node.js 20+** (tested on 22), **npm 10+**, and the **Expo Go** app on your phone (same Wi-Fi as your PC).

```bash
# from the repo root
npm install

# backend env
cp .env.example apps/api/.env        # Windows PowerShell: Copy-Item .env.example apps/api/.env
```

Demo mode uses `MOCK_AI=true` (realistic fake AI answers) and stores photos in `apps/api/.uploads` (dev only).
You still need a MongoDB to connect to — either:

* **Local MongoDB** (`mongodb://127.0.0.1:27017/fitdream`), or
* a free **MongoDB Atlas** cluster (see §3), pasted into `MONGODB_URI`.

Then:

```bash
npm run api:seed     # creates demo@fitdream.app / Demo@1234 with 4 weeks of data
npm run api:dev      # API on http://localhost:4000  (Swagger docs: http://localhost:4000/docs)
npm run mobile       # Expo dev server — scan the QR code with Expo Go
```

The app finds the API automatically (it uses your PC's IP from the Expo dev server, port 4000).
If it can't, set `EXPO_PUBLIC_API_URL=http://<your-pc-ip>:4000/api/v1` in `apps/mobile/.env` and restart `npm run mobile`.
On Windows, allow Node.js through the firewall for private networks the first time.

Log in with **demo@fitdream.app / Demo@1234** (there is also a "Use demo account" button in development builds).

---

## 2. Environment variables (`apps/api/.env`)

| Variable | Required | What it is |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB connection string |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | yes | Long random strings (≥32 chars). Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_ACCESS_TTL_SEC` / `JWT_REFRESH_TTL_DAYS` | no | Defaults 900 s / 30 days |
| `MOCK_AI` | no | `true` = fake AI (no key needed). `false` = real Claude |
| `ANTHROPIC_API_KEY` | when `MOCK_AI=false` | Claude API key |
| `CLAUDE_MODEL_PLAN` | when `MOCK_AI=false` | Model for plans / physique / progress (e.g. `claude-opus-5-5`) |
| `CLAUDE_MODEL_FAST` | when `MOCK_AI=false` | Model for food photos / coach / summaries (e.g. `claude-haiku-5-5`) |
| `AI_DAILY_CAP` | no | AI calls per user per day (default 30) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | production | Private photo storage. If unset in development, photos are stored on local disk |
| `MAIL_DRIVER` | no | `console` (dev: reset emails are printed in the API log) or `smtp` |
| `SMTP_URL`, `MAIL_FROM` | production | e.g. `smtps://user:pass@smtp.example.com:465`, `FitDream <no-reply@yourdomain>` |
| `APP_RESET_URL` | no | Deep link used in reset emails (default `fitdream://reset-password`) |
| `CORS_ORIGINS`, `PORT`, `PUBLIC_API_URL`, `NODE_ENV` | no | See `.env.example` |

Never commit `.env`. Only `.env.example` is in git.

---

## 3. Free MongoDB Atlas setup

1. Sign up at **https://www.mongodb.com/cloud/atlas/register** → create a **free M0** cluster (pick a region near you, e.g. Mumbai).
2. **Database Access** → *Add new database user* → username + password (save them).
3. **Network Access** → *Add IP address* → *Add current IP* (or `0.0.0.0/0` for testing only).
4. **Database → Connect → Drivers** → copy the string `mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/`.
5. Put it in `apps/api/.env`, adding the database name:
   `MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/fitdream?retryWrites=true&w=majority`
   (URL-encode special characters in the password, e.g. `@` → `%40`.)

## 4. Free Cloudinary setup (private photos)

1. Sign up at **https://cloudinary.com/users/register_free**.
2. Open the **Dashboard** (or *Settings → API Keys*). Copy:
   * **Cloud name** → `CLOUDINARY_CLOUD_NAME`
   * **API Key** → `CLOUDINARY_API_KEY`
   * **API Secret** → `CLOUDINARY_API_SECRET`
3. That's all — FitDream uploads every photo as `type: authenticated` into `fitdream/{userId}/{physique|meals|progress}/`, stores only the `public_id`, and gives the app signed URLs that expire after ~10 minutes, only after checking the photo belongs to the requesting user.

## 5. Real AI (Claude)

1. Sign in to the **Claude Console** at https://console.anthropic.com → *API Keys* → *Create key*.
2. In `apps/api/.env` set `ANTHROPIC_API_KEY=...`, `CLAUDE_MODEL_PLAN=claude-opus-5-5`, `CLAUDE_MODEL_FAST=claude-haiku-5-5` and `MOCK_AI=false`.
3. Restart the API. Model names always come from env, never from code.

---

## 6. Commands

| Command (repo root) | What it does |
|---|---|
| `npm run api:dev` | API with auto-reload |
| `npm run api:seed` | Demo user + 4 weeks of data (idempotent) |
| `npm run api:test` | Unit + e2e tests (uses an in-memory MongoDB; first run downloads it) |
| `npm run mobile` | Expo dev server |
| `npm run lint` / `npm run typecheck` | Lint / type-check both apps |
| `npm run build -w apps/api` then `npm start -w apps/api` | Production API build + run |

Mobile-only (in `apps/mobile`): `npx expo start --android` / `--ios`, `npx tsc --noEmit`, `npx eslint src`.

If `npm run api:test` hangs on first run, npm may have blocked the MongoDB test binary download: run `node node_modules/mongodb-memory-server/postinstall.js` once.

---

## 7. What's inside

**Backend modules:** auth, users (profile, export, delete account), plans (generation, versions, adaptive cron), workouts (progressive overload), food (photo AI, Open Food Facts barcodes, diary), water-sleep-weight, photos (physique analysis, progress comparison), dashboard (aggregations, streaks, milestones, Sunday AI summary cron), coach, notifications, ai, safety, storage, mail.

**Safety (enforced in code after every AI response):** minimum 1500 kcal (men) / 1200 kcal (women); max 1 kg/week loss; under-18s get no calorie deficit + "talk to a doctor"; heart disease, diabetes, pregnancy or eating disorder → "consult your doctor first" + conservative training; exercises swapped to match your equipment; body-fat %, celebrity promises, extreme-diet and shaming language removed; physique timelines include genetics and are at least 8 weeks.

**Security & privacy:** bcrypt passwords; short-lived JWT access tokens + rotating refresh tokens stored hashed with reuse detection; password reset tokens hashed, single-use, 30 min; helmet, CORS allow-list, DTO validation (whitelist), rejection of `$`/dotted keys (NoSQL injection); rate limits + per-user daily AI cap; images resized to ≤1024 px on device and checked by size, MIME type and magic bytes on the server; photos and health data never logged; tokens on device in the OS keychain (expo-secure-store); "Delete my account" removes every Cloudinary asset and every MongoDB document; "Export my data" returns everything as JSON.

**Mobile:** dark-first glass design system (violet → cyan + orange), Outfit / Inter / Noto Sans Devanagari, Reanimated motion that respects reduce-motion, haptics, skeleton / empty / error states, 44 pt targets and screen-reader labels, offline queue for logs, local reminders (workout, meals, water, weekly weigh-in) in Hindi/English, 3D scenes (dumbbell hero, streak orb, plan-loading scene, milestone trophy — each < 5k triangles, lazy-loaded, paused off-screen, with animated-SVG fallbacks).

---

## 8. Known limitations

* **Not yet tested on a physical device or simulator.** The mobile app type-checks, lints and bundles for Android, but screens have not been exercised by hand yet — expect small layout fixes.
* **No automated mobile tests.** Business rules (overload, safety, adaptive plan, AI schema validation) are unit-tested in the API.
* **Expo Go vs dev build:** everything used is in Expo Go for SDK 58; if a module misbehaves in Expo Go, build a development client (`npx expo run:android`).
* **expo-barcode-scanner** no longer exists in the Expo SDK; barcode scanning uses **expo-camera**'s built-in scanner.
* **NestJS 11** is used (not 12) because Nest 12 is ESM-only and breaks the Jest/ts-jest test setup.
* **Glass blur** is real on iOS; on Android a translucent surface is used (Android blur is expensive in scrolling lists).
* **Dates** are stored as the user's local calendar day (`YYYY-MM-DD`); crons (adaptive plan 03:00, Sunday summary 20:00) run in the server's timezone.
* **Food photo calories are estimates** (can be off by 20%+); the app says so and lets users edit every item.
* **Local photo storage** (`.uploads`) is development-only; production requires Cloudinary and SMTP (the API refuses to start without them when `NODE_ENV=production`).
* **Progress photos** are limited to one every 14 days unless the user confirms ("2–4 weeks works best").
* The **weekly AI summary** cron does not count toward the user's daily AI cap.
