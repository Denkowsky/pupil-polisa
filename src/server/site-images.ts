import 'server-only';
import type { BreedEntry } from '@/lib/content';
import type { Offer } from '@/lib/offers';
import { breedSlot, logoSlot } from '@/lib/media';
import { siteSettings } from '@/server/site-values';

type Photo = NonNullable<BreedEntry['data']['photo']>;
export interface BreedPicture {
  src: string;
  alt: string;
  objectPosition: string;
  /** Podpis zdjęcia z Wikimedia Commons albo wpisany w panelu. */
  credit: Photo | string | null;
}

export async function breedPicture({ data: d }: BreedEntry): Promise<BreedPicture | null> {
  const saved = (await siteSettings()).slots[breedSlot(d.slug)];
  if (saved?.asset) return { src: saved.asset.url, alt: saved.alt ?? d.name, objectPosition: 'center', credit: saved.credit };
  return d.photo ? { src: `/images/rasy/${d.slug}.jpg`, alt: saved?.alt ?? d.photo.alt, objectPosition: d.photo.objectPosition, credit: d.photo } : null;
}

export interface OfferLogo { src: string; alt: string; width: number; height: number }
export async function offerLogo(slug: string, insurerName: string): Promise<OfferLogo | undefined> {
  const saved = (await siteSettings()).slots[logoSlot(slug)];
  return saved?.asset ? { src: saved.asset.url, alt: saved.alt ?? `Logo ${insurerName}`, width: saved.asset.width, height: saved.asset.height } : undefined;
}

/** Dokłada logotypy do ofert pokazywanych w rankingu i na stronach ras. */
export const withLogos = (offers: Offer[]): Promise<Offer[]> => Promise.all(offers.map(async (o) => ({ ...o, logo: await offerLogo(o.slug, o.insurer) })));
