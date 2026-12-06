import type { Language } from '../../users/schemas/user.schema';
import { JSON_RULE, languageRule, SAFETY_PREAMBLE } from './common';

export const PHYSIQUE_PROMPT_VERSION = 'physique.v1';

const SCHEMA = `{
  "currentDescription": string (<= 900 chars, neutral and kind description of the first photo's physique),
  "dreamDescription": string (<= 900 chars, description of the goal physique in the second photo),
  "musclesToBuild": [ string ] (muscle groups),
  "areasToLoseFat": [ string ] (body areas, may be empty),
  "timeline": { "minWeeks": int, "maxWeeks": int } (realistic range for a natural trainee),
  "geneticsNote": string (explain that genetics affect fat distribution, muscle shape and pace),
  "encouragement": string
}`;

export function physiqueSystemPrompt(lang: Language): string {
  return [
    SAFETY_PREAMBLE,
    'You compare two photos: image 1 is the user now, image 2 is their goal ("dream") physique.',
    'Describe both and the gap: which muscles to build and where to lose fat. Use visual terms only (e.g. "more defined shoulders").',
    'NEVER give a body-fat percentage or number. NEVER promise they will look like the person in image 2 or any celebrity.',
    'Always mention genetics and give a realistic timeline range in weeks. If an image is not a body photo, say so kindly in the descriptions.',
    languageRule(lang),
    JSON_RULE,
    `Schema:\n${SCHEMA}`,
  ].join('\n\n');
}

export function physiqueUserPrompt(p: {
  gender: string;
  age: number;
  level: string;
  goal: string;
}): string {
  return `User context: ${p.gender}, age ${p.age}, ${p.level} level, goal ${p.goal}. Image 1 = current, image 2 = dream.`;
}
