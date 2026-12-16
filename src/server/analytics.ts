import 'server-only';
import { and, count, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { database } from '@/db/client';
import { advisorQuestions, authAttempts, heatmapClicks, heatmapViews, offerClicks, offerVersions, offers } from '@/db/schema';
import { SOON_DAYS, addDays, fillDays, metric, periods, rank, warsawDay, type AnalyticsRange, type AnalyticsReport, type Deadline, type QuestionRow } from '@/lib/analytics';
import { ADVISOR_TOPICS } from '@/lib/advisor';
import { PLACEMENTS, isPlacement, type Placement } from '@/lib/click-tracking';
import { PRODUCT_TYPE_LABELS } from '@/lib/insurers';
import type { OfferStatus } from '@/lib/offer-input';
import { getPages } from '@/lib/pages';
import { advisorConfigured } from '@/server/advisor';
import { dayOf, dayStart } from '@/server/days';
import { allow, visitorKey } from '@/server/throttle';

const DAY_MS = 86_400_000;
export const HEATMAP_DAYS = 60;
export const QUESTION_DAYS = 180;

export async function recordClick(request: Request, slug: string, placement: Placement, sourcePath: string | null): Promise<void> {
  // Sto szybkich kliknięć jednej osoby to nie sto przejść.
  if (!(await allow(visitorKey(request, 'przejscie'), { limit: 30 }))) return;
  const db = database();
  const [offer] = await db.select({ id: offers.id }).from(offers).where(eq(offers.slug, slug));
  if (offer) await db.insert(offerClicks).values({ offerId: offer.id, placement, sourcePath });
}

async function clicksReport(range: AnalyticsRange, today: string): Promise<AnalyticsReport['clicks']> {
  const db = database();
  const { from, previousFrom } = periods(today, range);
  const day = dayOf(offerClicks.occurredAt);
  const current = sql<boolean>`${offerClicks.occurredAt} >= ${dayStart(from)}`;
  const since = gte(offerClicks.occurredAt, dayStart(previousFrom));
  // Numery kolumn w GROUP BY: ten sam parametr wysłany drugi raz baza uznaje za inne wyrażenie.
  const [days, rows, pages] = await Promise.all([
    db.select({ day, count: count() }).from(offerClicks).where(since).groupBy(sql`1`),
    db.select({ current, offerId: offerClicks.offerId, placement: offerClicks.placement, source: offerClicks.sourcePath, count: count() }).from(offerClicks).where(since).groupBy(sql`1`, offerClicks.offerId, offerClicks.placement, offerClicks.sourcePath),
    getPages(),
  ]);
  const ids = [...new Set(rows.map((r) => r.offerId))];
  // Także oferty już wycofane: kliknęli w nie ludzie w tym okresie.
  const named = ids.length === 0 ? [] : await db
    .select({ id: offers.id, slug: offers.slug, status: offers.status, input: offerVersions.input })
    .from(offers)
    .innerJoin(offerVersions, and(eq(offerVersions.offerId, offers.id), eq(offerVersions.version, sql`coalesce(${offers.publishedRevision}, ${offers.currentRevision})`)))
    .where(inArray(offers.id, ids));
  const offer = new Map(named.map((o) => [o.id, o]));
  const titles = new Map(pages.map((p) => [p.path, p.h1]));
  const perDay = new Map(days.map((d) => [d.day, d.count]));
  const sum = (wanted: boolean) => rows.reduce((total, r) => total + (r.current === wanted ? r.count : 0), 0);
  const total = metric(sum(true), sum(false));
  const known = rows.reduce((n, r) => n + (r.current && r.source !== null ? r.count : 0), 0);
  const page = (path: string) => ({ key: path, label: titles.get(path) ?? path, detail: titles.has(path) ? path : undefined, href: titles.has(path) ? path : undefined });
  return {
    total,
    daily: fillDays(from, range, perDay),
    previousDaily: fillDays(previousFrom, range, perDay),
    byOffer: rank(rows, (r) => {
      const o = offer.get(r.offerId);
      return o ? { key: o.slug, label: o.input.productName, detail: o.input.insurerName, href: o.status === 'published' ? `/ubezpieczyciel/${o.slug}/` : undefined } : null;
    }),
    byInsurer: rank(rows, (r) => {
      const name = offer.get(r.offerId)?.input.insurerName;
      return name ? { key: name, label: name } : null;
    }),
    byCategory: rank(rows, (r) => {
      const type = offer.get(r.offerId)?.input.productType;
      return type ? { key: type, label: PRODUCT_TYPE_LABELS[type] } : null;
    }),
    byPlacement: rank(rows, ({ placement }) => ({ key: placement, label: isPlacement(placement) ? PLACEMENTS[placement] : placement })),
    byPost: rank(rows, ({ source }) => (source && /^\/blog\/[^/]+\/$/.test(source) ? page(source) : null)),
    bySource: rank(rows, ({ source }) => (source ? page(source) : null)),
    sourceShare: total.current === 0 ? 0 : Math.round((known / total.current) * 100),
  };
}

async function advisorReport(range: AnalyticsRange, today: string): Promise<AnalyticsReport['advisor']> {
  const db = database();
  const { from, previousFrom } = periods(today, range);
  const current = sql<boolean>`${advisorQuestions.createdAt} >= ${dayStart(from)}`;
  const same = sql<string>`lower(regexp_replace(${advisorQuestions.question}, '[[:space:]?.!]+$', ''))`;
  const grouped = () =>
    db
      .select({ text: sql<string>`min(${advisorQuestions.question})`, count: count(), offers: sql<number>`round(avg(${advisorQuestions.offers}), 1)::float`, topic: sql<string>`mode() WITHIN GROUP (ORDER BY ${advisorQuestions.topic})` })
      .from(advisorQuestions)
      .groupBy(same)
      .orderBy(sql`2 DESC, 1`)
      .limit(10)
      .$dynamic();
  const [sums, top, missing] = await Promise.all([
    db.select({ current, count: count(), without: sql<number>`(count(*) FILTER (WHERE ${advisorQuestions.offers} = 0))::int` }).from(advisorQuestions).where(gte(advisorQuestions.createdAt, dayStart(previousFrom))).groupBy(sql`1`),
    grouped().where(current),
    grouped().where(and(current, eq(advisorQuestions.offers, 0))),
  ]);
  const of = (wanted: boolean) => sums.find((s) => s.current === wanted) ?? { count: 0, without: 0 };
  const label = (rows: QuestionRow[]): QuestionRow[] => rows.map((r) => ({ ...r, topic: ADVISOR_TOPICS[r.topic as keyof typeof ADVISOR_TOPICS] ?? r.topic }));
  return { configured: advisorConfigured(), questions: metric(of(true).count, of(false).count), withoutOffers: metric(of(true).without, of(false).without), top: label(top), missing: label(missing) };
}

async function catalogReport(now: Date): Promise<AnalyticsReport['catalog']> {
  const db = database();
  const [published, statuses] = await Promise.all([
    db.select({ slug: offers.slug, input: offerVersions.input, validUntil: offerVersions.validUntil }).from(offers).innerJoin(offerVersions, and(eq(offerVersions.offerId, offers.id), eq(offerVersions.version, offers.publishedRevision))).where(eq(offers.status, 'published')),
    db.select({ status: offers.status, count: count() }).from(offers).groupBy(offers.status),
  ]);
  const active = published.filter((o) => !o.validUntil || o.validUntil > now);
  const deadlines = published
    .filter((o) => o.validUntil !== null)
    .map((o): Deadline => ({ slug: o.slug, name: o.input.productName, insurer: o.input.insurerName, validUntil: o.validUntil!.toISOString(), daysLeft: Math.ceil((o.validUntil!.getTime() - now.getTime()) / DAY_MS) }))
    .sort((a, b) => a.validUntil.localeCompare(b.validUntil));
  const byStatus: Record<OfferStatus, number> = { draft: 0, published: 0, archived: 0 };
  for (const s of statuses) byStatus[s.status] = s.count;
  return {
    active: active.length,
    expired: deadlines.filter((d) => d.daysLeft <= 0),
    expiring: deadlines.filter((d) => d.daysLeft > 0 && d.daysLeft <= SOON_DAYS),
    byCategory: Object.entries(PRODUCT_TYPE_LABELS).map(([type, label]) => ({ label, count: active.filter((o) => o.input.productType === type).length })),
    byStatus,
  };
}

export async function analyticsReport(range: AnalyticsRange, now = new Date()): Promise<AnalyticsReport> {
  const today = warsawDay(now);
  const [clicks, advisor, catalog] = await Promise.all([clicksReport(range, today), advisorReport(range, today), catalogReport(now)]);
  return { range, clicks, advisor, catalog };
}

/** Codzienne porządki: usuwa dane, których okres przechowywania minął. */
export async function removeOldMeasurements(now = new Date()): Promise<{ clicks: number; questions: number }> {
  const db = database();
  const heatmapLimit = addDays(warsawDay(now), -HEATMAP_DAYS);
  const clicks = await db.delete(heatmapClicks).where(lt(heatmapClicks.occurredAt, dayStart(heatmapLimit))).returning({ id: heatmapClicks.id });
  await db.delete(heatmapViews).where(lt(heatmapViews.day, heatmapLimit));
  const questions = await db.delete(advisorQuestions).where(lt(advisorQuestions.createdAt, dayStart(addDays(warsawDay(now), -QUESTION_DAYS)))).returning({ id: advisorQuestions.id });
  await db.delete(authAttempts).where(lt(authAttempts.windowStart, sql`now() - interval '1 day'`));
  return { clicks: clicks.length, questions: questions.length };
}
