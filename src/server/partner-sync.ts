import 'server-only';
import { and, desc, eq, like, notInArray, sql } from 'drizzle-orm';
import { database, type Transaction } from '@/db/client';
import { adminUsers, auditLogs, partnerSnapshots } from '@/db/schema';
import { FeedError, mergePartner, offerFingerprint, parsePartnerFeed, type PartnerRecord, type SyncAction, type SyncItem, type SyncPlan, type SyncRun } from '@/lib/offer-feed';
import { canonical, publishBlockers, sameOffer, type AdminOffer, type OfferInput } from '@/lib/offer-input';
import { changedFields, compareSnapshots, fieldName, type RadarReport } from '@/lib/partner-radar';
import { HttpError } from '@/server/errors';
import { rememberLink, sourceLinks } from '@/server/import-repository';
import { changePublicationIn, listOffers, saveOfferIn } from '@/server/offer-repository';
import { hashToken } from '@/server/password';
import { refreshPublicOffers } from '@/server/public-offers';

const SOURCE = 'siec';
const PLAN_MINUTES = 15;
const TIMEOUT_MS = 15_000;
const LIMIT_BYTES = 4 * 1024 * 1024;
const OUTDATED = 'Dane w sieci albo w katalogu zmieniły się od czasu podglądu. Sprawdź aktualizacje jeszcze raz.';
const KEEP_SNAPSHOTS = 30;
const VARIABLES = ['PARTNER_FEED_NAME', 'PARTNER_FEED_URL', 'PARTNER_FEED_TOKEN'] as const;

/**
 * Połączenie z siecią partnerską. Adres z PARTNER_FEED_URL zwraca oferty w formacie paczki JSON (src/lib/offer-feed.ts).
 * Gdy wybrana sieć ma własny format, zamianę na PartnerRecord dopisujemy w `fetchRecords`. Reszta modułu zostaje bez zmian.
 */
function connection() {
  const [name, url, token] = VARIABLES.map((v) => process.env[v]?.trim() ?? '');
  const missing = VARIABLES.filter((v) => !process.env[v]?.trim());
  return { name: name!, url: url!, token: token!, missing };
}

async function fetchRecords(): Promise<PartnerRecord[]> {
  const { url, token, missing } = connection();
  if (missing.length > 0) throw new HttpError(503, `Sieć partnerska nie jest skonfigurowana. Uzupełnij: ${missing.join(', ')}.`);
  const target = URL.canParse(url) ? new URL(url) : null;
  if (!target || (target.protocol !== 'https:' && target.hostname !== '127.0.0.1')) throw new HttpError(503, 'PARTNER_FEED_URL musi być adresem https://.');
  let body: string;
  try {
    // Bez podążania za przekierowaniem: token nie trafi pod inny adres.
    const response = await fetch(target, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
    if (!response.ok) throw new HttpError(502, `Sieć odpowiedziała błędem HTTP ${response.status}.`);
    body = await response.text();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, 'Nie udało się połączyć z siecią. Spróbuj ponownie za chwilę.');
  }
  if (body.length > LIMIT_BYTES) throw new HttpError(502, 'Odpowiedź sieci jest zbyt duża.');
  try {
    return parsePartnerFeed(JSON.parse(body));
  } catch (error) {
    throw new HttpError(502, error instanceof FeedError ? error.message : 'Sieć nie zwróciła poprawnego JSON.');
  }
}

/** Nowy stan zapisujemy tylko po zmianie. Dzięki temu radar pokazuje ostatnie różnice także po kolejnych sprawdzeniach. */
async function saveSnapshot(records: PartnerRecord[]): Promise<void> {
  const ordered = [...records].sort((a, b) => (a.externalId < b.externalId ? -1 : 1));
  const hash = hashToken(canonical(ordered));
  await database().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(914383)`);
    const recent = await tx.select({ id: partnerSnapshots.id, hash: partnerSnapshots.hash }).from(partnerSnapshots).where(eq(partnerSnapshots.source, SOURCE)).orderBy(desc(partnerSnapshots.capturedAt)).limit(KEEP_SNAPSHOTS);
    if (recent[0]?.hash === hash) {
      await tx.update(partnerSnapshots).set({ checkedAt: new Date() }).where(eq(partnerSnapshots.id, recent[0].id));
      return;
    }
    if (recent.length === KEEP_SNAPSHOTS) await tx.delete(partnerSnapshots).where(and(eq(partnerSnapshots.source, SOURCE), notInArray(partnerSnapshots.id, recent.slice(0, -1).map((r) => r.id))));
    await tx.insert(partnerSnapshots).values({ source: SOURCE, hash, records: ordered });
  });
}

interface Planned {
  item: SyncItem;
  record: PartnerRecord;
  input: OfferInput;
  current: AdminOffer | undefined;
}

async function buildPlan(): Promise<{ plan: SyncPlan; planned: Planned[] }> {
  const records = await fetchRecords();
  await saveSnapshot(records);
  const [links, catalog] = await Promise.all([sourceLinks(database(), SOURCE), listOffers()]);
  const bySlug = new Map(catalog.map((o) => [o.slug, o]));
  const planned = records.map((record): Planned => {
    const current = bySlug.get(links.get(record.externalId) ?? '');
    const twin = current ? undefined : (catalog.find((o) => offerFingerprint(o.input) === offerFingerprint(record.offer)) ?? catalog.find((o) => o.input.affiliateUrl === record.offer.affiliateUrl));
    const input = mergePartner(record, current?.input ?? null);
    const same = current && sameOffer(input, current.input) && record.validUntil === current.validUntil;
    const action: SyncAction = twin ? 'duplicate' : !current ? 'create' : same ? 'unchanged' : 'update';
    const changes = action === 'update' ? changedFields({ ...current!.input, validUntil: current!.validUntil }, { ...input, validUntil: record.validUntil }).map(fieldName) : [];
    return {
      record,
      input,
      current,
      item: { action, externalId: record.externalId, slug: current?.slug ?? twin?.slug ?? null, insurerName: input.insurerName, productName: input.productName, changes, blockers: action === 'create' || action === 'update' ? publishBlockers(input, record.validUntil) : [] },
    };
  });
  const present = new Set(records.map((r) => r.externalId));
  const withdrawn = [...links].filter(([id, slug]) => !present.has(id) && bySlug.get(slug)?.status === 'published').map(([, slug]) => ({ slug, productName: bySlug.get(slug)!.input.productName }));
  const count = (action: SyncAction) => planned.filter((p) => p.item.action === action).length;
  const createdAt = new Date();
  return {
    planned,
    plan: {
      hash: hashToken(canonical(planned.map((p) => [p.item.action, p.record, p.item.slug, p.current?.revision ?? null]))),
      createdAt: createdAt.toISOString(),
      expiresAt: new Date(createdAt.getTime() + PLAN_MINUTES * 60_000).toISOString(),
      sourceRecords: records.length,
      counts: { create: count('create'), update: count('update'), unchanged: count('unchanged'), duplicate: count('duplicate') },
      items: planned.map((p) => p.item),
      withdrawn,
    },
  };
}

const summary = ({ counts, withdrawn }: SyncPlan): string => `nowe ${counts.create}, zmiany ${counts.update}, bez zmian ${counts.unchanged}, duplikaty ${counts.duplicate}, brak w sieci ${withdrawn.length}`;
const log = (tx: Transaction | ReturnType<typeof database>, actorId: string | null, action: string, name: string) => tx.insert(auditLogs).values({ actorId, action: `partner_sync.${action}`, details: { name } });

const failure = (error: unknown) => (error instanceof HttpError ? error.message : 'Nieoczekiwany błąd.');

export async function previewSync(actorId: string): Promise<SyncPlan> {
  try {
    const { plan } = await buildPlan();
    await log(database(), actorId, 'previewed', summary(plan));
    return plan;
  } catch (error) {
    if (connection().missing.length === 0) await log(database(), actorId, 'failed', failure(error));
    throw error;
  }
}

/** Codzienne sprawdzenie. Niczego nie zapisuje w katalogu: odkłada stan dla radaru i wpis w historii. */
export async function scheduledSync(): Promise<'pominięto' | 'sprawdzono' | 'błąd'> {
  if (connection().missing.length > 0) return 'pominięto';
  try {
    const { plan } = await buildPlan();
    await log(database(), null, 'scheduled', summary(plan));
    return 'sprawdzono';
  } catch (error) {
    await log(database(), null, 'failed', failure(error));
    return 'błąd';
  }
}

/**
 * Zapisuje wybrane oferty, jeśli od podglądu nic się nie zmieniło ani w sieci, ani w katalogu.
 * Kompletne trafiają na stronę, a te bez opisu zostają szkicami.
 */
export async function applySync(hash: string, selected: string[], actorId: string): Promise<{ published: number; drafts: number }> {
  const { plan, planned } = await buildPlan();
  if (plan.hash !== hash) throw new HttpError(409, OUTDATED);
  const chosen = planned.filter((p) => selected.includes(p.record.externalId) && (p.item.action === 'create' || p.item.action === 'update'));
  if (chosen.length !== new Set(selected).size) throw new HttpError(400, 'Wybrane oferty nie pasują do podglądu.');
  let published = 0;
  await database().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(914382)`);
    // Ktoś mógł zapisać te same oferty, gdy czekaliśmy na blokadę.
    const links = await sourceLinks(tx, SOURCE);
    if (chosen.some((p) => !p.current && links.has(p.record.externalId))) throw new HttpError(409, OUTDATED);
    for (const { record, input, current, item } of chosen) {
      const saved = await saveOfferIn(tx, { input, validUntil: record.validUntil, existing: current && { slug: current.slug, revision: current.revision } }, actorId);
      await rememberLink(tx, SOURCE, record.externalId, saved.id);
      if (item.blockers.length > 0) continue;
      await changePublicationIn(tx, [{ slug: saved.slug, revision: saved.revision, action: 'publish' }], actorId);
      published++;
    }
    await log(tx, actorId, 'applied', `opublikowane ${published}, szkice ${chosen.length - published}`);
  });
  if (published > 0) refreshPublicOffers();
  return { published, drafts: chosen.length - published };
}

export interface SyncOverview {
  source: string | null;
  missing: string[];
  runs: SyncRun[];
  radar: RadarReport | null;
}

export async function syncOverview(): Promise<SyncOverview> {
  const { name, missing } = connection();
  const db = database();
  const [runs, snapshots] = await Promise.all([
    db.select({ log: auditLogs, author: adminUsers.displayName }).from(auditLogs).leftJoin(adminUsers, eq(adminUsers.id, auditLogs.actorId)).where(like(auditLogs.action, 'partner\\_sync.%')).orderBy(desc(auditLogs.createdAt)).limit(10),
    db.select().from(partnerSnapshots).where(eq(partnerSnapshots.source, SOURCE)).orderBy(desc(partnerSnapshots.capturedAt)).limit(2),
  ]);
  const [current, previous] = snapshots;
  return {
    source: name || null,
    missing,
    runs: runs.map(({ log: l, author }) => ({ action: l.action.replace('partner_sync.', ''), createdAt: l.createdAt.toISOString(), author, summary: l.details.name ?? '' })),
    radar: current
      ? { source: name, previousAt: previous?.capturedAt.toISOString() ?? null, currentAt: current.capturedAt.toISOString(), checkedAt: current.checkedAt.toISOString(), ...compareSnapshots(previous?.records ?? null, current.records) }
      : null,
  };
}
