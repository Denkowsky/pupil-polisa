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
const days = (n: number | null) => (n === null ? UNKNOWN : n === 0 ? 'brak (od 1. dnia)' : `${n} dni`);

/** Wewnątrz zdania, gdzie dopisek w nawiasie by przeszkadzał. */
const inSentence = (n: number | null) => (n === 0 ? 'bez karencji' : days(n));

export const UNKNOWN = 'do wyjaśnienia';
export const NOT_GIVEN = 'nie podano';

export function deductibleText(d: D['deductible']): string {
  if (d === null) return NOT_GIVEN;
  if (d.type === 'none') return 'Brak';
  if (d.type === 'percent') return `${d.value}% rachunku`;
  if (d.type === 'fixed') return `${money(d.valuePLN)} od szkody`;
  if (d.type === 'percent-above') return `${d.value}% powyżej ${money(d.thresholdPLN)}`;
  return 'Do wyboru';
}

/** Szczegół pod wartością, gdy samo „Do wyboru” nie wystarcza. */
export const deductibleNote = (d: D['deductible']): string | undefined =>
  d?.type === 'choice' ? `np. ${d.annualPLN.map(money).join(' lub ')} na okres umowy i zwrot ${d.reimbursementPercent.join(', ')}%` : undefined;

export const coverText = (value: boolean | null): string => (value === null ? UNKNOWN : value ? 'Tak' : 'Nie');
export const sumText = (s: D['sumInsuredPLN']): string => s === null ? NOT_GIVEN : `do ${money(s.max)}${s.unlimitedOption ? ' lub bez limitu' : ''}`;

export const LIABILITY_TEXT: Record<NonNullable<D['thirdPartyLiability']>, string> = {
  included: 'W pakiecie',
  optional: 'Za dopłatą',
  none: 'Brak',
};

export const liabilityText = (l: D['thirdPartyLiability']): string => (l === null ? NOT_GIVEN : LIABILITY_TEXT[l]);

export function speciesText(s: D['species']): string {
  return s.includes('dog') && s.includes('cat') ? 'Psy i koty' : s.includes('dog') ? 'Tylko psy' : 'Tylko koty';
}

export function premiumFrom(d: D): number | undefined {
  const vals = [d.monthlyPremiumFromPLN.dog, d.monthlyPremiumFromPLN.cat].filter((v): v is number => v !== undefined);
  return vals.length ? Math.min(...vals) : undefined;
}

/** „od 85 zł”, a przy różnych stawkach „pies od 50 zł, kot od 16 zł”. */
export function premiumText(d: D): string | undefined {
  const { dog, cat } = d.monthlyPremiumFromPLN;
  if (dog !== undefined && cat !== undefined && dog !== cat) return `pies od ${money(dog)}, kot od ${money(cat)}`;
  const value = dog ?? cat;
  return value === undefined ? undefined : `od ${money(value)}`;
}

/** Najpóźniejsze urodziny, przed którymi oferta przyjmuje któreś ze zwierząt. */
export function entryLimit(d: D): number | undefined {
  const vals = [d.entryBeforeBirthday.dog, d.entryBeforeBirthday.cat].filter((v): v is number => v !== undefined);
  return vals.length ? Math.max(...vals) : undefined;
}

const noData = 'brak w danych';

/** Pełna lista parametrów oferty na jej stronie. `field` mówi, czy wartość czeka na potwierdzenie w OWU. */
export function insurerParams(d: D): { label: string; value: string; note?: string | undefined; pending: boolean }[] {
  const { dog, cat } = d.entryBeforeBirthday;
  const wait = (n: number | null | undefined) => (n === undefined ? noData : n === 0 ? 'brak' : days(n));
  const row = (label: string, value: string, field?: D['verification']['pendingFields'][number], note = field && d.notes[field]) => ({
    label,
    value,
    note,
    pending: field !== undefined && d.verification.pendingFields.includes(field),
  });
  return [
    row('Rodzaj produktu', PRODUCT_TYPE_LABELS[d.productType]),
    row('Ubezpieczyciel', d.insurerName, 'insurerName', d.distributor ? `sprzedaż: ${d.distributor}` : undefined),
    row('Zwierzęta', speciesText(d.species), 'species'),
    row('Składka miesięcznie', premiumText(d) ?? 'po wycenie u ubezpieczyciela', 'monthlyPremiumFromPLN'),
    row('Suma ubezpieczenia', d.sumInsuredPLN === null || d.sumInsuredPLN.min === d.sumInsuredPLN.max ? sumText(d.sumInsuredPLN) : `od ${money(d.sumInsuredPLN.min)} ${sumText(d.sumInsuredPLN)}`, 'sumInsuredPLN'),
    row('Udział własny', deductibleText(d.deductible), 'deductible', deductibleNote(d.deductible) ?? d.notes.deductible),
    row('Karencja na wypadki', wait(d.waitingPeriodDays.accident), 'waitingPeriodDays', undefined),
    row('Karencja na choroby', wait(d.waitingPeriodDays.illness), 'waitingPeriodDays', d.waitingPeriodDays.orthopedic === undefined ? d.notes.waitingPeriodDays : undefined),
    row('Karencja ortopedyczna', wait(d.waitingPeriodDays.orthopedic), 'waitingPeriodDays', d.waitingPeriodDays.orthopedic === undefined ? undefined : d.notes.waitingPeriodDays),
    row('Choroby przewlekłe', coverText(d.coversChronicConditions), 'coversChronicConditions'),
    row('Wady wrodzone', coverText(d.coversCongenitalConditions), 'coversCongenitalConditions'),
    row(
      'Wiek przy zawarciu umowy',
      dog === undefined && cat === undefined ? noData : dog === cat || dog === undefined || cat === undefined ? `przed ${dog ?? cat}. urodzinami` : `pies przed ${dog}., kot przed ${cat}. urodzinami`,
      'entryBeforeBirthday',
    ),
    row('OC opiekuna', liabilityText(d.thirdPartyLiability), 'thirdPartyLiability'),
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
  noteA?: string | undefined;
  noteB?: string | undefined;
  /** Czy parametr czeka na weryfikację w OWU u którejkolwiek strony. */
  pending: boolean;
}

function higher(x: number | null | undefined, y: number | null | undefined): Winner {
  if (x == null || y == null) return null;
  return x === y ? 'tie' : x > y ? 'a' : 'b';
}
const lower = (x: number | null | undefined, y: number | null | undefined): Winner => {
  const w = higher(x, y);
  return w === 'a' ? 'b' : w === 'b' ? 'a' : w;
};
const bool = (x: boolean | null, y: boolean | null): Winner => (x === null || y === null ? null : x === y ? 'tie' : x ? 'a' : 'b');

function deductibleWinner(a: D['deductible'], b: D['deductible']): Winner {
  if (a === null || b === null) return null;
  if (a.type === 'none' && b.type === 'none') return 'tie';
  if (a.type === 'none') return 'a';
  if (b.type === 'none') return 'b';
  if (a.type === 'percent' && b.type === 'percent') return lower(a.value, b.value);
  if (a.type === 'percent-above' && b.type === 'percent-above' && a.value === b.value) return higher(a.thresholdPLN, b.thresholdPLN);
  // Procent tylko od nadwyżki jest korzystniejszy od takiego samego lub wyższego procentu całego rachunku.
  if (a.type === 'percent-above' && b.type === 'percent' && a.value <= b.value) return 'a';
  if (b.type === 'percent-above' && a.type === 'percent' && b.value <= a.value) return 'b';
  if (a.type === 'fixed' && b.type === 'fixed') return lower(a.valuePLN, b.valuePLN);
  return null; // wynik zależy od wysokości rachunku albo od wyboru kupującego
}

/** Wariant bez limitu wygrywa z każdą kwotą. */
export const sumRank = (d: D): number => (d.sumInsuredPLN === null ? 0 : d.sumInsuredPLN.unlimitedOption ? Infinity : d.sumInsuredPLN.max);

const LIABILITY_RANK = { included: 2, optional: 1, none: 0 } as const;

export function compareInsurers(A: D, B: D): CompareRow[] {
  const pend = (...fields: string[]) =>
    fields.some((f) => (A.verification.pendingFields as string[]).includes(f) || (B.verification.pendingFields as string[]).includes(f));
  const ea = entryLimit(A);
  const eb = entryLimit(B);

  const rows: Omit<CompareRow, 'noteA' | 'noteB'>[] = [
    { key: 'type', label: 'Rodzaj produktu', a: PRODUCT_TYPE_LABELS[A.productType], b: PRODUCT_TYPE_LABELS[B.productType], winner: null, pending: false },
    { key: 'species', label: 'Zwierzęta', a: speciesText(A.species), b: speciesText(B.species), winner: higher(A.species.length, B.species.length), pending: pend('species') },
    {
      key: 'premium',
      label: 'Składka miesięcznie',
      a: premiumText(A) ?? 'brak danych',
      b: premiumText(B) ?? 'brak danych',
      // Stawka z dopiskiem (np. „tylko wypadki”) dotyczy innego zakresu, więc nie wskazujemy korzystniejszej.
      winner: A.notes?.monthlyPremiumFromPLN || B.notes?.monthlyPremiumFromPLN ? null : lower(premiumFrom(A), premiumFrom(B)),
      pending: pend('monthlyPremiumFromPLN'),
    },
    { key: 'sum', label: 'Suma ubezpieczenia', a: sumText(A.sumInsuredPLN), b: sumText(B.sumInsuredPLN), winner: higher(A.sumInsuredPLN && sumRank(A), B.sumInsuredPLN && sumRank(B)), pending: pend('sumInsuredPLN') },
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
    { key: 'chronic', label: 'Choroby przewlekłe', a: coverText(A.coversChronicConditions), b: coverText(B.coversChronicConditions), winner: bool(A.coversChronicConditions, B.coversChronicConditions), pending: pend('coversChronicConditions') },
    { key: 'congenital', label: 'Wady wrodzone', a: coverText(A.coversCongenitalConditions), b: coverText(B.coversCongenitalConditions), winner: bool(A.coversCongenitalConditions, B.coversCongenitalConditions), pending: pend('coversCongenitalConditions') },
    { key: 'age', label: 'Wiek przy zawarciu umowy', a: ea !== undefined ? `przed ${ea}. urodzinami` : 'brak danych', b: eb !== undefined ? `przed ${eb}. urodzinami` : 'brak danych', winner: higher(ea, eb), pending: pend('entryBeforeBirthday') },
    { key: 'liability', label: 'OC opiekuna', a: liabilityText(A.thirdPartyLiability), b: liabilityText(B.thirdPartyLiability), winner: higher(A.thirdPartyLiability && LIABILITY_RANK[A.thirdPartyLiability], B.thirdPartyLiability && LIABILITY_RANK[B.thirdPartyLiability]), pending: pend('thirdPartyLiability') },
    {
      key: 'meds',
      label: 'Limit na leki',
      a: A.medicationLimitPLN !== undefined ? money(A.medicationLimitPLN) : 'brak odrębnego w danych',
      b: B.medicationLimitPLN !== undefined ? money(B.medicationLimitPLN) : 'brak odrębnego w danych',
      winner: null,
      pending: pend('medicationLimitPLN'),
    },
  ];
  return rows.map((row) => ({ ...row, noteA: paramNote(A, row.key), noteB: paramNote(B, row.key) }));
}

const NOTE_FIELDS: Record<string, keyof D['notes']> = {
  premium: 'monthlyPremiumFromPLN',
  sum: 'sumInsuredPLN',
  orthopedic: 'waitingPeriodDays',
  chronic: 'coversChronicConditions',
  congenital: 'coversCongenitalConditions',
  age: 'entryBeforeBirthday',
  liability: 'thirdPartyLiability',
  meds: 'medicationLimitPLN',
};
function paramNote(d: D, key: string): string | undefined {
  if (key === 'deductible') return deductibleNote(d.deductible) ?? d.notes?.deductible;
  const field = NOTE_FIELDS[key];
  return field && d.notes?.[field];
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
  if (!A.sumInsuredPLN || !B.sumInsuredPLN) {
    // Bez obu kwot nie ma czego porównać.
  } else if (sumRank(A) !== sumRank(B)) {
    const [hi, lo] = sumRank(A) > sumRank(B) ? [A, B] : [B, A];
    out.push(`${hi.productName} ma wyższą maksymalną sumę ubezpieczenia (${sumText(hi.sumInsuredPLN)} wobec ${sumText(lo.sumInsuredPLN)}), co ma znaczenie przy operacjach ortopedycznych i onkologii.`);
  } else {
    out.push(`Obie oferty mają tę samą maksymalną sumę ubezpieczenia: ${sumText(A.sumInsuredPLN)}.`);
  }
  const wa = A.waitingPeriodDays.illness;
  const wb = B.waitingPeriodDays.illness;
  if (wa !== null && wb !== null && wa !== wb) {
    const [short, long] = wa < wb ? [A, B] : [B, A];
    out.push(`Krótszą karencję na choroby ma ${short.productName} (${inSentence(short.waitingPeriodDays.illness)} wobec ${days(long.waitingPeriodDays.illness)}).`);
  }
  const ortho = [A, B].filter((x) => x.waitingPeriodDays.orthopedic !== undefined);
  if (ortho.length === 1) {
    out.push(`${ortho[0]!.productName} stosuje odrębną karencję ortopedyczną (${days(ortho[0]!.waitingPeriodDays.orthopedic!)}) — ważne przy rasach narażonych na dysplazję i zerwanie więzadła.`);
  }
  const chronicKnown = A.coversChronicConditions !== null && B.coversChronicConditions !== null;
  if (chronicKnown && A.coversChronicConditions !== B.coversChronicConditions) {
    const only = A.coversChronicConditions ? A : B;
    out.push(`Choroby przewlekłe obejmuje tylko ${only.productName}${only.notes?.coversChronicConditions ? ` (${only.notes.coversChronicConditions})` : ''}.`);
  } else if (chronicKnown && !A.coversChronicConditions) {
    out.push('Żadna z ofert nie obejmuje chorób przewlekłych — przy rasach z atopią lub chorobami serca liczy się limit na leki.');
  }
  if (A.coversCongenitalConditions !== null && B.coversCongenitalConditions !== null && A.coversCongenitalConditions !== B.coversCongenitalConditions) {
    out.push(`Wady wrodzone obejmuje tylko ${(A.coversCongenitalConditions ? A : B).productName}.`);
  }
  if (A.species.length !== B.species.length) {
    const narrow = A.species.length < B.species.length ? A : B;
    out.push(`${narrow.productName} ubezpiecza ${narrow.species.includes('dog') ? 'wyłącznie psy' : 'wyłącznie koty'}.`);
  }
  if (A.thirdPartyLiability && B.thirdPartyLiability && A.thirdPartyLiability !== B.thirdPartyLiability) {
    out.push(`OC opiekuna: ${na} — ${LIABILITY_TEXT[A.thirdPartyLiability].toLowerCase()}, ${nb} — ${LIABILITY_TEXT[B.thirdPartyLiability].toLowerCase()}.`);
  }
  return out;
}

/** 3 pytania FAQ dla pary, zbudowane z realnych różnic. */
export function comparisonFaq(A: D, B: D): { question: string; answer: string }[] {
  const na = A.productName;
  const nb = B.productName;
  const [hiSum, loSum] = sumRank(A) >= sumRank(B) ? [A, B] : [B, A];
  const wa = A.waitingPeriodDays.illness;
  const wb = B.waitingPeriodDays.illness;
  const [shortW, longW] = (wa ?? Infinity) <= (wb ?? Infinity) ? [A, B] : [B, A];
  const sameSum = sumRank(A) === sumRank(B);
  const chronic = [A, B].filter((x) => x.coversChronicConditions);
  const unclear = [A, B].filter((x) => x.coversChronicConditions === null).map((x) => x.productName);
  const unclearNote = unclear.length ? ` ${unclear.join(' i ')}: dokumenty, które sprawdziliśmy, tego nie rozstrzygają, więc zapytaj ubezpieczyciela.` : '';

  return [
    {
      question: `${na} czy ${nb} — która oferta ma wyższy limit na leczenie?`,
      answer: !A.sumInsuredPLN || !B.sumInsuredPLN
        ? [A, B].map((x) => `${x.productName}: ${sumText(x.sumInsuredPLN)}.`).join(' ')
        : sameSum
        ? `Obie mają maksymalną sumę ubezpieczenia ${sumText(A.sumInsuredPLN)}. O różnicy w wypłacie decydują wtedy udział własny (${deductibleText(A.deductible)} wobec ${deductibleText(B.deductible)}) i odrębne limity, np. na leki.`
        : `${hiSum.productName}: ${sumText(hiSum.sumInsuredPLN)}, wobec ${sumText(loSum.sumInsuredPLN)} w ${loSum.productName}. Przy operacji kręgosłupa lub endoprotezie za 10 000–18 000 zł ta różnica realnie decyduje o dopłacie.`,
    },
    {
      question: `W której ofercie, ${na} czy ${nb}, ochrona na choroby zaczyna się szybciej?`,
      answer: wa === null || wb === null
        ? [A, B].map((x) => `${x.productName}: ${x.waitingPeriodDays.illness === null ? 'źródła nie podają karencji, sprawdź ją w OWU' : inSentence(x.waitingPeriodDays.illness)}.`).join(' ')
        : wa === wb
        ? `Karencja na choroby jest taka sama: ${days(A.waitingPeriodDays.illness)}. Sprawdź jednak karencję ortopedyczną, która bywa wyraźnie dłuższa.`
        : `W ${shortW.productName}: ${inSentence(shortW.waitingPeriodDays.illness)}, w ${longW.productName}: ${days(longW.waitingPeriodDays.illness)}. Choroba, która ujawni się w karencji, zwykle nie jest objęta ochroną przez cały okres umowy.`,
    },
    {
      question: `Która oferta lepiej sprawdzi się przy chorobie przewlekłej: ${na} czy ${nb}?`,
      answer:
        chronic.length === 2
          ? `Obie deklarują ochronę chorób przewlekłych. Różnicę zrobią limit na leki i warunki odnowienia umowy po rozpoznaniu choroby.`
          : chronic.length === 1
            ? `Choroby przewlekłe obejmuje ${chronic[0]!.productName}${chronic[0]!.notes?.coversChronicConditions ? ` (${chronic[0]!.notes.coversChronicConditions})` : ''}.${unclearNote || ' Druga oferta wyłącza ich leczenie.'}`
            : unclear.length
            ? `Żadna z nich nie deklaruje tego wprost.${unclearNote}`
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

/** Odejmowanie nie działa dla dwóch nieskończoności. */
const desc = (x: number, y: number) => (x === y ? 0 : y > x ? 1 : -1);

/**
 * Deterministyczna kolejność wyłącznie z parametrów OWU (bez prowizji i bez ręcznych punktów):
 * suma ubezpieczenia ↓, choroby przewlekłe, wady wrodzone, karencja na choroby ↑, nazwa A–Z.
 */
export function rankInsurers<T extends { data: D }>(items: T[]): T[] {
  return [...items].sort(
    (x, y) =>
      desc(sumRank(x.data), sumRank(y.data)) ||
      Number(y.data.coversChronicConditions) - Number(x.data.coversChronicConditions) ||
      Number(y.data.coversCongenitalConditions) - Number(x.data.coversCongenitalConditions) ||
      desc(y.data.waitingPeriodDays.illness ?? Infinity, x.data.waitingPeriodDays.illness ?? Infinity) ||
      x.data.productName.localeCompare(y.data.productName, 'pl'),
  );
}
