import 'server-only';
import { database } from '@/db/client';
import { auditLogs, offerVersions, offers } from '@/db/schema';
import { getSeedInsurers } from '@/lib/content';
import { toOfferInput } from '@/lib/offer-input';

/**
 * Przenosi oferty z repozytorium do pustego katalogu. Gdy w bazie jest już choć jedna oferta, nic nie robi:
 * od tej chwili o ofertach decyduje panel, a nie pliki.
 */
export async function seedOffers(): Promise<number> {
  return database().transaction(async (tx) => {
    if ((await tx.select({ id: offers.id }).from(offers).limit(1)).length > 0) return 0;
    const seeds = getSeedInsurers();
    for (const { data } of seeds) {
      const [offer] = await tx.insert(offers).values({ slug: data.slug, status: 'published', publishedRevision: 1 }).returning();
      await tx.insert(offerVersions).values({ offerId: offer!.id, version: 1, input: toOfferInput(data), publishedAt: new Date() });
      await tx.insert(auditLogs).values({ action: 'offer.seeded', revision: 1, details: { name: data.productName, slug: data.slug } });
    }
    return seeds.length;
  });
}
