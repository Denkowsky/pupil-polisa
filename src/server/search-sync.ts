import 'server-only';
import { and, eq, gte, lt, sql } from 'drizzle-orm';
import { createSign } from 'node:crypto';
import { z } from 'zod';
import { database } from '@/db/client';
import { searchRuns, searchStats } from '@/db/schema';
import { addDays, warsawDay } from '@/lib/analytics';
import type { SearchSource, SeoConfig } from '@/lib/seo-report';
import { audit } from '@/server/admin-auth';

const TIMEOUT_MS = 30_000;
/** Google podaje gotowe dane po 2–3 dniach, więc codziennie pobieramy ostatnie dni jeszcze raz. */
const RECENT_DAYS = 10;
const HISTORY_DAYS = 90;
/** Raport za 90 dni porównuje z poprzednimi 90, a starszych danych nie pokazujemy. */
const KEEP_DAYS = 200;
const ROWS_PER_PAGE = 25_000;
const MAX_PAGES = 4;

const VARIABLES: Record<SearchSource, string[]> = { google: ['GSC_CLIENT_EMAIL', 'GSC_PRIVATE_KEY', 'GSC_SITE_URL'], bing: ['BING_WEBMASTER_API_KEY', 'BING_SITE_URL'] };
const SITE: Record<SearchSource, string> = { google: 'GSC_SITE_URL', bing: 'BING_SITE_URL' };
const SOURCES: SearchSource[] = ['google', 'bing'];
/** Adresy podmienia tylko test panelu. */
const GOOGLE_TOKEN = () => process.env.GSC_TOKEN_URL || 'https://oauth2.googleapis.com/token';
const GOOGLE_API = () => process.env.GSC_API_URL || 'https://www.googleapis.com/webmasters/v3';
const BING_API = () => process.env.BING_API_URL || 'https://ssl.bing.com/webmaster/api.svc/json';

const missing = (source: SearchSource) => VARIABLES[source].filter((name) => !process.env[name]);

interface Row { day: string; dimension: 'site' | 'query' | 'page'; key: string; clicks: number; impressions: number; position: number | null }

/** Błąd, którego treść można pokazać w panelu: bez klucza i bez adresu z kluczem. */
class SourceError extends Error {}

async function call(url: string, init: RequestInit, name: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new SourceError(`${name} nie odpowiada. Spróbuj ponownie później.`);
  }
  if (response.ok) return response.json().catch(() => null);
  if ([400, 401, 403].includes(response.status)) throw new SourceError(`${name} odrzuca dostęp (kod ${response.status}). Sprawdź zmienne i to, czy konto ma dostęp do witryny.`);
  throw new SourceError(`${name} zwraca błąd ${response.status}.`);
}

async function googleToken(): Promise<string> {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({ iss: process.env.GSC_CLIENT_EMAIL, scope: 'https://www.googleapis.com/auth/webmasters.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  let signature: string;
  try {
    // Vercel przechowuje klucz w jednym wierszu, ze znakami \n zamiast nowych linii.
    signature = createSign('RSA-SHA256').update(unsigned).sign(process.env.GSC_PRIVATE_KEY!.replace(/\\n/g, '\n'), 'base64url');
  } catch {
    throw new SourceError('Zmienna GSC_PRIVATE_KEY nie zawiera prawidłowego klucza prywatnego.');
  }
  const body = new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` });
  const parsed = z.object({ access_token: z.string().min(1) }).safeParse(await call(GOOGLE_TOKEN(), { method: 'POST', body }, 'Google'));
  if (!parsed.success) throw new SourceError('Google nie wydał tokenu dostępu.');
  return parsed.data.access_token;
}

const googleRows = z.object({ rows: z.array(z.object({ keys: z.array(z.string()), clicks: z.number(), impressions: z.number(), position: z.number().optional() })).default([]) });

async function fromGoogle(from: string, to: string): Promise<Row[]> {
  const token = await googleToken();
  const url = `${GOOGLE_API()}/sites/${encodeURIComponent(process.env.GSC_SITE_URL!)}/searchAnalytics/query`;
  const read = async (dimension: Row['dimension']): Promise<Row[]> => {
    const result: Row[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const body = JSON.stringify({ startDate: from, endDate: to, dimensions: dimension === 'site' ? ['date'] : ['date', dimension], rowLimit: ROWS_PER_PAGE, startRow: page * ROWS_PER_PAGE });
      const parsed = googleRows.safeParse(await call(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body }, 'Google'));
      if (!parsed.success) throw new SourceError('Google zwraca dane w nieznanym formacie.');
      for (const r of parsed.data.rows) result.push({ day: r.keys[0]!, dimension, key: r.keys[1] ?? '', clicks: Math.round(r.clicks), impressions: Math.round(r.impressions), position: r.position ?? null });
      if (parsed.data.rows.length < ROWS_PER_PAGE) break;
    }
    return result;
  };
  return [...(await read('site')), ...(await read('query')), ...(await read('page'))];
}

const bingDate = z.string().transform((value, context) => {
  const ms = value.match(/\/Date\((-?\d+)/)?.[1];
  return ms ? new Date(Number(ms)) : (context.addIssue({ code: 'custom', message: 'data' }), z.NEVER);
});
const bingSite = z.object({ d: z.array(z.object({ Date: bingDate, Clicks: z.number(), Impressions: z.number() })) });
const bingKeys = z.object({ d: z.array(z.object({ Date: bingDate, Query: z.string(), Clicks: z.number(), Impressions: z.number(), AvgImpressionPosition: z.number() })) });

/** Bing nie przyjmuje zakresu dat: zwraca całą historię, a zapytania i podstrony w sumach tygodniowych. */
async function fromBing(from: string, to: string): Promise<Row[]> {
  const read = <S extends z.ZodType>(method: string, schema: S): Promise<z.output<S>> =>
    call(`${BING_API()}/${method}?siteUrl=${encodeURIComponent(process.env.BING_SITE_URL!)}&apikey=${encodeURIComponent(process.env.BING_WEBMASTER_API_KEY!)}`, {}, 'Bing').then((data) => {
      const parsed = schema.safeParse(data);
      if (!parsed.success) throw new SourceError('Bing zwraca dane w nieznanym formacie.');
      return parsed.data;
    });
  const [site, queries, pages] = [await read('GetRankAndTrafficStats', bingSite), await read('GetQueryStats', bingKeys), await read('GetPageStats', bingKeys)];
  // Data Binga to północ czasu pacyficznego, więc po stronie UTC jest ten sam dzień.
  const day = (date: Date) => date.toISOString().slice(0, 10);
  const keyed = (rows: z.output<typeof bingKeys>['d'], dimension: 'query' | 'page'): Row[] => rows.map((r) => ({ day: day(r.Date), dimension, key: r.Query, clicks: r.Clicks, impressions: r.Impressions, position: r.AvgImpressionPosition > 0 ? r.AvgImpressionPosition : null }));
  const rows: Row[] = [...site.d.map((r): Row => ({ day: day(r.Date), dimension: 'site', key: '', clicks: r.Clicks, impressions: r.Impressions, position: null })), ...keyed(queries.d, 'query'), ...keyed(pages.d, 'page')];
  return rows.filter((r) => r.day >= from && r.day <= to);
}

/** Wiersze o tym samym kluczu łączymy: baza przyjmuje jeden na dzień. */
function merge(rows: Row[]): Row[] {
  const merged = new Map<string, Row>();
  for (const row of rows) {
    const key = row.key.slice(0, 500);
    const id = JSON.stringify([row.day, row.dimension, key]);
    const old = merged.get(id);
    if (!old) merged.set(id, { ...row, key });
    else {
      const impressions = old.impressions + row.impressions;
      const position = old.position === null || row.position === null || impressions === 0 ? (old.position ?? row.position) : (old.position * old.impressions + row.position * row.impressions) / impressions;
      merged.set(id, { ...old, clicks: old.clicks + row.clicks, impressions, position });
    }
  }
  return [...merged.values()];
}

async function store(source: SearchSource, from: string, rows: Row[]): Promise<void> {
  await database().transaction(async (tx) => {
    // Cały okres wymieniamy naraz: zapytania, które zniknęły z danych, nie zostają w raporcie.
    await tx.delete(searchStats).where(and(eq(searchStats.source, source), gte(searchStats.day, from)));
    for (let i = 0; i < rows.length; i += 2000) await tx.insert(searchStats).values(rows.slice(i, i + 2000).map((r) => ({ ...r, source }))).onConflictDoNothing();
    await tx.delete(searchStats).where(and(eq(searchStats.source, source), lt(searchStats.day, addDays(warsawDay(new Date()), -KEEP_DAYS))));
  });
}

export interface SyncResult { source: SearchSource; status: 'ok' | 'error' | 'skipped' | 'busy'; rows: number; message?: string | undefined }

async function syncSource(source: SearchSource, days: number): Promise<SyncResult> {
  if (missing(source).length > 0) return { source, status: 'skipped', rows: 0 };
  const db = database();
  const run = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(914391)`);
    // Przerwane zadanie nie blokuje kolejnych dłużej niż 10 minut.
    const [running] = await tx.select({ id: searchRuns.id }).from(searchRuns).where(and(eq(searchRuns.source, source), eq(searchRuns.status, 'running'), gte(searchRuns.startedAt, sql`now() - interval '10 minutes'`)));
    return running ? null : (await tx.insert(searchRuns).values({ source, status: 'running' }).returning({ id: searchRuns.id }))[0]!;
  });
  if (!run) return { source, status: 'busy', rows: 0 };
  const finish = (values: Partial<typeof searchRuns.$inferInsert>) => db.update(searchRuns).set({ ...values, finishedAt: new Date() }).where(eq(searchRuns.id, run.id));
  try {
    const to = warsawDay(new Date());
    const from = addDays(to, -days);
    const rows = merge(await (source === 'google' ? fromGoogle(from, to) : fromBing(from, to)));
    await store(source, from, rows);
    await finish({ status: 'ok', rows: rows.length });
    return { source, status: 'ok', rows: rows.length };
  } catch (cause) {
    if (!(cause instanceof SourceError)) console.error(`[seo] Synchronizacja ${source} nie powiodła się, kod: ${(cause as { cause?: { code?: string } } | null)?.cause?.code ?? 'nieznany'}`);
    const message = cause instanceof SourceError ? cause.message : 'Nie udało się zapisać danych.';
    await finish({ status: 'error', error: message });
    return { source, status: 'error', rows: 0, message };
  }
}

/** `recent`: ostatnie dni. `history`: 90 dni wstecz, na początek albo po dłuższej przerwie. */
export async function syncSearch(mode: 'recent' | 'history', actorId: string | null): Promise<SyncResult[]> {
  const days = mode === 'history' ? HISTORY_DAYS : RECENT_DAYS;
  const results: SyncResult[] = [];
  for (const source of SOURCES) results.push(await syncSource(source, days));
  const done = results.filter((r) => r.status === 'ok' || r.status === 'error');
  if (actorId && done.length > 0) await audit(database(), actorId, done.some((r) => r.status === 'ok') ? 'seo.synced' : 'seo.failed', { name: mode === 'history' ? 'historia z 90 dni' : 'ostatnie dni' });
  return results;
}

export async function searchConfig(): Promise<SeoConfig[]> {
  const runs = await database().selectDistinctOn([searchRuns.source]).from(searchRuns).orderBy(searchRuns.source, sql`${searchRuns.startedAt} DESC`);
  return SOURCES.map((source) => {
    const run = runs.find((r) => r.source === source);
    const lacking = missing(source);
    return { source, configured: lacking.length === 0, missing: lacking, site: process.env[SITE[source]] || null, lastRun: run ? { status: run.status, rows: run.rows, error: run.error, startedAt: run.startedAt.toISOString() } : null };
  });
}
