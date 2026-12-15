import 'server-only';
import { and, asc, desc, eq, like, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { database, type Database, type Transaction } from '@/db/client';
import { adminUsers, offerVersions, offers } from '@/db/schema';
import { isExpired, publishBlockers, slugify, type AdminOffer, type OfferInput, type OfferVersion } from '@/lib/offer-input';
import { audit } from '@/server/admin-auth';
import { HttpError } from '@/server/errors';
import { refreshPublicOffers } from '@/server/public-offers';

const CONFLICT = 'Ktoś zapisał w międzyczasie nowszą wersję tej oferty. Odśwież listę i sprawdź zmiany.';
const iso = (date: Date | null): string | null => date?.toISOString() ?? null;

export async function listOffers(db: Database | Transaction = database()): Promise<AdminOffer[]> {
  const live = alias(offerVersions, 'live');
  const rows = await db
    .select({ offer: offers, version: offerVersions, live })
    .from(offers)
    .innerJoin(offerVersions, and(eq(offerVersions.offerId, offers.id), eq(offerVersions.version, offers.currentRevision)))
    .leftJoin(live, and(eq(live.offerId, offers.id), eq(live.version, offers.publishedRevision)))
    .orderBy(desc(offerVersions.createdAt), asc(offers.slug));
  return rows.map(({ offer, version, live: shown }) => ({
    slug: offer.slug,
    status: offer.status,
    revision: offer.currentRevision,
    publishedRevision: offer.publishedRevision,
    input: version.input,
    validUntil: iso(version.validUntil),
    savedAt: version.createdAt.toISOString(),
    published: shown && { input: shown.input, validUntil: iso(shown.validUntil) },
    publishedExpired: offer.status === 'published' && isExpired(iso(shown?.validUntil ?? null)),
  }));
}

export async function offerHistory(slug: string): Promise<OfferVersion[]> {
  const rows = await database()
    .select({ version: offerVersions, author: adminUsers.displayName })
    .from(offerVersions)
    .innerJoin(offers, eq(offers.id, offerVersions.offerId))
    .leftJoin(adminUsers, eq(adminUsers.id, offerVersions.authorId))
    .where(eq(offers.slug, slug))
    .orderBy(desc(offerVersions.version));
  if (rows.length === 0) throw new HttpError(404, 'Nie ma takiej oferty.');
  return rows.map(({ version: v, author }) => ({ version: v.version, input: v.input, validUntil: iso(v.validUntil), author, createdAt: v.createdAt.toISOString(), publishedAt: iso(v.publishedAt) }));
}

async function freeSlug(tx: Transaction, name: string): Promise<string> {
  const base = slugify(name);
  const taken = new Set((await tx.select({ slug: offers.slug }).from(offers).where(or(eq(offers.slug, base), like(offers.slug, `${base}-%`)))).map((r) => r.slug));
  for (let i = 1; ; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    if (!taken.has(slug)) return slug;
  }
}

export interface Draft {
  input: OfferInput;
  validUntil: string | null;
  /** Brak oznacza nową ofertę. */
  existing?: { slug: string; revision: number } | undefined;
}

export const saveOffer = (draft: Draft, actorId: string) => database().transaction((tx) => saveOfferIn(tx, draft, actorId));

/** Zapis w trwającej transakcji, np. jednej pozycji z importowanej paczki. */
export async function saveOfferIn(tx: Transaction, { input, validUntil, existing }: Draft, actorId: string): Promise<{ id: string; slug: string; revision: number }> {
    let offer: typeof offers.$inferSelect | undefined;
    let revision = 1;
    if (existing) {
      [offer] = await tx.select().from(offers).where(eq(offers.slug, existing.slug)).for('update');
      if (!offer) throw new HttpError(404, 'Nie ma takiej oferty.');
      if (offer.currentRevision !== existing.revision) throw new HttpError(409, CONFLICT);
      revision = offer.currentRevision + 1;
      await tx.update(offers).set({ currentRevision: revision }).where(eq(offers.id, offer.id));
    } else {
      [offer] = await tx.insert(offers).values({ slug: await freeSlug(tx, input.productName) }).returning();
    }
    await tx.insert(offerVersions).values({ offerId: offer!.id, version: revision, input, validUntil: validUntil ? new Date(validUntil) : null, authorId: actorId });
    await audit(tx, actorId, existing ? 'offer.updated' : 'offer.created', { name: input.productName, slug: offer!.slug }, revision);
    return { id: offer!.id, slug: offer!.slug, revision };
}

export interface PublicationStep {
  slug: string;
  revision: number;
  action: 'publish' | 'archive';
}

/** Cały pakiet albo nic: jedna nieaktualna pozycja zatrzymuje wszystkie. */
export async function changePublication(steps: PublicationStep[], actorId: string): Promise<void> {
  await database().transaction((tx) => changePublicationIn(tx, steps, actorId));
  refreshPublicOffers();
}

/** Po zatwierdzeniu transakcji trzeba jeszcze wywołać `refreshPublicOffers`. */
export async function changePublicationIn(tx: Transaction, steps: PublicationStep[], actorId: string): Promise<void> {
    // Stała kolejność blokad: dwa równoczesne pakiety nie zablokują się nawzajem.
    for (const step of [...steps].sort((a, b) => a.slug.localeCompare(b.slug))) {
      const [offer] = await tx.select().from(offers).where(eq(offers.slug, step.slug)).for('update');
      if (!offer) throw new HttpError(404, `Nie ma oferty: ${step.slug}.`);
      const [version] = await tx.select().from(offerVersions).where(and(eq(offerVersions.offerId, offer.id), eq(offerVersions.version, offer.currentRevision)));
      const name = version!.input.productName;
      if (offer.currentRevision !== step.revision) throw new HttpError(409, `${name}: ${CONFLICT}`);

      if (step.action === 'archive') {
        if (offer.status !== 'published') throw new HttpError(409, `${name}: tej oferty nie ma już na stronie. Odśwież listę.`);
        await tx.update(offers).set({ status: 'archived' }).where(eq(offers.id, offer.id));
        await audit(tx, actorId, 'offer.archived', { name, slug: offer.slug }, offer.publishedRevision ?? undefined);
        continue;
      }
      if (offer.status === 'published' && offer.publishedRevision === offer.currentRevision) throw new HttpError(409, `${name}: ta wersja jest już na stronie. Odśwież listę.`);
      const blockers = publishBlockers(version!.input, iso(version!.validUntil));
      if (blockers.length > 0) throw new HttpError(409, `${name}: ${blockers.join(' ')}`);
      await tx.update(offers).set({ status: 'published', publishedRevision: offer.currentRevision }).where(eq(offers.id, offer.id));
      await tx.update(offerVersions).set({ publishedAt: new Date() }).where(eq(offerVersions.id, version!.id));
      await audit(tx, actorId, 'offer.published', { name, slug: offer.slug }, offer.currentRevision);
    }
}
