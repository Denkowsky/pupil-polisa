import 'server-only';
import { and, asc, eq } from 'drizzle-orm';
import { revalidateTag, unstable_cache } from 'next/cache';
import { database } from '@/db/client';
import { offerVersions, offers } from '@/db/schema';
import type { InsurerData } from '@/content/schema';
import { isExpired, parseOffer } from '@/lib/offer-input';
import { hashToken } from '@/server/password';

const TAG = 'oferty';
/** Co tyle sekund strona sprawdza, czy opublikowana oferta nie straciła ważności. */
const EXPIRY_CHECK_SECONDS = 600;

const load = unstable_cache(
  async () => {
    const rows = await database()
      .select({ slug: offers.slug, input: offerVersions.input, validUntil: offerVersions.validUntil })
      .from(offers)
      .innerJoin(offerVersions, and(eq(offerVersions.offerId, offers.id), eq(offerVersions.version, offers.publishedRevision)))
      .where(eq(offers.status, 'published'))
      .orderBy(asc(offers.slug));
    return rows.map((r) => ({ ...r, validUntil: r.validUntil?.toISOString() ?? null }));
  },
  // Pamięć podręczna przetrwa ponowne budowanie. Adres bazy w kluczu pilnuje, żeby nie pomieszać danych z różnych baz.
  ['opublikowane-oferty', hashToken(process.env.DATABASE_URL ?? '')],
  { tags: [TAG], revalidate: EXPIRY_CHECK_SECONDS },
);

export async function publishedOffers(): Promise<{ id: string; data: InsurerData }[]> {
  return (await load()).filter((r) => !isExpired(r.validUntil)).map((r) => ({ id: r.slug, data: parseOffer(r.slug, r.input) }));
}

/** Po publikacji i wycofaniu: następne wejście na dowolną stronę z ofertami zobaczy już nowe dane. */
export const refreshPublicOffers = () => revalidateTag(TAG, { expire: 0 });
