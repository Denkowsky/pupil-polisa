import type { InsurerData } from '@/content/schema';
import type { InsurerEntry } from '@/lib/content';
import { plural } from '@/lib/format';
import { UNKNOWN, coverText, deductibleNote, deductibleText, liabilityText, rankInsurers, speciesText, sumRank, sumText } from '@/lib/insurers';
import { scopeScore } from '@/lib/score';
import type { Species } from '@/lib/species';
import type { OfferLogo } from '@/server/site-images';

export const FIELD_LABELS: Record<InsurerData['verification']['pendingFields'][number], string> = {
  insurerName: 'ubezpieczyciel',
  productName: 'nazwa produktu',
  species: 'gatunki',
  monthlyPremiumFromPLN: 'składka',
  sumInsuredPLN: 'suma ubezpieczenia',
  deductible: 'udział własny',
  waitingPeriodDays: 'karencje',
  entryBeforeBirthday: 'wiek przy zawarciu umowy',
  coversChronicConditions: 'choroby przewlekłe',
  coversCongenitalConditions: 'wady wrodzone',
  thirdPartyLiability: 'OC',
  medicationLimitPLN: 'limit na leki',
  affiliateUrl: 'link do oferty',
  owuUrl: 'link do OWU',
};

/** Dane oferty potrzebne w rankingu, gotowe do przekazania do przeglądarki. */
export interface Offer {
  /** Logo z panelu, jeśli ktoś je wgrał. */
  logo?: OfferLogo | undefined;
  slug: string;
  name: string;
  insurer: string;
  type: InsurerData['productType'];
  species: Species[];
  speciesLabel: string;
  premium: { dog?: number | undefined; cat?: number | undefined };
  /** Dopisek pod ceną, np. „wariant Standard”. */
  premiumNote?: string | undefined;
  /** Umowa przed tymi urodzinami zwierzęcia. */
  beforeBirthday: { dog?: number | undefined; cat?: number | undefined };
  score: { dog?: number | undefined; cat?: number | undefined; any?: number | undefined };
  sumMax: number;
  illnessWaiting: number | null;
  noDeductible: boolean;
  chronic: boolean;
  congenital: boolean;
  facts: [label: string, value: string, note?: string | undefined][];
  pro?: string | undefined;
  con?: string | undefined;
  url: string;
  pending: string[];
}

const days = (n: number | null) => (n === null ? UNKNOWN : n === 0 ? 'brak' : `${n} ${plural(n, ['dzień', 'dni', 'dni'])}`);

export function toOffer({ data: d }: InsurerEntry): Offer {
  return {
    slug: d.slug,
    name: d.productName,
    insurer: d.insurerName,
    type: d.productType,
    species: d.species,
    speciesLabel: speciesText(d.species),
    premium: d.monthlyPremiumFromPLN,
    premiumNote: d.notes.monthlyPremiumFromPLN,
    beforeBirthday: d.entryBeforeBirthday,
    score: { dog: scopeScore(d, 'dog'), cat: scopeScore(d, 'cat'), any: scopeScore(d) },
    sumMax: sumRank(d),
    illnessWaiting: d.waitingPeriodDays.illness,
    noDeductible: d.deductible?.type === 'none',
    chronic: d.coversChronicConditions === true,
    congenital: d.coversCongenitalConditions === true,
    facts: [
      ['Suma', sumText(d.sumInsuredPLN)],
      ['Udział własny', deductibleText(d.deductible), deductibleNote(d.deductible)],
      ['Karencja na choroby', days(d.waitingPeriodDays.illness)],
      ['Choroby przewlekłe', coverText(d.coversChronicConditions), d.notes.coversChronicConditions],
      ['Wady wrodzone', coverText(d.coversCongenitalConditions)],
      ['OC opiekuna', liabilityText(d.thirdPartyLiability), d.notes.thirdPartyLiability],
    ],
    pro: d.pros[0],
    con: d.cons[0],
    url: d.affiliateUrl,
    pending: d.verification.pendingFields.map((f) => FIELD_LABELS[f]),
  };
}

/** Kolejność bazowa wynika z parametrów OWU (RANKING_CRITERIA); prowizja jej nie zmienia. */
export const toOffers = (insurers: InsurerEntry[]): Offer[] => rankInsurers(insurers).map(toOffer);

export interface Filters {
  species?: Species | undefined;
  age?: number | undefined;
}

/** Powód, dla którego oferta nie pasuje, albo `undefined`, gdy pasuje. */
export function mismatch(offer: Offer, { species, age }: Filters): string | undefined {
  if (species && !offer.species.includes(species)) return species === 'cat' ? 'Nie obejmuje kotów' : 'Nie obejmuje psów';
  if (age === undefined) return undefined;
  const limits = (species ? [offer.beforeBirthday[species]] : [offer.beforeBirthday.dog, offer.beforeBirthday.cat]).filter((n) => n !== undefined);
  const limit = limits.length ? Math.max(...limits) : undefined;
  return limit !== undefined && age >= limit ? `Przyjmuje zwierzęta przed ${limit}. urodzinami` : undefined;
}

export const offerPrice = (offer: Offer, species?: Species): number | undefined => {
  if (species) return offer.premium[species];
  const values = [offer.premium.dog, offer.premium.cat].filter((n) => n !== undefined);
  return values.length ? Math.min(...values) : undefined;
};

/** Bez wybranego gatunku pokazujemy niższą stawkę, więc piszemy, którego zwierzęcia dotyczy. */
export function offerPriceNote(offer: Offer, species?: Species): string | undefined {
  const { dog, cat } = offer.premium;
  const who = !species && dog !== undefined && cat !== undefined && dog !== cat ? (dog < cat ? 'dla psa' : 'dla kota') : undefined;
  return [who, offer.premiumNote].filter(Boolean).join(', ') || undefined;
}

/** Gdy cała grupa ma już oceny, układamy ją od najwyższej. Do tego czasu obowiązuje kolejność bazowa. */
export function orderOffers(offers: Offer[], species?: Species): Offer[] {
  const score = (o: Offer) => o.score[species ?? 'any'];
  return offers.every((o) => score(o) !== undefined) ? [...offers].sort((a, b) => score(b)! - score(a)!) : offers;
}

const MAX_AGE = 25;
export const parseAge = (value: string | null | undefined): number | undefined =>
  value && /^\d{1,2}$/.test(value.trim()) && Number(value) <= MAX_AGE ? Number(value) : undefined;
export const parseSpecies = (value: string | null | undefined): Species | undefined => (value === 'pies' ? 'dog' : value === 'kot' ? 'cat' : undefined);
export const speciesParam = (species: Species) => (species === 'dog' ? 'pies' : 'kot');
export const ageText = (age: number) => (age === 0 ? 'poniżej roku' : `${age} ${plural(age, ['rok', 'lata', 'lat'])}`);

/** Porównanie na stronie rasy i choroby: wszystkie oferty dla gatunku w jednej liście. */
export const OFFER_SORTS = {
  suma: { label: 'Najwyższa suma ubezpieczenia', compare: (a: Offer, b: Offer) => (a.sumMax === b.sumMax ? 0 : b.sumMax - a.sumMax) },
  skladka: { label: 'Najniższa składka', compare: (a: Offer, b: Offer, species: Species) => (a.premium[species] ?? Infinity) - (b.premium[species] ?? Infinity) || 0 },
  karencja: { label: 'Najkrótsza karencja na choroby', compare: (a: Offer, b: Offer) => (a.illnessWaiting ?? Infinity) - (b.illnessWaiting ?? Infinity) || 0 },
} as const;
export type OfferSort = keyof typeof OFFER_SORTS;

export const OFFER_FILTERS = {
  chronic: 'Choroby przewlekłe',
  noDeductible: 'Bez udziału własnego',
  congenital: 'Wady wrodzone',
} as const;
export type OfferFilter = keyof typeof OFFER_FILTERS;

export const selectOffers = (offers: Offer[], species: Species, filters: OfferFilter[], sort: OfferSort): Offer[] =>
  offers
    .filter((o) => o.species.includes(species) && filters.every((f) => o[f]))
    .sort((a, b) => OFFER_SORTS[sort].compare(a, b, species));

/** Abonament to inny produkt niż polisa, więc nie ustawiamy go w jednej kolejce z polisami. */
export const OFFER_GROUPS = [
  { type: 'insurance', id: 'ubezpieczenia', title: 'Polisy kosztów leczenia', lead: 'Zwracają koszty leczenia i operacji do wysokości sumy ubezpieczenia.' },
  { type: 'vet-subscription', id: 'abonamenty', title: 'Abonamenty weterynaryjne', lead: 'Stała opłata za wizyty w placówkach partnerskich, z dodaną częścią ubezpieczeniową. To inny produkt niż polisa, więc pokazujemy go osobno.' },
] as const;
