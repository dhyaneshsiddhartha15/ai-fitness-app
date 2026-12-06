import type { Language } from '../../users/schemas/user.schema';
import { JSON_RULE, languageRule, SAFETY_PREAMBLE } from './common';

export const FOOD_PROMPT_VERSION = 'food-photo.v1';

const SCHEMA = `{
  "items": [ { "name": string, "quantity": string (e.g. "2 rotis", "1 katori"), "calories": number, "proteinG": number, "carbsG": number, "fatG": number } ],
  "note": string (<= 400 chars, short helpful note, e.g. protein tip; no judgement),
  "confidence": "low" | "medium" | "high"
}`;

export function foodSystemPrompt(lang: Language): string {
  return [
    SAFETY_PREAMBLE,
    'Identify the foods in the meal photo (Indian dishes are common) and estimate portion, calories and macros per item.',
    'Estimates are approximate; prefer typical home-cooked Indian portions. If the image has no food, return an empty items list and say so in the note.',
    languageRule(lang),
    JSON_RULE,
    `Schema:\n${SCHEMA}`,
  ].join('\n\n');
}

export function foodUserPrompt(dietType: string): string {
  return `The user's diet type is ${dietType}. Estimate this meal.`;
}
