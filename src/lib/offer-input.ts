import { z } from 'zod';
import { INSURER_VERIFIABLE_FIELDS, insurerSchema, type InsurerData } from '@/content/schema';

/**
 * Dane oferty zapisywane w panelu. Puste pole to `null` albo brak klucza i oznacza „nie podano”, nigdy zero.
 * Szkic może być niepełny; czego brakuje do publikacji, mówi `publishBlockers`.
 */
export const offerInputSchema = insurerSchema
  .omit({ slug: true })
  .extend({ insurerName: z.string().trim().min(2).max(80), productName: z.string().trim().min(3).max(120), distributor: z.string().trim().max(80).optional() })
  .strict();

/** Postać zapisywana w bazie i przesyłana w JSON: daty jako tekst, bez pól wyliczanych. */
export type OfferInput = Omit<z.input<typeof offerInputSchema>, 'verification'> & {
  verification: { pendingFields: VerifiableField[]; checkedAt?: string | undefined; sources: string[]; notes: string };
};
export type VerifiableField = (typeof INSURER_VERIFIABLE_FIELDS)[number];

export const parseOffer = (slug: string, input: unknown): InsurerData => ({ slug, ...offerInputSchema.parse(input) });

/** Odwrotność `parseOffer`: to, co zapisujemy w bazie. */
export function toOfferInput({ slug: _slug, ...data }: InsurerData): OfferInput {
  const { status: _status, checkedAt, ...verification } = data.verification;
  return { ...data, verification: { ...verification, ...(checkedAt && { checkedAt: checkedAt.toISOString().slice(0, 10) }) } };
}

export type OfferStatus = 'draft' | 'published' | 'archived';
export interface AdminOffer {
  slug: string;
  status: OfferStatus;
  revision: number;
  publishedRevision: number | null;
  input: OfferInput;
  validUntil: string | null;
  savedAt: string;
  /** Warunki widoczne dziś na stronie, do porównania ze szkicem. */
  published: { input: OfferInput; validUntil: string | null } | null;
  publishedExpired: boolean;
}
export interface OfferVersion {
  version: number;
  input: OfferInput;
  validUntil: string | null;
  author: string | null;
  createdAt: string;
  publishedAt: string | null;
}

export const isExpired = (validUntil: string | null, now = new Date()): boolean => validUntil !== null && new Date(validUntil) <= now;
/** Szkic nowszy niż strona. Wycofane oferty nie czekają na publikację. */
export const hasNewVersion = (o: AdminOffer): boolean => o.status !== 'archived' && o.revision !== o.publishedRevision;

/** Powody, dla których wersji nie można opublikować. Parametry mogą zostać puste, opis oferty nie. */
export function publishBlockers(input: OfferInput, validUntil: string | null, now = new Date()): string[] {
  return [
    isExpired(validUntil, now) && 'Data ważności minęła. Zapisz aktualną.',
    !input.bestFor.trim() && 'Brakuje opisu „Komu pasuje”.',
    input.pros.length === 0 && 'Brakuje co najmniej jednej mocnej strony.',
    input.cons.length === 0 && 'Brakuje co najmniej jednego ograniczenia.',
    !input.claimProcessSummary.trim() && 'Brakuje opisu zgłaszania szkody.',
  ].filter((v) => v !== false);
}

const LETTERS: Record<string, string> = { ł: 'l', Ł: 'l' };
export const slugify = (text: string): string =>
  text
    .replace(/[łŁ]/g, (c) => LETTERS[c]!)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '') || 'oferta';
