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

/** Odwrotność `parseOffer`: to, co zapisujemy w bazie. JSON zamienia daty na tekst i usuwa puste klucze. */
export function toOfferInput(offer: z.output<typeof offerInputSchema> & { slug?: string }): OfferInput {
  const { slug: _slug, ...data } = offer;
  const { status: _status, checkedAt, ...verification } = data.verification;
  return JSON.parse(JSON.stringify({ ...data, verification: { ...verification, checkedAt: checkedAt?.toISOString().slice(0, 10) } })) as OfferInput;
}

const sorted = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(sorted)
    : value !== null && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sorted(v)]))
      : value;
/** Zapis niezależny od kolejności kluczy, do porównań i sum kontrolnych. */
export const canonical = (value: unknown): string => JSON.stringify(sorted(value));
export const sameOffer = (a: OfferInput, b: OfferInput): boolean => canonical(toOfferInput(offerInputSchema.parse(a))) === canonical(toOfferInput(offerInputSchema.parse(b)));

/** Oferta bez żadnych warunków: punkt wyjścia dla danych, które źródło podaje tylko częściowo. */
export const EMPTY_OFFER: Omit<OfferInput, 'insurerName' | 'productName' | 'affiliateUrl'> = {
  species: ['dog', 'cat'],
  productType: 'insurance',
  mark: '?',
  monthlyPremiumFromPLN: {},
  sumInsuredPLN: null,
  deductible: null,
  waitingPeriodDays: { accident: null, illness: null },
  entryBeforeBirthday: {},
  coversChronicConditions: null,
  coversCongenitalConditions: null,
  thirdPartyLiability: null,
  pros: [],
  cons: [],
  bestFor: '',
  claimProcessSummary: '',
  faq: [],
  example: '',
  additionalCosts: '',
  notes: {},
  verification: { pendingFields: [...INSURER_VERIFIABLE_FIELDS], sources: [], notes: '' },
};

export type OfferStatus = 'draft' | 'published' | 'archived';
export interface AdminOffer {
  /** Adres logo z modułu Media. */
  logo?: string | undefined;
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
