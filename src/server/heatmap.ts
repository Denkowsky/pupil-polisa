import 'server-only';
import { and, count, desc, eq, gte, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { database } from '@/db/client';
import { heatmapClicks, heatmapViews } from '@/db/schema';
import { addDays, warsawDay } from '@/lib/analytics';
import { THRESHOLDS, type HeatmapPage, type HeatmapRange, type HeatmapReport, type Viewport } from '@/lib/heatmap';
import type { heatmapInput } from '@/lib/heatmap-input';
import { getPages } from '@/lib/pages';
import { dayStart } from '@/server/days';

export async function recordMeasurement({ path, viewport, clicks, view, reached }: z.output<typeof heatmapInput>): Promise<void> {
  // Tylko strony, które naprawdę istnieją: nikt nie dopisze nam wymyślonych adresów.
  if (!(await getPages()).some((p) => p.path === path)) return;
  const hit = (threshold: (typeof THRESHOLDS)[number]) => Number(reached.includes(threshold));
  const day = { views: Number(view), reached25: hit(25), reached50: hit(50), reached75: hit(75), reached100: hit(100) };
  const t = heatmapViews;
  await database().transaction(async (tx) => {
    if (clicks.length > 0) await tx.insert(heatmapClicks).values(clicks.map((c) => ({ ...c, path, viewport })));
    await tx
      .insert(t)
      .values({ path, viewport, day: warsawDay(new Date()), ...day })
      .onConflictDoUpdate({
        target: [t.path, t.viewport, t.day],
        set: { views: sql`${t.views} + ${day.views}::int`, reached25: sql`${t.reached25} + ${day.reached25}::int`, reached50: sql`${t.reached50} + ${day.reached50}::int`, reached75: sql`${t.reached75} + ${day.reached75}::int`, reached100: sql`${t.reached100} + ${day.reached100}::int` },
      });
  });
}

const firstDay = (range: HeatmapRange) => addDays(warsawDay(new Date()), 1 - range);

export async function heatmapPages(range: HeatmapRange, viewport: Viewport): Promise<HeatmapPage[]> {
  const db = database();
  const from = firstDay(range);
  const [clicks, views, pages] = await Promise.all([
    db.select({ path: heatmapClicks.path, count: count() }).from(heatmapClicks).where(and(eq(heatmapClicks.viewport, viewport), gte(heatmapClicks.occurredAt, dayStart(from)))).groupBy(heatmapClicks.path),
    db.select({ path: heatmapViews.path, count: sql<number>`sum(${heatmapViews.views})::int` }).from(heatmapViews).where(and(eq(heatmapViews.viewport, viewport), gte(heatmapViews.day, from))).groupBy(heatmapViews.path),
    getPages(),
  ]);
  const clicked = new Map(clicks.map((c) => [c.path, c.count]));
  const viewed = new Map(views.map((v) => [v.path, v.count]));
  return pages
    .map((p) => ({ path: p.path, title: p.h1, clicks: clicked.get(p.path) ?? 0, views: viewed.get(p.path) ?? 0 }))
    .sort((a, b) => b.clicks - a.clicks || b.views - a.views || a.path.localeCompare(b.path));
}

export async function heatmapReport(path: string, range: HeatmapRange, viewport: Viewport): Promise<HeatmapReport> {
  const db = database();
  const from = firstDay(range);
  const c = heatmapClicks;
  const where = and(eq(c.path, path), eq(c.viewport, viewport), gte(c.occurredAt, dayStart(from)));
  const [points, elements, [views]] = await Promise.all([
    // Punkty co pół procenta: mapa wygląda tak samo, a odpowiedź nie rośnie z każdym kliknięciem.
    db.select({ x: sql<number>`round((${c.x} * 2)::numeric) / 2.0`.mapWith(Number), y: sql<number>`round((${c.y} * 5)::numeric) / 5.0`.mapWith(Number), count: count() }).from(c).where(where).groupBy(sql`1`, sql`2`).orderBy(desc(count())).limit(5000),
    db.select({ element: c.element, interactive: c.interactive, clicks: count(), rage: sql<number>`(count(*) FILTER (WHERE ${c.rage}))::int` }).from(c).where(where).groupBy(c.element, c.interactive).orderBy(desc(count()), c.element),
    db
      .select({ views: sql<number>`coalesce(sum(${heatmapViews.views}), 0)::int`, r25: sql<number>`coalesce(sum(${heatmapViews.reached25}), 0)::int`, r50: sql<number>`coalesce(sum(${heatmapViews.reached50}), 0)::int`, r75: sql<number>`coalesce(sum(${heatmapViews.reached75}), 0)::int`, r100: sql<number>`coalesce(sum(${heatmapViews.reached100}), 0)::int` })
      .from(heatmapViews)
      .where(and(eq(heatmapViews.path, path), eq(heatmapViews.viewport, viewport), gte(heatmapViews.day, from))),
  ]);
  const total = views!.views;
  const counts = { 25: views!.r25, 50: views!.r50, 75: views!.r75, 100: views!.r100 };
  return {
    path,
    clicks: elements.reduce((sum, e) => sum + e.clicks, 0),
    views: total,
    points,
    top: elements.slice(0, 15),
    problems: elements.filter((e) => !e.interactive || e.rage > 0).sort((a, b) => b.rage - a.rage || b.clicks - a.clicks).slice(0, 15),
    reached: THRESHOLDS.map((threshold) => ({ threshold, count: counts[threshold], percent: total === 0 ? 0 : Math.min(100, Math.round((counts[threshold] / total) * 100)) })),
  };
}
