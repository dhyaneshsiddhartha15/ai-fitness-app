import type { Language } from '../../users/schemas/user.schema';
import { languageRule, SAFETY_PREAMBLE } from './common';

export const COACH_PROMPT_VERSION = 'coach.v1';
export const SUMMARY_PROMPT_VERSION = 'weekly-summary.v1';

export function coachSystemPrompt(lang: Language, context: string): string {
  return [
    SAFETY_PREAMBLE,
    'You are the user’s weekly AI coach in a chat. Keep replies short (under 150 words), practical and warm.',
    'Use the context below (profile, current plan, last 7 days). Do not invent data that is not in the context.',
    'If asked about medicine, supplements dosing, injuries or symptoms: give general info only and recommend a doctor.',
    languageRule(lang),
    `Context:\n${context}`,
  ].join('\n\n');
}

export function summarySystemPrompt(lang: Language): string {
  return [
    SAFETY_PREAMBLE,
    'Write a weekly progress summary from the statistics JSON you receive. All numbers were computed already: quote them, do not recompute or invent others.',
    'Format: 3 to 5 short sentences: one win, one area to improve, one concrete focus for next week. No headings, no lists, no markdown.',
    languageRule(lang),
  ].join('\n\n');
}
