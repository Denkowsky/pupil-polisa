import type { z } from 'zod';
import { INSURER_VERIFIABLE_FIELDS } from '@/content/schema';
import { offerInputSchema, type OfferInput, type VerifiableField } from '@/lib/offer-input';

/** Formularz trzyma to, co widać w polach: teksty i przełączniki. Puste pole zostaje puste, nie zamienia się w zero. */
export interface OfferForm {
  insurerName: string;
  productName: string;
  distributor: string;
  productType: OfferInput['productType'];
  mark: string;
  dog: boolean;
  cat: boolean;
  affiliateUrl: string;
  owuUrl: string;
  premiumDog: string;
  premiumCat: string;
  sumMin: string;
  sumMax: string;
  sumUnlimited: boolean;
  deductibleType: '' | NonNullable<OfferInput['deductible']>['type'];
  deductibleValue: string;
  deductibleThreshold: string;
  deductibleAmounts: string;
  deductibleRefunds: string;
  waitAccident: string;
  waitIllness: string;
  waitOrthopedic: string;
  beforeDog: string;
  beforeCat: string;
  chronic: '' | 'tak' | 'nie';
  congenital: '' | 'tak' | 'nie';
  liability: '' | NonNullable<OfferInput['thirdPartyLiability']>;
  medication: string;
  notes: Partial<Record<VerifiableField, string>>;
  pending: VerifiableField[];
  bestFor: string;
  pros: string;
  cons: string;
  claim: string;
  additionalCosts: string;
  example: string;
  faq: { question: string; answer: string }[];
  sources: string;
  checkedAt: string;
  editorNotes: string;
  validUntil: string;
}

const str = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
const yesNo = (v: boolean | null) => (v === null ? '' : v ? 'tak' : 'nie');
const pad = (n: number) => String(n).padStart(2, '0');

/** ISO → wartość pola datetime-local w strefie przeglądarki. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const EMPTY_FORM: OfferForm = {
  insurerName: '', productName: '', distributor: '', productType: 'insurance', mark: '', dog: true, cat: true, affiliateUrl: '', owuUrl: '',
  premiumDog: '', premiumCat: '', sumMin: '', sumMax: '', sumUnlimited: false, deductibleType: '', deductibleValue: '', deductibleThreshold: '', deductibleAmounts: '', deductibleRefunds: '',
  waitAccident: '', waitIllness: '', waitOrthopedic: '', beforeDog: '', beforeCat: '', chronic: '', congenital: '', liability: '', medication: '',
  // Nowa oferta zaczyna bez potwierdzonych pól: odznaczamy je dopiero po sprawdzeniu w OWU.
  notes: {}, pending: [...INSURER_VERIFIABLE_FIELDS],
  bestFor: '', pros: '', cons: '', claim: '', additionalCosts: '', example: '', faq: [], sources: '', checkedAt: '', editorNotes: '', validUntil: '',
};

export function formFromOffer(o: OfferInput, validUntil: string | null): OfferForm {
  const d = o.deductible;
  return {
    ...EMPTY_FORM,
    insurerName: o.insurerName,
    productName: o.productName,
    distributor: o.distributor ?? '',
    productType: o.productType,
    mark: o.mark ?? '',
    dog: o.species.includes('dog'),
    cat: o.species.includes('cat'),
    affiliateUrl: o.affiliateUrl,
    owuUrl: o.owuUrl ?? '',
    premiumDog: str(o.monthlyPremiumFromPLN?.dog),
    premiumCat: str(o.monthlyPremiumFromPLN?.cat),
    sumMin: str(o.sumInsuredPLN?.min),
    sumMax: str(o.sumInsuredPLN?.max),
    sumUnlimited: o.sumInsuredPLN?.unlimitedOption ?? false,
    deductibleType: d?.type ?? '',
    deductibleValue: d?.type === 'fixed' ? str(d.valuePLN) : d?.type === 'percent' || d?.type === 'percent-above' ? str(d.value) : '',
    deductibleThreshold: d?.type === 'percent-above' ? str(d.thresholdPLN) : '',
    deductibleAmounts: d?.type === 'choice' ? d.annualPLN.join(', ') : '',
    deductibleRefunds: d?.type === 'choice' ? d.reimbursementPercent.join(', ') : '',
    waitAccident: str(o.waitingPeriodDays.accident),
    waitIllness: str(o.waitingPeriodDays.illness),
    waitOrthopedic: str(o.waitingPeriodDays.orthopedic),
    beforeDog: str(o.entryBeforeBirthday.dog),
    beforeCat: str(o.entryBeforeBirthday.cat),
    chronic: yesNo(o.coversChronicConditions),
    congenital: yesNo(o.coversCongenitalConditions),
    liability: o.thirdPartyLiability ?? '',
    medication: str(o.medicationLimitPLN),
    notes: { ...o.notes },
    pending: [...o.verification.pendingFields],
    bestFor: o.bestFor,
    pros: o.pros.join('\n'),
    cons: o.cons.join('\n'),
    claim: o.claimProcessSummary,
    additionalCosts: o.additionalCosts ?? '',
    example: o.example ?? '',
    faq: o.faq.map((f) => ({ ...f })),
    sources: o.verification.sources.join('\n'),
    checkedAt: o.verification.checkedAt?.slice(0, 10) ?? '',
    editorNotes: o.verification.notes,
    validUntil: toLocalInput(validUntil),
  };
}

const number = (v: string): number | undefined => {
  const clean = v.replace(/[\s ]/g, '').replace(',', '.');
  return clean === '' ? undefined : Number(clean);
};
const lines = (v: string) => v.split('\n').map((l) => l.trim()).filter(Boolean);
const numbers = (v: string) => v.split(/[;,]/).map((p) => p.trim()).filter(Boolean).map((p) => number(p)!);
const bool = (v: '' | 'tak' | 'nie') => (v === '' ? null : v === 'tak');

/** Które pole formularza odpowiada miejscu błędu w danych. Pierwsze pasujące wygrywa. */
const FIELD_OF_PATH: [path: string, field: string, message: string][] = [
  ['insurerName', 'insurerName', 'Podaj ubezpieczyciela, od 2 do 80 znaków.'],
  ['productName', 'productName', 'Podaj nazwę produktu, od 3 do 120 znaków.'],
  ['distributor', 'distributor', 'Skróć nazwę sprzedawcy do 80 znaków.'],
  ['mark', 'mark', 'Podaj symbol, od 1 do 3 znaków, np. PZ.'],
  ['species', 'species', 'Zaznacz psa, kota albo oba zwierzęta.'],
  ['affiliateUrl', 'affiliateUrl', 'Podaj pełny adres oferty, np. https://www.pzu.pl/oferta.'],
  ['owuUrl', 'owuUrl', 'Podaj pełny adres dokumentu, np. https://www.pzu.pl/owu.pdf.'],
  ['monthlyPremiumFromPLN.dog', 'premiumDog', 'Podaj kwotę większą od zera, np. 49,90.'],
  ['monthlyPremiumFromPLN.cat', 'premiumCat', 'Podaj kwotę większą od zera, np. 39,90.'],
  ['sumInsuredPLN.min', 'sumMin', 'Podaj kwotę w pełnych złotych, np. 5000.'],
  ['sumInsuredPLN', 'sumMax', 'Podaj najwyższą sumę w pełnych złotych, nie niższą od najniższej.'],
  ['deductible.thresholdPLN', 'deductibleThreshold', 'Podaj próg w pełnych złotych, np. 2000.'],
  ['deductible.annualPLN', 'deductibleAmounts', 'Podaj kwoty po przecinku, np. 300, 2000.'],
  ['deductible.reimbursementPercent', 'deductibleRefunds', 'Podaj procenty od 1 do 100 po przecinku, np. 70, 80, 90.'],
  ['deductible', 'deductibleValue', 'Podaj wartość: procent od 1 do 50 albo kwotę w pełnych złotych.'],
  ['waitingPeriodDays.accident', 'waitAccident', 'Podaj liczbę dni, np. 14. Zero oznacza brak karencji.'],
  ['waitingPeriodDays.illness', 'waitIllness', 'Podaj liczbę dni, np. 30. Zero oznacza brak karencji.'],
  ['waitingPeriodDays.orthopedic', 'waitOrthopedic', 'Podaj liczbę dni, np. 180. Zero oznacza brak karencji.'],
  ['entryBeforeBirthday.dog', 'beforeDog', 'Podaj numer urodzin, np. 8.'],
  ['entryBeforeBirthday.cat', 'beforeCat', 'Podaj numer urodzin, np. 8.'],
  ['medicationLimitPLN', 'medication', 'Podaj kwotę w pełnych złotych, np. 1000.'],
  ['bestFor', 'bestFor', 'Skróć opis do 220 znaków.'],
  ['pros', 'pros', 'Wpisz do 6 punktów, każdy w osobnym wierszu, od 3 do 160 znaków.'],
  ['cons', 'cons', 'Wpisz do 6 punktów, każdy w osobnym wierszu, od 3 do 180 znaków.'],
  ['claimProcessSummary', 'claim', 'Skróć opis do 400 znaków.'],
  ['additionalCosts', 'additionalCosts', 'Skróć opis do 1000 znaków.'],
  ['example', 'example', 'Skróć przykład do 2000 znaków.'],
  ['verification.sources', 'sources', 'Wpisz do 10 pełnych adresów https://, każdy w osobnym wierszu.'],
  ['verification.checkedAt', 'checkedAt', 'Podaj datę sprawdzenia.'],
  ['verification.notes', 'editorNotes', 'Skróć notatki do 2000 znaków.'],
];

/** Błąd w pliku z ofertami: ścieżka do pola i podpowiedź, co wpisać. */
export function describeIssue(issue: z.core.$ZodIssue): string {
  const path = issue.path.join('.');
  if (issue.code === 'unrecognized_keys') return `Nieznane pola: ${issue.keys.join(', ')}.`;
  const [field, message] = locate(issue);
  return field === 'form' ? message : `${path}: ${message}`;
}

function locate(issue: z.core.$ZodIssue): [field: string, message: string] {
  const [head, index, part] = issue.path;
  if (head === 'faq' && typeof index === 'number')
    return [`faq.${index}.${part === 'answer' ? 'answer' : 'question'}`, part === 'answer' ? 'Odpowiedź musi mieć od 40 do 900 znaków.' : 'Pytanie musi mieć od 10 do 160 znaków.'];
  if (head === 'notes') return [`note.${String(index)}`, 'Dopisek musi mieć od 3 do 120 znaków.'];
  const path = issue.path.join('.');
  const found = FIELD_OF_PATH.find(([p]) => path === p || path.startsWith(`${p}.`));
  return found ? [found[1], found[2]] : ['form', `Sprawdź pole: ${path}.`];
}

export type FormResult = { ok: true; input: OfferInput; validUntil: string | null } | { ok: false; errors: Record<string, string> };

export function offerFromForm(f: OfferForm): FormResult {
  const max = number(f.sumMax);
  const min = number(f.sumMin);
  const value = number(f.deductibleValue);
  const deductible = {
    '': null,
    none: { type: 'none' },
    percent: { type: 'percent', value },
    fixed: { type: 'fixed', valuePLN: value },
    'percent-above': { type: 'percent-above', value, thresholdPLN: number(f.deductibleThreshold) },
    choice: { type: 'choice', annualPLN: numbers(f.deductibleAmounts), reimbursementPercent: numbers(f.deductibleRefunds) },
  }[f.deductibleType];
  const notes = Object.fromEntries(Object.entries(f.notes).map(([k, v]) => [k, v?.trim()]).filter(([, v]) => v));
  const raw = {
    insurerName: f.insurerName,
    productName: f.productName,
    distributor: f.distributor.trim() || undefined,
    productType: f.productType,
    mark: f.mark.trim(),
    species: [f.dog && 'dog', f.cat && 'cat'].filter(Boolean),
    affiliateUrl: f.affiliateUrl.trim(),
    owuUrl: f.owuUrl.trim() || undefined,
    monthlyPremiumFromPLN: { dog: f.dog ? number(f.premiumDog) : undefined, cat: f.cat ? number(f.premiumCat) : undefined },
    sumInsuredPLN: max === undefined && min === undefined && !f.sumUnlimited ? null : { min: min ?? max, max, ...(f.sumUnlimited && { unlimitedOption: true }) },
    deductible,
    waitingPeriodDays: { accident: number(f.waitAccident) ?? null, illness: number(f.waitIllness) ?? null, orthopedic: number(f.waitOrthopedic) },
    entryBeforeBirthday: { dog: f.dog ? number(f.beforeDog) : undefined, cat: f.cat ? number(f.beforeCat) : undefined },
    coversChronicConditions: bool(f.chronic),
    coversCongenitalConditions: bool(f.congenital),
    thirdPartyLiability: f.liability || null,
    medicationLimitPLN: number(f.medication),
    notes,
    bestFor: f.bestFor.trim(),
    pros: lines(f.pros),
    cons: lines(f.cons),
    claimProcessSummary: f.claim.trim(),
    additionalCosts: f.additionalCosts.trim(),
    example: f.example.trim(),
    faq: f.faq.map((x) => ({ question: x.question.trim(), answer: x.answer.trim() })),
    verification: { pendingFields: INSURER_VERIFIABLE_FIELDS.filter((x) => f.pending.includes(x)), checkedAt: f.checkedAt || undefined, sources: lines(f.sources), notes: f.editorNotes.trim() },
  };
  const parsed = offerInputSchema.safeParse(raw);
  const errors: Record<string, string> = {};
  if (!parsed.success)
    for (const issue of parsed.error.issues) {
      const [field, message] = locate(issue);
      errors[field] ??= message;
    }
  if (f.validUntil && Number.isNaN(new Date(f.validUntil).getTime())) errors.validUntil = 'Podaj datę i godzinę albo zostaw puste pole.';
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, input: JSON.parse(JSON.stringify(raw)) as OfferInput, validUntil: f.validUntil ? new Date(f.validUntil).toISOString() : null };
}
