import { z } from 'zod';

/** Reguły AI Doradcy wspólne dla przeglądarki i serwera. */
export const QUESTION_MAX = 500;
/** Tyle ostatnich wiadomości model dostaje jako kontekst rozmowy. */
export const HISTORY_MAX = 6;
export const OFFERS_MAX = 3;

export const ADVISOR_TOPICS = {
  skladka: 'Składka i opłaty',
  zakres: 'Zakres i limity',
  karencje: 'Karencje',
  wiek: 'Wiek zwierzęcia',
  choroby: 'Choroby i wady',
  porownanie: 'Porównanie ofert',
  szkoda: 'Zgłoszenie szkody',
  inne: 'Inne',
  'poza-tematem': 'Poza tematem',
} as const;
export type AdvisorTopic = keyof typeof ADVISOR_TOPICS;

export const advisorRequest = z.object({
  question: z.string().trim().min(3).max(QUESTION_MAX),
  path: z.string().max(200).default('/'),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().trim().min(1).max(4000) })).max(HISTORY_MAX).default([]),
});
export type AdvisorRequest = z.infer<typeof advisorRequest>;

export interface AdvisorOffer {
  slug: string;
  name: string;
  insurer: string;
  price: string;
  facts: string[];
}
export interface AdvisorReply {
  answer: string;
  offers: AdvisorOffer[];
}

/** Usuwa z pytania to, co mogłoby wskazać konkretną osobę: e-mail, telefon, PESEL, numer konta albo mikroczipa. */
export const redact = (text: string): string =>
  text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[e-mail]')
    .replace(/(?:\+?\d[\s-]?){9,}/g, (match) => `[numer]${/\s$/.test(match) ? ' ' : ''}`)
    .replace(/\s+/g, ' ')
    .trim();

/** „1 500,50” i „1500.5” to ta sama liczba. */
const NUMBER = /\d{1,3}(?:[\s  ]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?/g;
const numbers = (text: string): number[] => (text.match(NUMBER) ?? []).map((n) => Number(n.replace(/[\s  ]/g, '').replace(',', '.')));

/**
 * Liczby z odpowiedzi, których nie ma w danych ani w pytaniu. Model nie może podać kwoty, której nie znamy.
 * Pojedyncze cyfry bez jednostki (np. „2 oferty”) przepuszczamy.
 */
export function unknownNumbers(answer: string, ...sources: string[]): number[] {
  const known = new Set(sources.flatMap(numbers));
  const withUnit = new Set(numbers([...answer.matchAll(/(\d[\d\s  .,]*)(?:zł|%|proc|dni|dzie|mies|lat|rok)/g)].map((m) => m[1]).join(' ; ')));
  return [...new Set(numbers(answer))].filter((n) => !known.has(n) && (n > 9 || withUnit.has(n)));
}

/** Przykładowe pytania zapisane w panelu, każde w osobnym wierszu. */
export const questionList = (text: string): string[] => text.split('\n').map((q) => q.trim()).filter(Boolean).slice(0, 4);
