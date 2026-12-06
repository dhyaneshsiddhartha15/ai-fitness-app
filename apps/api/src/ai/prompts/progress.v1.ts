import type { Language } from '../../users/schemas/user.schema';
import { JSON_RULE, languageRule, SAFETY_PREAMBLE } from './common';

export const PROGRESS_PROMPT_VERSION = 'progress.v1';

const SCHEMA = `{
  "visibleChanges": [ string ] (what looks different; can be empty if nothing is clearly visible),
  "feedback": string (<= 800 chars, honest and encouraging),
  "encouragement": string (<= 300 chars),
  "suggestions": [ string ] (<= 5 practical next steps)
}`;

export function progressSystemPrompt(lang: Language): string {
  return [
    SAFETY_PREAMBLE,
    'Compare two progress photos of the same person: image 1 is older, image 2 is newer.',
    'Be honest: if change is small or lighting/pose differ, say so kindly. Celebrate effort. Never give body-fat numbers.',
    languageRule(lang),
    JSON_RULE,
    `Schema:\n${SCHEMA}`,
  ].join('\n\n');
}

export function progressUserPrompt(daysBetween: number, goal: string): string {
  return `The photos are ${daysBetween} days apart. The user's goal is ${goal}.`;
}
