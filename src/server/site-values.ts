import 'server-only';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import { revalidateTag, unstable_cache } from 'next/cache';
import { cache } from 'react';
import { textEntry, translator, type Translate } from '@/config/texts';
import { database, type Database, type Transaction } from '@/db/client';
import { adminUsers, mediaAssets, siteValues } from '@/db/schema';
import { mediaUrl, type MediaAsset, type SlotValue } from '@/lib/media';
import type { Theme } from '@/lib/theme';
import { HttpError } from '@/server/errors';
import { hashToken } from '@/server/password';

const TAG = 'ustawienia-strony';
export const THEME_KEY = 'kolory';
export const textId = (key: string) => `tekst:${key}`;
export const slotId = (slot: string) => `obraz:${slot}`;

export interface CurrentValue {
  key: string;
  version: number;
  value: unknown;
  updatedAt: Date;
}

/** Najnowsza wersja każdego ustawienia. */
export const currentValues = (db: Database | Transaction = database()): Promise<CurrentValue[]> =>
  db
    .selectDistinctOn([siteValues.key], { key: siteValues.key, version: siteValues.version, value: siteValues.value, updatedAt: siteValues.createdAt })
    .from(siteValues)
    .orderBy(siteValues.key, desc(siteValues.version));

export const valueHistory = async (key: string, limit = 20) => {
  const rows = await database()
    .select({ version: siteValues.version, value: siteValues.value, createdAt: siteValues.createdAt, author: adminUsers.displayName })
    .from(siteValues)
    .innerJoin(adminUsers, eq(adminUsers.id, siteValues.authorId))
    .where(eq(siteValues.key, key))
    .orderBy(desc(siteValues.version))
    .limit(limit);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
};

export interface ValueChange {
  key: string;
  /** Wersja, którą widziała osoba zapisująca. 0 oznacza, że nic jeszcze nie zapisano. */
  version: number;
  value: unknown;
}
/** Zapisuje wszystkie zmiany albo żadnej. Cudzej zmiany z międzyczasu nie nadpisze. */
export async function saveValues(tx: Transaction, changes: ValueChange[], authorId: string): Promise<void> {
  // Jedna blokada dla całej strony: zapisy są rzadkie, a kolejność wersji i sprawdzanie użycia plików muszą być pewne.
  await lockSite(tx);
  const rows = await tx
    .selectDistinctOn([siteValues.key], { key: siteValues.key, version: siteValues.version })
    .from(siteValues)
    .where(inArray(siteValues.key, changes.map((c) => c.key)))
    .orderBy(siteValues.key, desc(siteValues.version));
  const versions = new Map(rows.map((r) => [r.key, r.version]));
  const conflict = changes.find((c) => (versions.get(c.key) ?? 0) !== c.version);
  if (conflict) {
    const label = textEntry(conflict.key.replace(/^tekst:/, ''))?.label;
    throw new HttpError(409, `Ktoś zapisał w międzyczasie inną wersję${label ? ` pola „${label}”` : ''}. Wczytaliśmy ją. Sprawdź zmiany i zapisz jeszcze raz.`);
  }
  await tx.insert(siteValues).values(changes.map((c) => ({ key: c.key, version: c.version + 1, value: c.value === null ? sql`NULL` : c.value, authorId })));
}
export const lockSite = (tx: Transaction) => tx.execute(sql`SELECT pg_advisory_xact_lock(914384)`);

/** Po zapisie: następne wejście na dowolną stronę zobaczy nowe treści. */
export const refreshSite = () => revalidateTag(TAG, { expire: 0 });

interface SiteSettings {
  texts: Record<string, string>;
  slots: Record<string, SlotValue & { asset: MediaAsset | null }>;
  theme: Theme;
}
const load = unstable_cache(
  async (): Promise<SiteSettings> => {
    const values = (await currentValues()).filter((v) => v.value !== null);
    const slots = values.filter((v) => v.key.startsWith('obraz:')).map((v) => [v.key.slice(6), v.value as SlotValue] as const);
    const assets = await assetsById(slots.flatMap(([, v]) => v.assetId ?? []));
    return {
      texts: Object.fromEntries(values.filter((v) => v.key.startsWith('tekst:')).map((v) => [v.key.slice(6), v.value as string])),
      slots: Object.fromEntries(slots.map(([id, v]) => [id, { ...v, asset: assets.get(v.assetId ?? '') ?? null }])),
      theme: (values.find((v) => v.key === THEME_KEY)?.value ?? {}) as Theme,
    };
  },
  ['ustawienia-strony', hashToken(process.env.DATABASE_URL ?? '')],
  { tags: [TAG] },
);

export async function assetsById(ids: string[], db: Database | Transaction = database()): Promise<Map<string, MediaAsset>> {
  if (ids.length === 0) return new Map();
  const { id, originalName, width, height, size } = mediaAssets;
  const rows = await db.select({ id, originalName, width, height, size }).from(mediaAssets).where(inArray(id, ids));
  return new Map(rows.map((r) => [r.id, { ...r, url: mediaUrl(r.id) }]));
}

/** Ustawienia publicznej strony. Bez bazy obowiązują wartości z kodu. */
export const siteSettings = cache(async (): Promise<SiteSettings> => (process.env.DATABASE_URL ? load() : { texts: {}, slots: {}, theme: {} }));

/** Teksty strony: `const t = await getTexts()`, a potem `t('glowna.start.lead')`. */
export const getTexts = cache(async (): Promise<Translate> => translator((await siteSettings()).texts));
