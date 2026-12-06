import { z } from 'zod';

const bool = z
  .string()
  .optional()
  .transform((v) => v === 'true' || v === '1');

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGINS: z.string().default(''),
  PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_TTL_SEC: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  ANTHROPIC_API_KEY: z.string().optional().default(''),
  CLAUDE_MODEL_PLAN: z.string().default(''),
  CLAUDE_MODEL_FAST: z.string().default(''),
  MOCK_AI: bool,
  AI_DAILY_CAP: z.coerce.number().int().positive().default(30),
  MAIL_DRIVER: z.enum(['console', 'smtp']).default('console'),
  SMTP_URL: z.string().optional().default(''),
  MAIL_FROM: z.string().default('FitDream <no-reply@fitdream.app>'),
  APP_RESET_URL: z.string().default('fitdream://reset-password'),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

/** Parse and validate process.env once. Throws with a readable message on invalid config. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  if (cached && source === process.env) return cached;
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const env = parsed.data;
  if (!env.MOCK_AI) {
    if (!env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is required when MOCK_AI=false');
    if (!env.CLAUDE_MODEL_PLAN || !env.CLAUDE_MODEL_FAST)
      throw new Error('CLAUDE_MODEL_PLAN and CLAUDE_MODEL_FAST are required when MOCK_AI=false');
  }
  if (env.NODE_ENV === 'production' && !hasCloudinary(env))
    throw new Error('Cloudinary credentials are required in production');
  if (env.NODE_ENV === 'production' && env.MAIL_DRIVER !== 'smtp')
    throw new Error('MAIL_DRIVER=smtp is required in production');
  if (source === process.env) cached = env;
  return env;
}

export function hasCloudinary(env: Env): boolean {
  return Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}

/** For tests: reset the cache after mutating process.env. */
export function resetEnvCache(): void {
  cached = null;
}
