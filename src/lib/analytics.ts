import type { OfferStatus } from '@/lib/offer-input';

export const ANALYTICS_RANGES = [7, 30, 90] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];
export const SOON_DAYS = 10;

export interface Metric {
  current: number;
  previous: number;
  /** Zmiana w procentach. `null`, gdy wcześniej było zero, więc procentu nie da się policzyć. */
  change: number | null;
}
export interface RankedRow extends Metric {
  key: string;
  label: string;
  detail?: string | undefined;
  href?: string | undefined;
}
export interface DayValue {
  day: string;
  value: number;
}
export interface QuestionRow {
  text: string;
  count: number;
  /** Średnia liczba ofert pod odpowiedzią. */
  offers: number;
  topic: string;
}
export interface Deadline {
  slug: string;
  name: string;
  insurer: string;
  validUntil: string;
  daysLeft: number;
}
export interface AnalyticsReport {
  range: AnalyticsRange;
  clicks: {
    total: Metric;
    daily: DayValue[];
    previousDaily: DayValue[];
    byOffer: RankedRow[];
    byInsurer: RankedRow[];
    byCategory: RankedRow[];
    byPlacement: RankedRow[];
    byPost: RankedRow[];
    bySource: RankedRow[];
    /** Procent przejść ze znaną stroną źródłową. */
    sourceShare: number;
  };
  advisor: { configured: boolean; questions: Metric; withoutOffers: Metric; top: QuestionRow[]; missing: QuestionRow[] };
  catalog: { active: number; expired: Deadline[]; expiring: Deadline[]; byCategory: { label: string; count: number }[]; byStatus: Record<OfferStatus, number> };
}

export const metric = (current: number, previous: number): Metric => ({ current, previous, change: previous === 0 ? (current === 0 ? 0 : null) : Math.round(((current - previous) / previous) * 1000) / 10 });

const warsaw = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit' });
export const warsawDay = (date: Date): string => warsaw.format(date);
export const addDays = (day: string, count: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + count * 86_400_000).toISOString().slice(0, 10);

/** Dwa następujące po sobie okresy tej samej długości. Bieżący kończy się podanego dnia. */
export function periods(lastDay: string, range: number) {
  const from = addDays(lastDay, 1 - range);
  return { from, to: lastDay, previousFrom: addDays(from, -range), previousTo: addDays(from, -1) };
}

/** Każdy dzień okresu, także bez danych. */
export const fillDays = (from: string, range: number, values: ReadonlyMap<string, number>): DayValue[] =>
  Array.from({ length: range }, (_, i) => addDays(from, i)).map((day) => ({ day, value: values.get(day) ?? 0 }));

export interface Tally {
  current: boolean;
  count: number;
}
/** Sumuje wiersze według klucza i układa od największej liczby w bieżącym okresie. `null` pomija wiersz. */
export function rank<T extends Tally>(rows: readonly T[], describe: (row: T) => Omit<RankedRow, keyof Metric> | null, limit = 10): RankedRow[] {
  const groups = new Map<string, { info: Omit<RankedRow, keyof Metric>; current: number; previous: number }>();
  for (const row of rows) {
    const info = describe(row);
    if (!info) continue;
    const group = groups.get(info.key) ?? { info, current: 0, previous: 0 };
    group[row.current ? 'current' : 'previous'] += row.count;
    groups.set(info.key, group);
  }
  return [...groups.values()]
    .map(({ info, current, previous }) => ({ ...info, ...metric(current, previous) }))
    .sort((a, b) => b.current - a.current || b.previous - a.previous || a.label.localeCompare(b.label, 'pl'))
    .slice(0, limit);
}
