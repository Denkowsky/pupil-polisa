import 'server-only';
import { and, eq, gte, lte, sql } from 'drizzle-orm';
import { database } from '@/db/client';
import { searchStats } from '@/db/schema';
import { addDays, fillDays, metric, periods, warsawDay } from '@/lib/analytics';
import { quickWins, weightedPosition, type SearchRow, type SeoRange, type SeoReport, type SourceFilter } from '@/lib/seo-report';
import { searchConfig } from '@/server/search-sync';

interface Totals { key: string; current: boolean; clicks: number; impressions: number; weighted: number; weight: number }

const toRow = (r: Totals): SearchRow => ({ key: r.key, clicks: r.clicks, impressions: r.impressions, ctr: r.impressions === 0 ? 0 : r.clicks / r.impressions, position: r.weight === 0 ? null : Math.round((r.weighted / r.weight) * 10) / 10 });

export async function seoReport(source: SourceFilter, range: SeoRange): Promise<SeoReport> {
  const db = database();
  const t = searchStats;
  const only = source === 'all' ? undefined : eq(t.source, source);
  const [config, [last]] = await Promise.all([searchConfig(), db.select({ day: sql<string | null>`max(${t.day})` }).from(t).where(and(eq(t.dimension, 'site'), only))]);
  // Wyszukiwarki podają dane z opóźnieniem, więc okres kończy się ostatnim dniem, który mamy, a nie dzisiaj.
  const to = last?.day ?? addDays(warsawDay(new Date()), -1);
  const { from, previousFrom } = periods(to, range);
  const within = and(only, gte(t.day, previousFrom), lte(t.day, to));
  const current = sql<boolean>`${t.day} >= ${from}::date`;

  const grouped = (dimension: 'query' | 'page') =>
    db
      .select({
        key: t.key,
        current,
        clicks: sql<number>`sum(${t.clicks})::int`,
        impressions: sql<number>`sum(${t.impressions})::int`,
        weighted: sql<number>`coalesce(sum(${t.position} * ${t.impressions}), 0)::float`,
        weight: sql<number>`coalesce(sum(${t.impressions}) FILTER (WHERE ${t.position} IS NOT NULL), 0)::int`,
      })
      .from(t)
      .where(and(within, eq(t.dimension, dimension)))
      .groupBy(t.key, sql`2`);
  const [site, queries, pages] = await Promise.all([db.select({ day: t.day, clicks: t.clicks, impressions: t.impressions, position: t.position }).from(t).where(and(within, eq(t.dimension, 'site'))), grouped('query'), grouped('page')]);

  const now = site.filter((r) => r.day >= from);
  const before = site.filter((r) => r.day < from);
  const sum = (rows: typeof site, field: 'clicks' | 'impressions') => rows.reduce((n, r) => n + r[field], 0);
  const perDay = (field: 'clicks' | 'impressions') => {
    const days = new Map<string, number>();
    for (const r of now) days.set(r.day, (days.get(r.day) ?? 0) + r[field]);
    return fillDays(from, range, days);
  };
  const clicks = perDay('clicks');
  const impressions = perDay('impressions');
  const ctr = (rows: typeof site) => (sum(rows, 'impressions') === 0 ? 0 : sum(rows, 'clicks') / sum(rows, 'impressions'));

  const rowsOf = (rows: Totals[]) => rows.filter((r) => r.current).map(toRow);
  const top = (rows: SearchRow[]) => [...rows].sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions || a.key.localeCompare(b.key)).slice(0, 20);
  const movers = new Map<string, { current: number; previous: number }>();
  for (const r of pages) {
    const entry = movers.get(r.key) ?? { current: 0, previous: 0 };
    entry[r.current ? 'current' : 'previous'] = r.clicks;
    movers.set(r.key, entry);
  }
  const moved = [...movers].map(([key, m]) => ({ key, ...m, delta: m.current - m.previous }));
  return {
    range,
    source,
    config,
    hasData: last?.day != null,
    from,
    to,
    totals: {
      clicks: metric(sum(now, 'clicks'), sum(before, 'clicks')),
      impressions: metric(sum(now, 'impressions'), sum(before, 'impressions')),
      ctr: ctr(now),
      previousCtr: ctr(before),
      // Bing podaje pozycje tylko przy zapytaniach.
      position: weightedPosition(now) ?? weightedPosition(rowsOf(queries)),
      previousPosition: weightedPosition(before) ?? weightedPosition(queries.filter((r) => !r.current).map(toRow)),
    },
    daily: clicks.map((c, i) => ({ day: c.day, clicks: c.value, impressions: impressions[i]!.value })),
    quickQueries: quickWins(rowsOf(queries)),
    quickPages: quickWins(rowsOf(pages)),
    topQueries: top(rowsOf(queries)),
    topPages: top(rowsOf(pages)),
    gains: moved.filter((m) => m.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, 10),
    drops: moved.filter((m) => m.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, 10),
  };
}
