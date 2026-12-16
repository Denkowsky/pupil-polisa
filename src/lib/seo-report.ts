export const SEO_RANGES = [7, 28, 90] as const;
export type SeoRange = (typeof SEO_RANGES)[number];
export type SearchSource = 'google' | 'bing';
export type SourceFilter = 'all' | SearchSource;
export const SOURCE_LABEL: Record<SearchSource, string> = { google: 'Google Search Console', bing: 'Bing Webmaster Tools' };

export interface SeoConfig {
  source: SearchSource;
  configured: boolean;
  missing: string[];
  site: string | null;
  lastRun: { status: 'running' | 'ok' | 'error'; rows: number; error: string | null; startedAt: string } | null;
}
export interface SearchRow {
  key: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number | null;
}
export interface QuickWin extends SearchRow {
  /** Szacowane dodatkowe kliknięcia przy typowym CTR dla tej pozycji. */
  potential: number;
}
export interface Mover {
  key: string;
  current: number;
  previous: number;
  delta: number;
}
export interface SeoReport {
  range: SeoRange;
  source: SourceFilter;
  config: SeoConfig[];
  hasData: boolean;
  from: string;
  to: string;
  totals: { clicks: { current: number; previous: number; change: number | null }; impressions: { current: number; previous: number; change: number | null }; ctr: number; previousCtr: number; position: number | null; previousPosition: number | null };
  daily: { day: string; clicks: number; impressions: number }[];
  quickQueries: QuickWin[];
  quickPages: QuickWin[];
  topQueries: SearchRow[];
  topPages: SearchRow[];
  gains: Mover[];
  drops: Mover[];
}

/** Typowy odsetek kliknięć na pozycjach 1–15. Przybliżenie do szacowania potencjału, nie dane z wyszukiwarki. */
const TYPICAL_CTR = [0.28, 0.15, 0.1, 0.07, 0.05, 0.04, 0.03, 0.025, 0.02, 0.018, 0.013, 0.012, 0.011, 0.01, 0.009];
/** Pozycja, do której realnie może dojść strona po poprawieniu tytułu i treści. */
const TARGET_CTR = TYPICAL_CTR[2]!;
const MIN_IMPRESSIONS = 20;

/** Zapytania i podstrony tuż za czołówką: dużo wyświetleń, pozycja 5–15 i mniej kliknięć, niż można by mieć w pierwszej trójce. */
export const quickWins = (rows: readonly SearchRow[]): QuickWin[] =>
  rows
    .filter((r) => r.position !== null && r.position >= 5 && r.position <= 15 && r.impressions >= MIN_IMPRESSIONS)
    .map((r) => ({ ...r, potential: Math.round(r.impressions * TARGET_CTR - r.clicks) }))
    .filter((r) => r.potential > 0)
    .sort((a, b) => b.potential - a.potential)
    .slice(0, 15);

/** Średnia pozycja ważona liczbą wyświetleń: tak samo liczą ją wyszukiwarki. */
export function weightedPosition(rows: readonly { impressions: number; position: number | null }[]): number | null {
  const known = rows.filter((r) => r.position !== null && r.impressions > 0);
  const weight = known.reduce((n, r) => n + r.impressions, 0);
  return weight === 0 ? null : Math.round((known.reduce((n, r) => n + r.position! * r.impressions, 0) / weight) * 10) / 10;
}
