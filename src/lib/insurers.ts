/**
 * Logika klastra ubezpieczycieli: ścieżki, pary porównań 1-na-1 i deterministyczne porównanie parametrów.
 * Bez importów runtime z Astro — testowalne w node:test.
 */
import type { InsurerEntry } from '@/lib/content';

export type Insurer = InsurerEntry;
type D = Insurer['data'];

export const INSURERS_HUB_PATH = '/ubezpieczyciele/';
export const COMPARISONS_HUB_PATH = '/porownanie/';

export const insurerPath = (slug: string) => `/ubezpieczyciel/${slug}/`;
export const pairSlug = (a: string, b: string) => (a < b ? `${a}-vs-${b}` : `${b}-vs-${a}`);
export const comparisonPath = (a: string, b: string) => `${COMPARISONS_HUB_PATH}${pairSlug(a, b)}/`;
export const insurerOgPath = (slug: string) => `/og/ubezpieczyciel-${slug}.png`;
export const comparisonOgPath = (a: string, b: string) => `/og/porownanie-${pairSlug(a, b)}.png`;

export const PRODUCT_TYPE_LABELS: Record<D['productType'], string> = {
  insurance: 'Ubezpieczenie kosztów leczenia',
  'vet-subscription': 'Abonament weterynaryjny z ubezpieczeniem',
};

/** Wszystkie nieuporządkowane pary (a < b po slugu): przy n dostawcach n(n-1)/2 stron. */
export function allPairs<T extends { data: { slug: string } }>(items: T[]): [T, T][] {
  const sorted = [...items].sort((x, y) => x.data.slug.localeCompare(y.data.slug));
  const out: [T, T][] = [];
  for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length; j++) out.push([sorted[i]!, sorted[j]!]);
  return out;
}

/* -------------------------------------------------------------------------- */
/*  Formatowanie parametrów                                                    */
/* -------------------------------------------------------------------------- */

const pln = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 });
const money = (n: number) => `${pln.format(n)} zł`;
const days = (n: number) => (n === 0 ? 'brak (od 1. dnia)' : `${n} dni`);

/** Wewnątrz zdania, gdzie dopisek w nawiasie by przeszkadzał. */
const inSentence = (n: number) => (n === 0 ? 'bez karencji' : days(n));

export function deductibleText(d: D['deductible']): string {
  if (d.type === 'none') return 'Brak';
  if (d.type === 'percent') return `${d.value}% rachunku`;
  return `${money(d.valuePLN)} od szkody`;
}

export const LIABILITY_TEXT: Record<D['thirdPartyLiability'], string> = {
  included: 'W pakiecie',
  optional: 'Za dopłatą',
  none: 'Brak',
};

export function speciesText(s: D['species']): string {
  return s.includes('dog') && s.includes('cat') ? 'Psy i koty' : s.includes('dog') ? 'Tylko psy' : 'Tylko koty';
}

export function premiumFrom(d: D): number | undefined {
  const vals = [d.monthlyPremiumFromPLN.dog, d.monthlyPremiumFromPLN.cat].filter((v): v is number => v !== undefined);
  return vals.length ? Math.min(...vals) : undefined;
}

export function maxEntryAge(d: D): number | undefined {
  const vals = [d.maxEntryAgeYears.dog, d.maxEntryAgeYears.cat].filter((v): v is number => v !== undefined);
  return vals.length ? Math.max(...vals) : undefined;
}

const noData = 'brak w danych';

/** Pełna lista parametrów oferty na jej stronie. `field` mówi, czy wartość czeka na potwierdzenie w OWU. */
export function insurerParams(d: D): { label: string; value: string; note?: string; pending: boolean }[] {
  const premium = premiumFrom(d);
  const age = (s: 'dog' | 'cat') => d.maxEntryAgeYears[s];
  const ages = [age('dog'), age('cat')];
  const wait = (n: number) => (n === 0 ? 'brak' : days(n));
  const row = (label: string, value: string, field?: D['verification']['pendingFields'][number], note?: string) => ({
    label,
    value,
    ...(note ? { note } : {}),
    pending: field !== undefined && d.verification.pendingFields.includes(field),
  });
  return [
    row('Rodzaj produktu', PRODUCT_TYPE_LABELS[d.productType]),
    row('Ubezpieczyciel', d.insurerName, 'insurerName', d.distributor ? `sprzedaż: ${d.distributor}` : undefined),
    row('Zwierzęta', speciesText(d.species), 'species'),
    row('Składka', premium !== undefined ? `od ${money(premium)} miesięcznie` : 'po wycenie u ubezpieczyciela', 'monthlyPremiumFromPLN', premium !== undefined && d.productType === 'vet-subscription' ? 'plus opłata za abonament' : undefined),
    row('Suma ubezpieczenia', d.sumInsuredPLN.min === d.sumInsuredPLN.max ? money(d.sumInsuredPLN.max) : `od ${money(d.sumInsuredPLN.min)} do ${money(d.sumInsuredPLN.max)}`, 'sumInsuredPLN'),
    row('Udział własny', deductibleText(d.deductible), 'deductible'),
    row('Karencja na wypadki', wait(d.waitingPeriodDays.accident), 'waitingPeriodDays'),
    row('Karencja na choroby', wait(d.waitingPeriodDays.illness), 'waitingPeriodDays'),
    row('Karencja ortopedyczna', d.waitingPeriodDays.orthopedic !== undefined ? wait(d.waitingPeriodDays.orthopedic) : noData, 'waitingPeriodDays'),
    row('Choroby przewlekłe', d.coversChronicConditions ? 'Tak' : 'Nie', 'coversChronicConditions'),
    row('Wady wrodzone', d.coversCongenitalConditions ? 'Tak' : 'Nie', 'coversCongenitalConditions'),
    row(
      'Wiek przy zawarciu umowy',
      ages.every((a) => a === undefined) ? noData : ages[0] === ages[1] || ages.includes(undefined) ? `do ${ages[0] ?? ages[1]} lat` : `pies do ${ages[0]} lat, kot do ${ages[1]} lat`,
      'maxEntryAgeYears',
    ),
    row('OC opiekuna', LIABILITY_TEXT[d.thirdPartyLiability], 'thirdPartyLiability'),
    row('Limit na leki', d.medicationLimitPLN !== undefined ? money(d.medicationLimitPLN) : noData, 'medicationLimitPLN'),
  ];
}

/* -------------------------------------------------------------------------- */
/*  Porównanie 1-na-1                                                          */
/* -------------------------------------------------------------------------- */

/** 'a' / 'b' — korzystniejszy parametr; 'tie' — równe; null — nieporównywalne lub brak danych. */
export type Winner = 'a' | 'b' | 'tie' | null;

export interface CompareRow {
  key: string;
  label: string;
  a: string;
  b: string;
  winner: Winner;
  /** Czy parametr czeka na weryfikację w OWU u którejkolwiek strony. */
  pending: boolean;
}

function higher(x: number | undefined, y: number | undefined): Winner {
  if (x === undefined || y === undefined) return null;
  return x === y ? 'tie' : x > y ? 'a' : 'b';
}
const lower = (x: number | undefined, y: number | undefined): Winner => {
  const w = higher(x, y);
  return w === 'a' ? 'b' : w === 'b' ? 'a' : w;
};
const bool = (x: boolean, y: boolean): Winner => (x === y ? 'tie' : x ? 'a' : 'b');

function deductibleWinner(a: D['deductible'], b: D['deductible']): Winner {
  if (a.type === 'none' && b.type === 'none') return 'tie';
  if (a.type === 'none') return 'a';
  if (b.type === 'none') return 'b';
  if (a.type === 'percent' && b.type === 'percent') return lower(a.value, b.value);
  if (a.type === 'fixed' && b.type === 'fixed') return lower(a.valuePLN, b.valuePLN);
  return null; // procent vs kwota zależy od wysokości rachunku
}

const LIABILITY_RANK = { included: 2, optional: 1, none: 0 } as const;

export function compareInsurers(A: D, B: D): CompareRow[] {
  const pend = (...fields: string[]) =>
    fields.some((f) => (A.verification.pendingFields as string[]).includes(f) || (B.verification.pendingFields as string[]).includes(f));
  const pa = premiumFrom(A);
  const pb = premiumFrom(B);
  const ea = maxEntryAge(A);
  const eb = maxEntryAge(B);

  return [
    { key: 'type', label: 'Rodzaj produktu', a: PRODUCT_TYPE_LABELS[A.productType], b: PRODUCT_TYPE_LABELS[B.productType], winner: null, pending: false },
    { key: 'species', label: 'Zwierzęta', a: speciesText(A.species), b: speciesText(B.species), winner: higher(A.species.length, B.species.length), pending: pend('species') },
    {
      key: 'premium',
      label: 'Składka od',
      a: pa !== undefined ? `${money(pa)}/mies.` : 'brak danych',
      b: pb !== undefined ? `${money(pb)}/mies.` : 'brak danych',
      winner: lower(pa, pb),
      pending: pend('monthlyPremiumFromPLN'),
    },
    { key: 'sum', label: 'Suma ubezpieczenia', a: `do ${money(A.sumInsuredPLN.max)}`, b: `do ${money(B.sumInsuredPLN.max)}`, winner: higher(A.sumInsuredPLN.max, B.sumInsuredPLN.max), pending: pend('sumInsuredPLN') },
    { key: 'deductible', label: 'Udział własny', a: deductibleText(A.deductible), b: deductibleText(B.deductible), winner: deductibleWinner(A.deductible, B.deductible), pending: pend('deductible') },
    { key: 'illness', label: 'Karencja na choroby', a: days(A.waitingPeriodDays.illness), b: days(B.waitingPeriodDays.illness), winner: lower(A.waitingPeriodDays.illness, B.waitingPeriodDays.illness), pending: pend('waitingPeriodDays') },
    {
      key: 'orthopedic',
      label: 'Karencja ortopedyczna',
      a: A.waitingPeriodDays.orthopedic !== undefined ? days(A.waitingPeriodDays.orthopedic) : 'brak odrębnej w danych',
      b: B.waitingPeriodDays.orthopedic !== undefined ? days(B.waitingPeriodDays.orthopedic) : 'brak odrębnej w danych',
      winner: null,
      pending: pend('waitingPeriodDays'),
    },
    { key: 'chronic', label: 'Choroby przewlekłe', a: A.coversChronicConditions ? 'Tak' : 'Nie', b: B.coversChronicConditions ? 'Tak' : 'Nie', winner: bool(A.coversChronicConditions, B.coversChronicConditions), pending: pend('coversChronicConditions') },
    { key: 'congenital', label: 'Wady wrodzone', a: A.coversCongenitalConditions ? 'Tak' : 'Nie', b: B.coversCongenitalConditions ? 'Tak' : 'Nie', winner: bool(A.coversCongenitalConditions, B.coversCongenitalConditions), pending: pend('coversCongenitalConditions') },
    { key: 'age', label: 'Maks. wiek przyjęcia', a: ea !== undefined ? `${ea} lat` : 'brak danych', b: eb !== undefined ? `${eb} lat` : 'brak danych', winner: higher(ea, eb), pending: pend('maxEntryAgeYears') },
    { key: 'liability', label: 'OC opiekuna', a: LIABILITY_TEXT[A.thirdPartyLiability], b: LIABILITY_TEXT[B.thirdPartyLiability], winner: higher(LIABILITY_RANK[A.thirdPartyLiability], LIABILITY_RANK[B.thirdPartyLiability]), pending: pend('thirdPartyLiability') },
    {
      key: 'meds',
      label: 'Limit na leki',
      a: A.medicationLimitPLN !== undefined ? money(A.medicationLimitPLN) : 'brak odrębnego w danych',
      b: B.medicationLimitPLN !== undefined ? money(B.medicationLimitPLN) : 'brak odrębnego w danych',
      winner: null,
      pending: pend('medicationLimitPLN'),
    },
  ];
}

/** W ilu parametrach każda ze stron wypada korzystniej. */
export const countWins = (rows: CompareRow[]) => ({
  a: rows.filter((r) => r.winner === 'a').length,
  b: rows.filter((r) => r.winner === 'b').length,
});

/** Zdania podsumowania różnic, generowane wyłącznie z danych obu produktów. */
export function differenceSummary(A: D, B: D): string[] {
  const out: string[] = [];
  const na = A.productName;
  const nb = B.productName;
  if (A.productType !== B.productType) {
    const sub = A.productType === 'vet-subscription' ? na : nb;
    const ins = A.productType === 'vet-subscription' ? nb : na;
    out.push(`${sub} to abonament weterynaryjny z częścią ubezpieczeniową, a ${ins} — klasyczna polisa zwracająca koszty leczenia. Porównuj je pod kątem tego, czy liczy się profilaktyka w placówkach partnerskich, czy ochrona przed dużym rachunkiem.`);
  }
  if (A.sumInsuredPLN.max !== B.sumInsuredPLN.max) {
    const [hi, lo] = A.sumInsuredPLN.max > B.sumInsuredPLN.max ? [A, B] : [B, A];
    out.push(`${hi.productName} ma wyższą maksymalną sumę ubezpieczenia (${money(hi.sumInsuredPLN.max)} wobec ${money(lo.sumInsuredPLN.max)}), co ma znaczenie przy operacjach ortopedycznych i onkologii.`);
  } else {
    out.push(`Obie oferty mają tę samą maksymalną sumę ubezpieczenia: ${money(A.sumInsuredPLN.max)}.`);
  }
  if (A.waitingPeriodDays.illness !== B.waitingPeriodDays.illness) {
    const [short, long] = A.waitingPeriodDays.illness < B.waitingPeriodDays.illness ? [A, B] : [B, A];
    out.push(`Krótszą karencję na choroby ma ${short.productName} (${inSentence(short.waitingPeriodDays.illness)} wobec ${days(long.waitingPeriodDays.illness)}).`);
  }
  const ortho = [A, B].filter((x) => x.waitingPeriodDays.orthopedic !== undefined);
  if (ortho.length === 1) {
    out.push(`${ortho[0]!.productName} stosuje odrębną karencję ortopedyczną (${days(ortho[0]!.waitingPeriodDays.orthopedic!)}) — ważne przy rasach narażonych na dysplazję i zerwanie więzadła.`);
  }
  if (A.coversChronicConditions !== B.coversChronicConditions) {
    out.push(`Choroby przewlekłe obejmuje tylko ${(A.coversChronicConditions ? A : B).productName}.`);
  } else if (!A.coversChronicConditions) {
    out.push('Żadna z ofert nie obejmuje chorób przewlekłych — przy rasach z atopią lub chorobami serca liczy się limit na leki.');
  }
  if (A.coversCongenitalConditions !== B.coversCongenitalConditions) {
    out.push(`Wady wrodzone obejmuje tylko ${(A.coversCongenitalConditions ? A : B).productName}.`);
  }
  if (A.species.length !== B.species.length) {
    const narrow = A.species.length < B.species.length ? A : B;
    out.push(`${narrow.productName} ubezpiecza ${narrow.species.includes('dog') ? 'wyłącznie psy' : 'wyłącznie koty'}.`);
  }
  if (A.thirdPartyLiability !== B.thirdPartyLiability) {
    out.push(`OC opiekuna: ${na} — ${LIABILITY_TEXT[A.thirdPartyLiability].toLowerCase()}, ${nb} — ${LIABILITY_TEXT[B.thirdPartyLiability].toLowerCase()}.`);
  }
  return out;
}

/** 3 pytania FAQ dla pary, zbudowane z realnych różnic. */
export function comparisonFaq(A: D, B: D): { question: string; answer: string }[] {
  const na = A.productName;
  const nb = B.productName;
  const [hiSum, loSum] = A.sumInsuredPLN.max >= B.sumInsuredPLN.max ? [A, B] : [B, A];
  const [shortW, longW] = A.waitingPeriodDays.illness <= B.waitingPeriodDays.illness ? [A, B] : [B, A];
  const sameSum = A.sumInsuredPLN.max === B.sumInsuredPLN.max;
  const sameWait = A.waitingPeriodDays.illness === B.waitingPeriodDays.illness;
  const chronic = [A, B].filter((x) => x.coversChronicConditions).map((x) => x.productName);

  return [
    {
      question: `${na} czy ${nb} — która oferta ma wyższy limit na leczenie?`,
      answer: sameSum
        ? `Obie mają maksymalną sumę ubezpieczenia ${money(A.sumInsuredPLN.max)}. O różnicy w wypłacie decydują wtedy udział własny (${deductibleText(A.deductible)} wobec ${deductibleText(B.deductible)}) i odrębne limity, np. na leki.`
        : `${hiSum.productName} — do ${money(hiSum.sumInsuredPLN.max)}, wobec ${money(loSum.sumInsuredPLN.max)} w ${loSum.productName}. Przy operacji kręgosłupa lub endoprotezie za 10 000–18 000 zł ta różnica realnie decyduje o dopłacie.`,
    },
    {
      question: `W której ofercie, ${na} czy ${nb}, ochrona na choroby zaczyna się szybciej?`,
      answer: sameWait
        ? `Karencja na choroby jest taka sama: ${days(A.waitingPeriodDays.illness)}. Sprawdź jednak karencję ortopedyczną, która bywa wyraźnie dłuższa.`
        : `W ${shortW.productName}: ${inSentence(shortW.waitingPeriodDays.illness)}, w ${longW.productName}: ${days(longW.waitingPeriodDays.illness)}. Choroba, która ujawni się w karencji, zwykle nie jest objęta ochroną przez cały okres umowy.`,
    },
    {
      question: `Która oferta lepiej sprawdzi się przy chorobie przewlekłej: ${na} czy ${nb}?`,
      answer:
        chronic.length === 2
          ? `Obie deklarują ochronę chorób przewlekłych. Różnicę zrobią limit na leki i warunki odnowienia umowy po rozpoznaniu choroby.`
          : chronic.length === 1
            ? `Choroby przewlekłe obejmuje ${chronic[0]}. W drugiej ofercie leczenie np. atopii czy choroby serca po rozpoznaniu zwykle trafia do wyłączeń.`
            : `Żadna z nich nie obejmuje chorób przewlekłych. Przy rasach z atopią, chorobami serca lub nerek porównaj limity na leki i warunki odnowienia.`,
    },
  ];
}

/* -------------------------------------------------------------------------- */
/*  Ranking                                                                    */
/* -------------------------------------------------------------------------- */

export const RANKING_PATH = '/ranking/';
export const RANKING_OG_PATH = '/og/ranking.png';

/** Kryteria kolejności rankingu — publikowane na stronie /ranking/ i w metodologii. */
export const RANKING_CRITERIA = [
  'najwyższa maksymalna suma ubezpieczenia',
  'ochrona chorób przewlekłych',
  'ochrona wad wrodzonych',
  'krótsza karencja na choroby',
] as const;

/**
 * Deterministyczna kolejność wyłącznie z parametrów OWU (bez prowizji i bez ręcznych punktów):
 * suma ubezpieczenia ↓, choroby przewlekłe, wady wrodzone, karencja na choroby ↑, nazwa A–Z.
 */
export function rankInsurers<T extends { data: D }>(items: T[]): T[] {
  return [...items].sort(
    (x, y) =>
      y.data.sumInsuredPLN.max - x.data.sumInsuredPLN.max ||
      Number(y.data.coversChronicConditions) - Number(x.data.coversChronicConditions) ||
      Number(y.data.coversCongenitalConditions) - Number(x.data.coversCongenitalConditions) ||
      x.data.waitingPeriodDays.illness - y.data.waitingPeriodDays.illness ||
      x.data.productName.localeCompare(y.data.productName, 'pl'),
  );
}
