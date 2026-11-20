const plnNumber = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 });
const dateLong = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });

/** 4500 → "4500 zł"; 15000 → "15 000 zł" (grupowanie wg CLDR pl-PL, twarda spacja). */
export function formatPLN(value: number): string {
  return `${plnNumber.format(value)} zł`;
}

/** {min:3000,max:7500} → "3000–7500 zł" */
export function formatPLNRange(range: { min: number; max: number }): string {
  if (range.min === range.max) return formatPLN(range.max);
  return `${plnNumber.format(range.min)}–${plnNumber.format(range.max)} zł`;
}

export function formatDate(date: Date): string {
  return dateLong.format(date);
}

/** Odmiana liczebnika: 1 dzień, 2 dni, 5 dni / 1 rok, 2 lata, 5 lat. */
export function plural(n: number, forms: readonly [one: string, few: string, many: string]): string {
  const abs = Math.abs(n);
  if (abs === 1) return forms[0];
  const lastTwo = abs % 100;
  const last = abs % 10;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return forms[1];
  return forms[2];
}

export const RISK_LABELS: Record<number, string> = {
  1: 'Niskie',
  2: 'Umiarkowanie niskie',
  3: 'Umiarkowane',
  4: 'Podwyższone',
  5: 'Wysokie',
};
