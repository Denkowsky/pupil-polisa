import { z } from 'zod';
import { HISTORY_MAX, QUESTION_MAX } from '@/lib/advisor';

/** Osobno od `advisor.ts`, żeby biblioteka walidacji nie trafiała do skryptów strony publicznej. */
export const advisorRequest = z.object({
  question: z.string().trim().min(3).max(QUESTION_MAX),
  path: z.string().max(200).default('/'),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().trim().min(1).max(4000) })).max(HISTORY_MAX).default([]),
});
export type AdvisorRequest = z.infer<typeof advisorRequest>;
