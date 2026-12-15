import 'server-only';
import { and, desc, eq, sql } from 'drizzle-orm';
import { database, type Database, type Transaction } from '@/db/client';
import { adminUsers, importRuns, offerSources, offers } from '@/db/schema';
import { FeedError, PREVIEW_MINUTES, countPlan, offerFingerprint, parseFeed, type FeedIssue, type ImportCounts, type ImportEntry, type ImportPreview, type ImportRun } from '@/lib/offer-feed';
import { isExpired, sameOffer, type AdminOffer } from '@/lib/offer-input';
import { reviewOffer } from '@/lib/offer-review';
import { audit } from '@/server/admin-auth';
import { HttpError } from '@/server/errors';
import { listOffers, saveOfferIn } from '@/server/offer-repository';

const SOURCE = 'json';
const CHANGED = 'Oferty zmieniły się od czasu podglądu. Nic nie zapisaliśmy. Sprawdź paczkę jeszcze raz.';

type Run = typeof importRuns.$inferSelect;
const view = (run: Run): ImportPreview => ({
  id: run.id,
  status: run.status === 'preview' && run.expiresAt <= new Date() ? 'expired' : run.status,
  startedAt: run.startedAt.toISOString(),
  expiresAt: run.expiresAt.toISOString(),
  plan: run.plan,
  result: run.result,
});
export const describeCounts = (c: ImportCounts): string => `nowe ${c.created}, zmiany ${c.updated}, bez zmian ${c.unchanged}, błędne ${c.rejected}`;

/** Z jaką ofertą łączy się rekord: zapamiętane powiązanie, a bez niego adres oferty równy identyfikatorowi. */
export async function sourceLinks(db: Database | Transaction, source: string): Promise<Map<string, string>> {
  const rows = await db.select({ externalId: offerSources.externalId, slug: offers.slug }).from(offerSources).innerJoin(offers, eq(offers.id, offerSources.offerId)).where(eq(offerSources.source, source));
  return new Map(rows.map((r) => [r.externalId, r.slug]));
}
export async function rememberLink(tx: Transaction, source: string, externalId: string, offerId: string): Promise<void> {
  await tx.insert(offerSources).values({ source, externalId, offerId, lastSeenAt: new Date() }).onConflictDoUpdate({ target: [offerSources.source, offerSources.externalId], set: { lastSeenAt: new Date() } });
}

export async function importOverview(): Promise<{ runs: ImportRun[]; stale: number }> {
  const [rows, catalog] = await Promise.all([
    database().select({ run: importRuns, author: adminUsers.displayName }).from(importRuns).leftJoin(adminUsers, eq(adminUsers.id, importRuns.actorId)).orderBy(desc(importRuns.startedAt)).limit(20),
    listOffers(),
  ]);
  return {
    stale: catalog.filter((o) => o.status === 'published' && reviewOffer(o).some((i) => i.category === 'freshness' && i.severity === 'action')).length,
    runs: rows.map(({ run, author }) => {
      const { plan, ...rest } = view(run);
      return { ...rest, counts: run.result ?? countPlan(plan), author };
    }),
  };
}

export async function getPreview(id: string): Promise<ImportPreview> {
  const [run] = await database().select().from(importRuns).where(eq(importRuns.id, id));
  if (!run) throw new HttpError(404, 'Nie ma takiego importu.');
  return view(run);
}

export async function previewImport(payload: unknown, actorId: string): Promise<ImportPreview> {
  let feed: ReturnType<typeof parseFeed>;
  try {
    feed = parseFeed(payload);
  } catch (error) {
    if (error instanceof FeedError) throw new HttpError(400, error.message);
    throw error;
  }
  const db = database();
  const [links, catalog] = await Promise.all([sourceLinks(db, SOURCE), listOffers()]);
  const bySlug = new Map(catalog.map((o) => [o.slug, o]));
  const linked = new Set(links.values());
  const errors: FeedIssue[] = [...feed.errors];
  const entries: ImportEntry[] = [];
  for (const record of feed.records) {
    const direct = bySlug.get(record.externalId);
    const current = bySlug.get(links.get(record.externalId) ?? '') ?? (direct && !linked.has(direct.slug) ? direct : undefined);
    const inPackage = feed.records.find((o) => o !== record && offerFingerprint(o.input) === offerFingerprint(record.input));
    if (inPackage) {
      errors.push({ index: record.index, externalId: record.externalId, messages: [`externalId: Ta sama oferta jest w paczce także jako ${inPackage.externalId}.`] });
      continue;
    }
    const twin = current ? undefined : catalog.find((o) => offerFingerprint(o.input) === offerFingerprint(record.input));
    if (twin) {
      errors.push({ index: record.index, externalId: record.externalId, messages: [`externalId: Ta oferta jest już w katalogu. Aby ją zmienić, wpisz identyfikator ${[...links].find(([, slug]) => slug === twin.slug)?.[0] ?? twin.slug}.`] });
      continue;
    }
    entries.push({
      ...record,
      action: !current ? 'new' : isUnchanged(record, current) ? 'unchanged' : 'update',
      slug: current?.slug ?? null,
      revision: current?.revision ?? null,
      previous: current ? { input: current.input, validUntil: current.validUntil } : null,
    });
  }
  const plan = { total: feed.total, entries, errors: errors.sort((a, b) => a.index - b.index) };
  return db.transaction(async (tx) => {
    const [run] = await tx.insert(importRuns).values({ actorId, status: entries.length > 0 ? 'preview' : 'rejected', plan, expiresAt: new Date(Date.now() + PREVIEW_MINUTES * 60_000) }).returning();
    await audit(tx, actorId, 'import.previewed', { name: describeCounts(countPlan(plan)), runId: run!.id });
    return view(run!);
  });
}

const isUnchanged = (record: Pick<ImportEntry, 'input' | 'validUntil'>, current: AdminOffer) => record.validUntil === current.validUntil && sameOffer(record.input, current.input);

/** Cała paczka w jednej transakcji. Powtórne wywołanie zwraca wynik pierwszego. */
export async function applyImport(id: string, actorId: string, skipErrors: boolean): Promise<ImportPreview> {
  return database().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(914382)`);
    const [run] = await tx.select().from(importRuns).where(eq(importRuns.id, id)).for('update');
    if (!run) throw new HttpError(404, 'Nie ma takiego importu.');
    if (run.status === 'applied') return view(run);
    if (view(run).status !== 'preview') throw new HttpError(409, 'Podgląd wygasł albo nie ma w nim poprawnych ofert. Sprawdź paczkę jeszcze raz.');
    if (run.plan.errors.length > 0 && !skipErrors) throw new HttpError(422, 'Zaznacz, że pomijasz błędne rekordy, albo popraw paczkę.');

    const catalog = new Map((await listOffers(tx)).map((o) => [o.slug, o]));
    const result: ImportCounts = { created: 0, updated: 0, unchanged: 0, rejected: run.plan.errors.length };
    for (const entry of run.plan.entries) {
      if (isExpired(entry.validUntil)) throw new HttpError(409, `${entry.input.productName}: oferta straciła ważność od czasu podglądu.`);
      const links = await sourceLinks(tx, SOURCE);
      const current = catalog.get(entry.slug ?? links.get(entry.externalId) ?? '');
      if (current && isUnchanged(entry, current)) {
        // Także wtedy, gdy identyczną paczkę ktoś zapisał chwilę wcześniej.
        result.unchanged++;
        await rememberLink(tx, SOURCE, entry.externalId, await offerId(tx, current.slug));
        continue;
      }
      if (current ? current.revision !== entry.revision : entry.slug !== null) throw new HttpError(409, CHANGED);
      const saved = await saveOfferIn(tx, { input: entry.input, validUntil: entry.validUntil, existing: current && { slug: current.slug, revision: current.revision } }, actorId);
      await rememberLink(tx, SOURCE, entry.externalId, saved.id);
      if (current) result.updated++;
      else result.created++;
    }
    const [done] = await tx.update(importRuns).set({ status: 'applied', completedAt: new Date(), result }).where(and(eq(importRuns.id, id))).returning();
    await audit(tx, actorId, 'import.applied', { name: describeCounts(result), runId: id });
    return view(done!);
  });
}

async function offerId(tx: Transaction, slug: string): Promise<string> {
  const [row] = await tx.select({ id: offers.id }).from(offers).where(eq(offers.slug, slug));
  return row!.id;
}
