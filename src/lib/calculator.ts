/**
 * Model kalkulatora opłacalności polisy.
 * Czysta funkcja bez zależności od Astro — współdzielona przez wyspę i testy.
 *
 * Założenia są jawne (eksportowane) i wyświetlane w UI, bo to szacunek, nie taryfa.
 */

export type AgeBand = 'young' | 'adult' | 'senior';
export type CoverLevel = 'basic' | 'extended';

export interface CalculatorCondition {
  name: string;
  avgTreatmentCostPLN: { min: number; max: number };
  costBasis: 'one-off' | 'annual';
  coveredUsually: boolean;
}

export interface CalculatorInput {
  premiumRangePLN: { min: number; max: number };
  condition: CalculatorCondition;
  age: AgeBand;
  cover: CoverLevel;
}

export const ASSUMPTIONS = {
  /** Mnożnik składki względem widełek rasy. */
  ageMultiplier: { young: 0.85, adult: 1, senior: 1.5 } satisfies Record<AgeBand, number>,
  /** Wariant podstawowy = dolna granica widełek składki, rozszerzony = górna. */
  /** Zwrot kosztów leczenia po udziale własnym 20%. */
  reimbursementRate: 0.8,
  /** Roczna suma ubezpieczenia kosztów leczenia (limit zwrotu). */
  annualLimitPLN: { basic: 5000, extended: 15000 } satisfies Record<CoverLevel, number>,
} as const;

export interface CalculatorResult {
  monthlyPremium: number;
  annualPremium: number;
  /** Koszt leczenia przyjęty do wyliczeń (środek widełek). */
  treatmentCost: number;
  /** Czy schorzenie mieści się w zakresie wybranego wariantu. */
  covered: boolean;
  /** Udział własny 20% od kosztu objętego ochroną. */
  ownShare: number;
  /** Część kosztu ponad roczny limit sumy ubezpieczenia. */
  aboveLimit: number;
  refund: number;
  /** Ile realnie płacisz z polisą: składka roczna + udział własny + nadwyżka ponad limit (lub cały koszt, gdy brak ochrony). */
  outOfPocketWithPolicy: number;
  /** Bilans roku, w którym wystąpi choroba: zwrot minus składka roczna. */
  netSavings: number;
  /** Ile lat składek pokrywa jedna wypłata. */
  yearsOfPremiumsCovered: number;
}

const round = (n: number) => Math.round(n);

export function calculate({ premiumRangePLN, condition, age, cover }: CalculatorInput): CalculatorResult {
  const basePremium = cover === 'basic' ? premiumRangePLN.min : premiumRangePLN.max;
  const monthlyPremium = round(basePremium * ASSUMPTIONS.ageMultiplier[age]);
  const annualPremium = monthlyPremium * 12;

  const treatmentCost = round((condition.avgTreatmentCostPLN.min + condition.avgTreatmentCostPLN.max) / 2);

  // Wariant podstawowy nie obejmuje schorzeń, które OWU zwykle wyłączają (wady wrodzone, przewlekłe).
  const covered = condition.coveredUsually || cover === 'extended';

  let refund = 0;
  let ownShare = 0;
  let aboveLimit = 0;

  if (covered) {
    const rawRefund = treatmentCost * ASSUMPTIONS.reimbursementRate;
    const limit = ASSUMPTIONS.annualLimitPLN[cover];
    refund = round(Math.min(rawRefund, limit));
    ownShare = round(treatmentCost - rawRefund);
    aboveLimit = round(Math.max(0, rawRefund - limit));
  }

  const outOfPocketWithPolicy = covered ? annualPremium + ownShare + aboveLimit : annualPremium + treatmentCost;

  return {
    monthlyPremium,
    annualPremium,
    treatmentCost,
    covered,
    ownShare,
    aboveLimit,
    refund,
    outOfPocketWithPolicy,
    netSavings: refund - annualPremium,
    yearsOfPremiumsCovered: annualPremium > 0 ? refund / annualPremium : 0,
  };
}
