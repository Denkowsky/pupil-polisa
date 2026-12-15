import { insurerParams } from '@/lib/insurers';
import { hasNewVersion, isExpired, parseOffer, publishBlockers, type AdminOffer, type OfferInput } from '@/lib/offer-input';
import { FIELD_LABELS } from '@/lib/offers';

export type ReviewCategory = 'costs' | 'freshness' | 'links' | 'other';
export interface ReviewIssue {
  category: ReviewCategory;
  /** `action`: trzeba sprawdzić. `note`: informacja, oferta może zostać bez zmian. */
  severity: 'action' | 'note';
  message: string;
}

const DAY = 86_400_000;
const STALE_DAYS = 90;
const COST_FIELDS = ['monthlyPremiumFromPLN', 'sumInsuredPLN', 'deductible', 'medicationLimitPLN'];
const LINK_FIELDS = ['affiliateUrl', 'owuUrl'];

/** Sygnały do ręcznej kontroli. Nie blokują publikacji i nie są oceną produktu. */
export function reviewOffer(offer: AdminOffer, now = new Date()): ReviewIssue[] {
  const { input } = offer;
  const issues: ReviewIssue[] = [];
  const add = (category: ReviewCategory, message: string, severity: ReviewIssue['severity'] = 'action') => issues.push({ category, severity, message });
  const pending = input.verification.pendingFields;
  const toConfirm = (category: ReviewCategory, fields: string[]) => {
    const list = pending.filter((f) => fields.includes(f));
    if (list.length > 0) add(category, `Do potwierdzenia: ${list.map((f) => FIELD_LABELS[f]).join(', ')}`);
  };

  const { dog, cat } = input.monthlyPremiumFromPLN ?? {};
  if (dog === undefined && cat === undefined) add('costs', 'Nie podano składki, strona pokaże „Cena po wycenie”', 'note');
  if (input.sumInsuredPLN === null) add('costs', 'Nie podano sumy ubezpieczenia');
  if (input.deductible === null) add('costs', 'Nie podano udziału własnego');
  if (input.productType === 'vet-subscription' && !input.additionalCosts?.trim()) add('costs', 'Nie opisano opłaty za abonament');
  toConfirm('costs', COST_FIELDS);

  if (offer.publishedExpired) add('freshness', 'Opublikowana wersja straciła ważność i nie jest widoczna na stronie');
  else if (isExpired(offer.validUntil, now)) add('freshness', 'Data ważności szkicu minęła');
  if (!offer.validUntil) add('freshness', 'Nie podano daty ważności', 'note');
  if (!input.verification.checkedAt) add('freshness', 'Nie podano daty sprawdzenia w OWU');
  else if (now.getTime() - new Date(input.verification.checkedAt).getTime() > STALE_DAYS * DAY) add('freshness', `Od sprawdzenia w OWU minęło ponad ${STALE_DAYS} dni`);

  if (!input.owuUrl) add('links', 'Nie podano linku do OWU');
  if (URL.canParse(input.affiliateUrl) && new URL(input.affiliateUrl).pathname === '/') add('links', 'Link prowadzi na stronę główną, a nie do oferty', 'note');
  toConfirm('links', LINK_FIELDS);

  if ((input.verification.sources ?? []).length === 0) add('other', 'Nie podano źródeł danych');
  toConfirm('other', pending.filter((f) => !COST_FIELDS.includes(f) && !LINK_FIELDS.includes(f)));
  if (input.faq.length === 0) add('other', 'Nie ma pytań i odpowiedzi', 'note');
  return issues;
}

export const needsAction = (issues: ReviewIssue[]) => issues.some((i) => i.severity === 'action');
export const onlyNotes = (issues: ReviewIssue[]) => issues.length > 0 && !needsAction(issues);

export interface ReviewedOffer {
  offer: AdminOffer;
  issues: ReviewIssue[];
}

const active = ({ offer }: ReviewedOffer) => offer.status !== 'archived';
const inCategory = (category: ReviewCategory) => (r: ReviewedOffer) => active(r) && r.issues.some((i) => i.category === category && i.severity === 'action');

export const OFFER_VIEWS = {
  all: { label: 'Wszystkie', match: () => true },
  review: { label: 'Do weryfikacji', match: (r) => active(r) && needsAction(r.issues) },
  costs: { label: 'Koszty', match: inCategory('costs') },
  freshness: { label: 'Aktualność', match: inCategory('freshness') },
  links: { label: 'Linki', match: inCategory('links') },
  notes: { label: 'Tylko informacje', match: (r) => active(r) && onlyNotes(r.issues) },
  published: { label: 'Opublikowane', match: ({ offer }) => offer.status === 'published' && !offer.publishedExpired },
  pending: { label: 'Nowe wersje', match: ({ offer }) => hasNewVersion(offer) },
  draft: { label: 'Szkice', match: ({ offer }) => offer.status === 'draft' },
  expired: { label: 'Wygasłe', match: ({ offer }) => offer.publishedExpired },
  archived: { label: 'Wycofane', match: ({ offer }) => offer.status === 'archived' },
} satisfies Record<string, { label: string; match: (r: ReviewedOffer) => boolean }>;
export type OfferView = keyof typeof OFFER_VIEWS;

export const canPublish = (offer: AdminOffer, now = new Date()): boolean =>
  (offer.status !== 'published' || offer.revision !== offer.publishedRevision) && publishBlockers(offer.input, offer.validUntil, now).length === 0;

export interface Change {
  label: string;
  before: string;
  after: string;
}

/** Wszystkie warunki wersji w postaci do przeczytania. Używane w podglądzie, historii i porównaniu. */
export function offerRows(slug: string, input: OfferInput, validUntil: string | null): { label: string; value: string }[] {
  const d = parseOffer(slug, input);
  const text = (value: string | undefined) => value?.trim() || 'nie podano';
  return [
    { label: 'Nazwa produktu', value: d.productName },
    ...insurerParams(d).map((p) => ({ label: p.label, value: p.note ? `${p.value} (${p.note})` : p.value })),
    { label: 'Link do oferty', value: d.affiliateUrl },
    { label: 'Link do OWU', value: text(d.owuUrl) },
    { label: 'Komu pasuje', value: text(d.bestFor) },
    { label: 'Mocne strony', value: text(d.pros.join('\n')) },
    { label: 'Ograniczenia', value: text(d.cons.join('\n')) },
    { label: 'Zgłoszenie szkody', value: text(d.claimProcessSummary) },
    { label: 'Dodatkowe opłaty', value: text(d.additionalCosts) },
    { label: 'Przykład', value: text(d.example) },
    { label: 'Pytania i odpowiedzi', value: text(d.faq.map((f) => `${f.question}\n${f.answer}`).join('\n\n')) },
    { label: 'Do potwierdzenia w OWU', value: d.verification.pendingFields.map((f) => FIELD_LABELS[f]).join(', ') || 'nic' },
    { label: 'Sprawdzono w OWU', value: text(input.verification.checkedAt?.slice(0, 10)) },
    { label: 'Źródła', value: text(d.verification.sources.join('\n')) },
    { label: 'Notatki redakcji', value: text(d.verification.notes) },
    { label: 'Ważna do', value: validUntil ? formatMoment(validUntil) : 'nie podano' },
  ];
}

const moment = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Warsaw' });
export const formatMoment = (iso: string): string => moment.format(new Date(iso));

/** Różnice między wersją na stronie a szkicem. `null`: oferta nie była jeszcze publikowana. */
export const offerChanges = (offer: AdminOffer): Change[] | null => offer.published && diffTerms(offer.published, offer);

export interface Terms {
  input: OfferInput;
  validUntil: string | null;
}
export function diffTerms(before: Terms, after: Terms): Change[] {
  const old = offerRows('oferta', before.input, before.validUntil);
  return offerRows('oferta', after.input, after.validUntil)
    .map((row, i) => ({ label: row.label, before: old[i]!.value, after: row.value }))
    .filter((c) => c.before !== c.after);
}
