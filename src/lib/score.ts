import type { InsurerData } from '@/content/schema';
import { entryLimit, sumRank } from '@/lib/insurers';
import type { Species } from '@/lib/species';

interface Criterion {
  label: string;
  /** Punkty do zdobycia; suma wszystkich wag to 100. */
  weight: number;
  rule: string;
  /** Pola, które muszą być potwierdzone w OWU, zanim policzymy punkty. */
  field: InsurerData['verification']['pendingFields'][number];
  /** Wynik od 0 do 1. */
  value: (d: InsurerData, species?: Species) => number;
}

const unit = (n: number) => Math.min(1, Math.max(0, n));

/** Jawne zasady „Oceny zakresu”. Cena i prowizja celowo nie mają wpływu na punkty. */
export const SCORE_CRITERIA: Criterion[] = [
  { label: 'Suma ubezpieczenia', weight: 30, rule: 'Pełna liczba punktów od 20 000 zł rocznie, niżej proporcjonalnie.', field: 'sumInsuredPLN', value: (d) => unit(sumRank(d) / 20000) },
  {
    label: 'Udział własny', weight: 15, rule: 'Brak udziału to pełne punkty, 50% rachunku albo 500 zł od szkody to zero. Przy udziale do wyboru liczymy najwyższy zwrot.', field: 'deductible',
    value: ({ deductible: x }) => (x === null ? 0 : x.type === 'none' ? 1 : x.type === 'fixed' ? unit(1 - x.valuePLN / 500) : unit(1 - (x.type === 'choice' ? 100 - Math.max(...x.reimbursementPercent) : x.value) / 50)),
  },
  { label: 'Choroby przewlekłe', weight: 15, rule: 'Punkty, jeśli polisa je obejmuje.', field: 'coversChronicConditions', value: (d) => Number(d.coversChronicConditions) },
  { label: 'Wady wrodzone', weight: 10, rule: 'Punkty, jeśli polisa je obejmuje.', field: 'coversCongenitalConditions', value: (d) => Number(d.coversCongenitalConditions) },
  { label: 'Karencja na choroby', weight: 10, rule: 'Brak karencji to pełne punkty, 60 dni i więcej to zero.', field: 'waitingPeriodDays', value: (d) => unit(1 - (d.waitingPeriodDays.illness ?? 60) / 60) },
  {
    label: 'Karencja ortopedyczna', weight: 5, rule: 'Brak karencji to pełne punkty, 180 dni i więcej to zero.', field: 'waitingPeriodDays',
    value: (d) => unit(1 - (d.waitingPeriodDays.orthopedic ?? d.waitingPeriodDays.illness ?? 180) / 180),
  },
  { label: 'Wiek przyjęcia', weight: 5, rule: 'Pełne punkty, jeśli umowę można zawrzeć aż do 12. urodzin.', field: 'entryBeforeBirthday', value: (d, s) => unit(((s ? d.entryBeforeBirthday[s] : entryLimit(d)) ?? 0) / 12) },
  { label: 'OC opiekuna', weight: 5, rule: 'W cenie: pełne punkty, za dopłatą: połowa.', field: 'thirdPartyLiability', value: (d) => (d.thirdPartyLiability ? { included: 1, optional: 0.5, none: 0 }[d.thirdPartyLiability] : 0) },
  { label: 'Limit na leki', weight: 5, rule: 'Brak odrębnego limitu to pełne punkty, niższy limit to mniej punktów.', field: 'medicationLimitPLN', value: (d) => (d.sumInsuredPLN ? unit((d.medicationLimitPLN ?? d.sumInsuredPLN.max) / d.sumInsuredPLN.max) : 0) },
];

/**
 * Ocena zakresu 0–100 albo `undefined`, dopóki cała oferta nie jest sprawdzona w OWU.
 * Abonamentów nie punktujemy: to inny produkt niż polisa kosztów leczenia.
 */
export function scopeScore(d: InsurerData, species?: Species): number | undefined {
  if (d.productType !== 'insurance') return undefined;
  if (d.verification.status !== 'verified') return undefined;
  if (SCORE_CRITERIA.some((c) => d.verification.pendingFields.includes(c.field))) return undefined;
  return Math.round(SCORE_CRITERIA.reduce((sum, c) => sum + c.weight * c.value(d, species), 0));
}
