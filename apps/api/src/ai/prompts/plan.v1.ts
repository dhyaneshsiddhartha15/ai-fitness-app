import type { Language } from '../../users/schemas/user.schema';
import { JSON_RULE, languageRule, SAFETY_PREAMBLE } from './common';

export const PLAN_PROMPT_VERSION = 'plan.v1';

export interface PlanPromptInput {
  language: Language;
  durationWeeks: number;
  profile: {
    age: number;
    gender: string;
    heightCm: number;
    weightKg: number;
    targetWeightKg: number | null;
    level: string;
    dietType: string;
    goal: string;
    mode: string;
    equipment: string[];
    conditions: string[];
    injuries: string;
  };
  minCalories: number;
  minWeeklyChangeKg: number;
  physiqueGap: { musclesToBuild: string[]; areasToLoseFat: string[] } | null;
  /** For adaptive regeneration: what to change and why. */
  adjustmentNote?: string;
}

const SCHEMA = `{
  "title": string,
  "summary": string (<= 600 chars),
  "workoutDaysPerWeek": integer 1-7,
  "restDaysPerWeek": integer 0-6 (workoutDaysPerWeek + restDaysPerWeek = 7),
  "whyThisSchedule": string (<= 700 chars: how many days per week are needed to move toward the dream physique in the chosen duration, and why),
  "realisticExpectation": string (<= 500 chars: honest expectation for this duration, mention genetics and consistency),
  "weeklyWeightChangeKg": number (negative = loss; never below -1),
  "weekTemplate": [ exactly workoutDaysPerWeek items: {
      "dayOfWeek": integer 1-7 (1 = Monday, unique),
      "focus": string, "durationMin": integer,
      "exercises": [ { "name": string, "equipment": [ from the user's equipment list only ], "sets": int 1-8, "reps": int 1-30, "restSec": int 15-300, "progression": string, "notes"?: string } ]
  } ],
  "phases": [ { "name": string, "fromWeek": int, "toWeek": int, "volumeMultiplier": number 0.5-1.5, "notes": string } ] (cover week 1 to the last week),
  "diet": { "calories": int, "proteinG": int, "carbsG": int, "fatG": int,
            "meals": [ 3-7 items: { "name": string, "time": "HH:MM", "items": [ { "food": string, "quantity": string, "calories": number, "proteinG": number } ] } ],
            "tips": [ string ] },
  "roadmap": [ one item per month: { "month": int, "title": string, "focus": string, "milestones": [ 1-5 strings ] } ],
  "safetyNotes": [ string ]
}`;

export function planSystemPrompt(lang: Language): string {
  return [
    SAFETY_PREAMBLE,
    'You design safe, progressive training and Indian diet plans.',
    'Diet rules: use common Indian foods (roti, rice, dal, sabzi, paneer, curd, sprouts, poha, idli, dosa, chana, rajma, eggs, chicken, fish as allowed).',
    'veg = no meat, fish or eggs (dairy allowed). eggetarian = veg + eggs. non_veg = everything.',
    'Exercises MUST only use equipment from the user’s list ("bodyweight" is always available).',
    'Respect injuries: avoid loading painful joints and offer gentle alternatives.',
    languageRule(lang),
    JSON_RULE,
    `Schema:\n${SCHEMA}`,
  ].join('\n\n');
}

export function planUserPrompt(input: PlanPromptInput): string {
  const months = Math.min(12, Math.ceil(input.durationWeeks / 4.345));
  return [
    `Create a ${input.durationWeeks}-week plan (${months} month roadmap).`,
    `User profile (JSON): ${JSON.stringify(input.profile)}`,
    input.physiqueGap
      ? `Physique gap from photo analysis: build ${input.physiqueGap.musclesToBuild.join(', ') || 'overall muscle'}; reduce fat around ${input.physiqueGap.areasToLoseFat.join(', ') || 'n/a'}.`
      : 'No physique photos were analysed.',
    `Hard limits: daily calories >= ${input.minCalories}; weeklyWeightChangeKg >= ${input.minWeeklyChangeKg}.`,
    input.adjustmentNote ? `Adjustment requested: ${input.adjustmentNote}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
