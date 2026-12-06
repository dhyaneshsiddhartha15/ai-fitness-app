import { z } from 'zod';

/**
 * Zod schemas for every structured AI response. AI output is ALWAYS parsed with these
 * before use; invalid output triggers one corrective retry (see AiService.generateJson).
 */

const shortText = (max: number) => z.string().trim().min(1).max(max);
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export const ExerciseSchema = z.object({
  name: shortText(80),
  equipment: z.array(shortText(40)).min(1).max(4),
  sets: z.number().int().min(1).max(8),
  reps: z.number().int().min(1).max(30),
  restSec: z.number().int().min(15).max(300),
  progression: shortText(240),
  notes: z.string().max(240).optional(),
});

export const WorkoutDaySchema = z.object({
  dayOfWeek: z.number().int().min(1).max(7),
  focus: shortText(60),
  durationMin: z.number().int().min(10).max(150),
  exercises: z.array(ExerciseSchema).min(1).max(12),
});

export const PhaseSchema = z.object({
  name: shortText(60),
  fromWeek: z.number().int().min(1).max(52),
  toWeek: z.number().int().min(1).max(52),
  volumeMultiplier: z.number().min(0.5).max(1.5),
  notes: z.string().max(300).default(''),
});

export const MealItemSchema = z.object({
  food: shortText(80),
  quantity: shortText(40),
  calories: z.number().min(0).max(2000),
  proteinG: z.number().min(0).max(200),
});

export const MealSchema = z.object({
  name: shortText(40),
  time: z.string().regex(HHMM),
  items: z.array(MealItemSchema).min(1).max(10),
});

export const DietSchema = z.object({
  calories: z.number().int().min(800).max(5000),
  proteinG: z.number().int().min(20).max(400),
  carbsG: z.number().int().min(0).max(800),
  fatG: z.number().int().min(10).max(250),
  meals: z.array(MealSchema).min(3).max(7),
  tips: z.array(shortText(240)).max(8).default([]),
});

export const RoadmapMonthSchema = z.object({
  month: z.number().int().min(1).max(12),
  title: shortText(80),
  focus: shortText(240),
  milestones: z.array(shortText(160)).min(1).max(5),
});

export const PlanAiSchema = z
  .object({
    title: shortText(80),
    summary: shortText(600),
    workoutDaysPerWeek: z.number().int().min(1).max(7),
    restDaysPerWeek: z.number().int().min(0).max(6),
    whyThisSchedule: shortText(700),
    realisticExpectation: shortText(500),
    weeklyWeightChangeKg: z.number().min(-2).max(1),
    weekTemplate: z.array(WorkoutDaySchema).min(1).max(7),
    phases: z.array(PhaseSchema).min(1).max(12),
    diet: DietSchema,
    roadmap: z.array(RoadmapMonthSchema).min(1).max(12),
    safetyNotes: z.array(shortText(300)).max(8).default([]),
  })
  .superRefine((p, ctx) => {
    if (p.workoutDaysPerWeek + p.restDaysPerWeek !== 7)
      ctx.addIssue({
        code: 'custom',
        message: 'workoutDaysPerWeek + restDaysPerWeek must equal 7',
      });
    if (p.weekTemplate.length !== p.workoutDaysPerWeek)
      ctx.addIssue({
        code: 'custom',
        path: ['weekTemplate'],
        message: 'weekTemplate must contain exactly workoutDaysPerWeek days',
      });
    const days = new Set(p.weekTemplate.map((d) => d.dayOfWeek));
    if (days.size !== p.weekTemplate.length)
      ctx.addIssue({
        code: 'custom',
        path: ['weekTemplate'],
        message: 'dayOfWeek values must be unique',
      });
    for (const ph of p.phases)
      if (ph.toWeek < ph.fromWeek)
        ctx.addIssue({ code: 'custom', path: ['phases'], message: 'phase toWeek < fromWeek' });
  });

export const PhysiqueAiSchema = z.object({
  currentDescription: shortText(900),
  dreamDescription: shortText(900),
  musclesToBuild: z.array(shortText(80)).max(10),
  areasToLoseFat: z.array(shortText(80)).max(10),
  timeline: z
    .object({
      minWeeks: z.number().int().min(4).max(260),
      maxWeeks: z.number().int().min(4).max(520),
    })
    .refine((t) => t.maxWeeks >= t.minWeeks, 'maxWeeks must be >= minWeeks'),
  geneticsNote: shortText(500),
  encouragement: shortText(400),
});

export const FoodPhotoAiSchema = z.object({
  items: z
    .array(
      z.object({
        name: shortText(80),
        quantity: shortText(40),
        calories: z.number().min(0).max(3000),
        proteinG: z.number().min(0).max(250),
        carbsG: z.number().min(0).max(500).default(0),
        fatG: z.number().min(0).max(250).default(0),
      }),
    )
    .max(15),
  note: shortText(400),
  confidence: z.enum(['low', 'medium', 'high']),
});

export const ProgressCompareAiSchema = z.object({
  visibleChanges: z.array(shortText(200)).max(8),
  feedback: shortText(800),
  encouragement: shortText(300),
  suggestions: z.array(shortText(200)).max(5),
});

export type PlanAi = z.infer<typeof PlanAiSchema>;
export type PlanExercise = z.infer<typeof ExerciseSchema>;
export type PlanWorkoutDay = z.infer<typeof WorkoutDaySchema>;
export type PlanDiet = z.infer<typeof DietSchema>;
export type PhysiqueAi = z.infer<typeof PhysiqueAiSchema>;
export type FoodPhotoAi = z.infer<typeof FoodPhotoAiSchema>;
export type ProgressCompareAi = z.infer<typeof ProgressCompareAiSchema>;
