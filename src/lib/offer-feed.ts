import { z } from 'zod';
import { describeIssue } from '@/lib/offer-form';
import { INSURER_VERIFIABLE_FIELDS } from '@/content/schema';
import { EMPTY_OFFER, canonical, offerInputSchema, toOfferInput, type OfferInput } from '@/lib/offer-input';
import { normalizeForSearch } from '@/lib/search';

/** Wspólny format paczki ofert: ręczny import pliku i odpowiedź sieci partnerskiej. */
export const FEED_LIMIT_BYTES = 256 * 1024;
export const FEED_LIMIT_RECORDS = 100;
export const PREVIEW_MINUTES = 30;
export const MAX_AGE_HOURS = 72;

const externalId = z.string().trim().min(1).max(80).regex(/^[a-zA-Z0-9._-]+$/);
const moment = z.iso.datetime({ offset: true });
const recordBase = { externalId, updatedAt: moment, validUntil: moment.nullable().default(null) };
const envelope = (max: number) => z.object({ schemaVersion: z.literal(1), records: z.array(z.unknown()).min(1).max(max) }).strict();

/** Plik wgrywany ręcznie musi podać wszystkie warunki wprost: brak klucza to błąd, a `null` znaczy „nie podano”. */
const fileRecord = z.object({ ...recordBase, offer: offerInputSchema }).strict();
/** Sieć zna zwykle tylko nazwę, link i część warunków. Resztę bierzemy z katalogu. */
const partnerRecord = z
  .object({ ...recordBase, offer: offerInputSchema.partial().required({ insurerName: true, productName: true, affiliateUrl: true }) })
  .strict();

export interface FeedRecord {
  /** Numer rekordu w paczce, od 1. */
  index: number;
  externalId: string;
  updatedAt: string;
  validUntil: string | null;
  input: OfferInput;
}
export interface FeedIssue {
  index: number;
  externalId: string;
  messages: string[];
}
export type ImportAction = 'new' | 'update' | 'unchanged';
export interface ImportEntry extends FeedRecord {
  action: ImportAction;
  slug: string | null;
  revision: number | null;
  previous: { input: OfferInput; validUntil: string | null } | null;
}
export interface ImportPlan {
  total: number;
  entries: ImportEntry[];
  errors: FeedIssue[];
}
export interface ImportCounts {
  created: number;
  updated: number;
  unchanged: number;
  rejected: number;
}
export type ImportStatus = 'preview' | 'applied' | 'rejected' | 'expired';
export interface ImportPreview {
  id: string;
  status: ImportStatus;
  startedAt: string;
  expiresAt: string;
  plan: ImportPlan;
  result: ImportCounts | null;
}
export type ImportRun = Omit<ImportPreview, 'plan'> & { counts: ImportCounts; author: string | null };

export const countPlan = (plan: ImportPlan): ImportCounts => ({
  created: plan.entries.filter((e) => e.action === 'new').length,
  updated: plan.entries.filter((e) => e.action === 'update').length,
  unchanged: plan.entries.filter((e) => e.action === 'unchanged').length,
  rejected: plan.errors.length,
});

const iso = (value: string) => new Date(value).toISOString();

function timeProblems(record: { updatedAt: string; validUntil: string | null }, now: Date): string[] {
  const updated = new Date(record.updatedAt).getTime();
  const until = record.validUntil ? new Date(record.validUntil).getTime() : null;
  return [
    updated > now.getTime() + 60_000 && 'updatedAt: Data aktualizacji jest w przyszłości.',
    updated + MAX_AGE_HOURS * 3_600_000 <= now.getTime() && `updatedAt: Dane są starsze niż ${MAX_AGE_HOURS} godziny. Przygotuj aktualną paczkę.`,
    until !== null && until <= now.getTime() && 'validUntil: Oferta straciła już ważność.',
    until !== null && until <= updated && 'validUntil: Koniec ważności musi przypadać po dacie aktualizacji.',
  ].filter((v) => v !== false);
}

export class FeedError extends Error {}

function open(payload: unknown, max: number): unknown[] {
  const parsed = envelope(max).safeParse(payload);
  if (!parsed.success) throw new FeedError(`Paczka musi mieć pola schemaVersion: 1 oraz records z listą od 1 do ${max} ofert.`);
  return parsed.data.records;
}

/** Odrzuca tylko błędne rekordy. Powtórzony identyfikator odrzuca wszystkie swoje wystąpienia. */
export function parseFeed(payload: unknown, now = new Date()): { records: FeedRecord[]; errors: FeedIssue[]; total: number } {
  const rows = open(payload, FEED_LIMIT_RECORDS);
  const ids = rows.map((row) => z.object({ externalId }).safeParse(row).data?.externalId);
  const records: FeedRecord[] = [];
  const errors: FeedIssue[] = [];
  rows.forEach((row, i) => {
    const parsed = fileRecord.safeParse(row);
    const messages = parsed.success
      ? timeProblems(parsed.data, now)
      : parsed.error.issues.map((issue) => (issue.path[0] === 'offer' ? describeIssue({ ...issue, path: issue.path.slice(1) }) : `${issue.path.join('.') || 'rekord'}: ${issue.code === 'unrecognized_keys' ? `Nieznane pola: ${issue.keys.join(', ')}.` : 'Brakuje wartości albo ma zły format.'}`));
    if (ids[i] && ids.filter((id) => id === ids[i]).length > 1) messages.unshift('externalId: Identyfikator powtarza się w paczce.');
    if (messages.length > 0 || !parsed.success) errors.push({ index: i + 1, externalId: ids[i] ?? `rekord ${i + 1}`, messages: [...new Set(messages)] });
    else records.push({ index: i + 1, externalId: parsed.data.externalId, updatedAt: iso(parsed.data.updatedAt), validUntil: parsed.data.validUntil && iso(parsed.data.validUntil), input: toOfferInput(parsed.data.offer) });
  });
  return { records, errors, total: rows.length };
}

/** Ta sama oferta pod innym identyfikatorem: ten sam ubezpieczyciel i produkt. */
export const offerFingerprint = (o: Pick<OfferInput, 'insurerName' | 'productName'>): string => `${normalizeForSearch(o.insurerName)}|${normalizeForSearch(o.productName)}`;

/* ---------------------------------- sieć partnerska ---------------------------------- */

export interface PartnerRecord {
  externalId: string;
  validUntil: string | null;
  /** Tylko pola, które podała sieć. */
  offer: Partial<OfferInput> & Pick<OfferInput, 'insurerName' | 'productName' | 'affiliateUrl'>;
}

/** Odpowiedź sieci przyjmujemy w całości albo wcale: częściowy odczyt wyglądałby jak zniknięcie ofert. */
export function parsePartnerFeed(payload: unknown, now = new Date()): PartnerRecord[] {
  const seen = new Set<string>();
  return open(payload, 1000).map((row, i) => {
    const parsed = partnerRecord.safeParse(row);
    if (!parsed.success) throw new FeedError(`Rekord ${i + 1} z sieci ma nieprawidłowe dane: ${parsed.error.issues.map((x) => x.path.join('.')).join(', ')}.`);
    const { externalId: id, offer, updatedAt, validUntil } = parsed.data;
    if (seen.has(id)) throw new FeedError(`Sieć dwa razy podała ofertę ${id}.`);
    seen.add(id);
    const [problem] = timeProblems({ updatedAt, validUntil: null }, now);
    if (problem) throw new FeedError(`Oferta ${id}. ${problem}`);
    const full = toOfferInput(offerInputSchema.parse({ ...EMPTY_OFFER, ...offer }));
    // Zostawiamy tylko to, co podała sieć, a nie wartości domyślne dopisane przy sprawdzaniu.
    const given = Object.keys((row as { offer: object }).offer);
    return { externalId: id, validUntil: validUntil && iso(validUntil), offer: Object.fromEntries(Object.entries(full).filter(([k]) => given.includes(k))) as unknown as PartnerRecord['offer'] };
  });
}

/**
 * Warunki z sieci nałożone na obecne dane. Opisy zostają, jeśli sieć ich nie podaje.
 * Warunek, który sieć zmieniła, przestaje być potwierdzony w OWU i wraca na listę do sprawdzenia.
 */
export function mergePartner(record: PartnerRecord, current: OfferInput | null): OfferInput {
  const merged = { ...(current ?? EMPTY_OFFER), ...record.offer } as OfferInput;
  if (!current || record.offer.verification) return merged;
  const pending = new Set(current.verification.pendingFields);
  for (const field of INSURER_VERIFIABLE_FIELDS) if (canonical(current[field] ?? null) !== canonical(merged[field] ?? null)) pending.add(field);
  return { ...merged, verification: { ...current.verification, pendingFields: INSURER_VERIFIABLE_FIELDS.filter((f) => pending.has(f)) } };
}

export type SyncAction = 'create' | 'update' | 'unchanged' | 'duplicate';
export interface SyncItem {
  action: SyncAction;
  externalId: string;
  slug: string | null;
  insurerName: string;
  productName: string;
  /** Nazwy zmienionych warunków. */
  changes: string[];
  /** Dlaczego oferta zapisze się jako szkic, a nie od razu na stronie. */
  blockers: string[];
}
export interface SyncPlan {
  hash: string;
  createdAt: string;
  expiresAt: string;
  sourceRecords: number;
  counts: Record<SyncAction, number>;
  items: SyncItem[];
  /** Oferty na stronie, których sieć już nie podaje. */
  withdrawn: { slug: string; productName: string }[];
}
export interface SyncRun {
  action: string;
  createdAt: string;
  author: string | null;
  summary: string;
}

/* --------------------------------------- przykład --------------------------------------- */

export function sampleFeed(now = new Date(), withError = false) {
  const updatedAt = new Date(Math.floor(now.getTime() / 3_600_000) * 3_600_000).toISOString();
  const offer: OfferInput = {
    ...EMPTY_OFFER,
    insurerName: 'Przykładowy Zakład Ubezpieczeń',
    productName: 'Polisa przykładowa Standard',
    mark: 'PS',
    affiliateUrl: 'https://example.com/polisa-standard',
    owuUrl: 'https://example.com/owu.pdf',
    monthlyPremiumFromPLN: { dog: 45, cat: 32 },
    sumInsuredPLN: { min: 5000, max: 20000 },
    deductible: { type: 'percent', value: 15 },
    waitingPeriodDays: { accident: 0, illness: 30, orthopedic: 180 },
    entryBeforeBirthday: { dog: 9, cat: 10 },
    coversChronicConditions: true,
    coversCongenitalConditions: false,
    thirdPartyLiability: 'optional',
    medicationLimitPLN: 1500,
    bestFor: 'Przykładowy opis z paczki testowej. Nie publikuj tej oferty.',
    pros: ['Przykładowa mocna strona'],
    cons: ['Przykładowe ograniczenie'],
    claimProcessSummary: 'Przykładowy opis zgłaszania szkody.',
  };
  const { deductible: _missing, ...incomplete } = offer;
  return {
    schemaVersion: 1,
    records: [
      { externalId: 'przyklad-standard', updatedAt, validUntil: null, offer },
      { externalId: 'przyklad-koty', updatedAt, validUntil: null, offer: { ...offer, productName: 'Polisa przykładowa Koty', mark: 'PK', species: ['cat'], monthlyPremiumFromPLN: { cat: 28 }, entryBeforeBirthday: { cat: 10 }, affiliateUrl: 'https://example.com/polisa-koty' } },
      ...(withError ? [{ externalId: 'przyklad-niepelny', updatedAt, validUntil: null, offer: incomplete }] : []),
    ],
  };
}
