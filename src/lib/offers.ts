import type { InsurerData } from '@/content/schema';
import type { InsurerEntry } from '@/lib/content';
import { formatPLN, plural } from '@/lib/format';
import { LIABILITY_TEXT, deductibleText, rankInsurers, speciesText } from '@/lib/insurers';
import { scopeScore } from '@/lib/score';
import type { Species } from '@/lib/species';

export const FIELD_LABELS: Record<InsurerData['verification']['pendingFields'][number], string> = {
  insurerName: 'ubezpieczyciel',
  productName: 'nazwa produktu',
  species: 'gatunki',
  monthlyPremiumFromPLN: 'składka',
  sumInsuredPLN: 'suma ubezpieczenia',
  deductible: 'udział własny',
  waitingPeriodDays: 'karencje',
  maxEntryAgeYears: 'wiek przyjęcia',
  coversChronicConditions: 'choroby przewlekłe',
  coversCongenitalConditions: 'wady wrodzone',
  thirdPartyLiability: 'OC',
  medicationLimitPLN: 'limit na leki',
  affiliateUrl: 'link do oferty',
  owuUrl: 'link do OWU',
};

/** Dane oferty potrzebne w rankingu, gotowe do przekazania do przeglądarki. */
export interface Offer {
  slug: string;
  name: string;
  insurer: string;
  type: InsurerData['productType'];
  species: Species[];
  speciesLabel: string;
  premium: { dog?: number | undefined; cat?: number | undefined };
  maxAge: { dog?: number | undefined; cat?: number | undefined };
  score: { dog?: number | undefined; cat?: number | undefined; any?: number | undefined };
  facts: [label: string, value: string][];
  pro: string;
  con: string;
  url: string;
  pending: string[];
}

const days = (n: number) => (n === 0 ? 'brak' : `${n} ${plural(n, ['dzień', 'dni', 'dni'])}`);

export function toOffer({ data: d }: InsurerEntry): Offer {
  return {
    slug: d.slug,
    name: d.productName,
    insurer: d.insurerName,
    type: d.productType,
    species: d.species,
    speciesLabel: speciesText(d.species),
    premium: d.monthlyPremiumFromPLN,
    maxAge: d.maxEntryAgeYears,
    score: { dog: scopeScore(d, 'dog'), cat: scopeScore(d, 'cat'), any: scopeScore(d) },
    facts: [
      ['Suma do', formatPLN(d.sumInsuredPLN.max)],
      ['Udział własny', deductibleText(d.deductible)],
      ['Karencja na choroby', days(d.waitingPeriodDays.illness)],
      ['Choroby przewlekłe', d.coversChronicConditions ? 'Tak' : 'Nie'],
      ['Wady wrodzone', d.coversCongenitalConditions ? 'Tak' : 'Nie'],
      ['OC opiekuna', LIABILITY_TEXT[d.thirdPartyLiability]],
    ],
    pro: d.pros[0]!,
    con: d.cons[0]!,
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
  const limits = (species ? [offer.maxAge[species]] : [offer.maxAge.dog, offer.maxAge.cat]).filter((n) => n !== undefined);
  const limit = limits.length ? Math.max(...limits) : undefined;
  return limit !== undefined && age > limit ? `Przyjmuje zwierzęta do ${limit} lat` : undefined;
}

export const offerPrice = (offer: Offer, species?: Species): number | undefined => {
  if (species) return offer.premium[species];
  const values = [offer.premium.dog, offer.premium.cat].filter((n) => n !== undefined);
  return values.length ? Math.min(...values) : undefined;
};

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
