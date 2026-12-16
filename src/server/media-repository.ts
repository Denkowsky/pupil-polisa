import 'server-only';
import { desc, eq } from 'drizzle-orm';
import sharp from 'sharp';
import { database, type Transaction } from '@/db/client';
import { mediaAssets } from '@/db/schema';
import { getBreeds } from '@/lib/content';
import { insurerPath } from '@/lib/insurers';
import { UPLOAD_TYPES, breedSlot, logoSlot, mediaUrl, type LibraryAsset, type MediaSlot, type SlotValue } from '@/lib/media';
import { breedPath } from '@/lib/species';
import { audit } from '@/server/admin-auth';
import { HttpError } from '@/server/errors';
import { postsUsingImage } from '@/server/blog-repository';
import { listOffers } from '@/server/offer-repository';
import { hashToken } from '@/server/password';
import { assetsById, currentValues, lockSite, refreshSite, saveValues, slotId } from '@/server/site-values';

/** Najdłuższy bok po skalowaniu. Mniejsze wersje dla telefonów robi Next przy wyświetlaniu. */
const MAX_SIDE = 2000;
/** Granica dla plików, które mało ważą, a po rozpakowaniu zajęłyby całą pamięć. */
const MAX_PIXELS = 50_000_000;

type SlotPlace = Omit<MediaSlot, 'asset' | 'alt' | 'credit' | 'version' | 'defaultAlt'> & { defaultAlt: string; uploadedAlt: string };

/** Zdjęcie każdej rasy i logo każdej oferty. Nowa rasa albo oferta sama dostaje miejsce. */
async function slotPlaces(): Promise<SlotPlace[]> {
  const breeds = getBreeds().map(({ data: d }): SlotPlace => ({
    id: breedSlot(d.slug),
    section: d.species === 'dog' ? 'Rasy psów' : 'Rasy kotów',
    label: d.name,
    page: breedPath(d.species, d.slug),
    hint: 'Kadr 16:10, najlepiej od 1200 px szerokości.',
    default: d.photo ? { src: `/images/rasy/${d.slug}.jpg`, width: 1200, height: 750 } : null,
    defaultAlt: d.photo?.alt ?? d.name,
    uploadedAlt: d.name,
  }));
  const logos = (await listOffers()).map(({ slug, status, input }): SlotPlace => ({
    id: logoSlot(slug),
    section: 'Logotypy ofert',
    label: input.productName,
    page: status === 'published' ? insurerPath(slug) : null,
    hint: 'Najlepiej PNG albo WebP z przezroczystym tłem. Sprawdź, czy wolno Ci użyć tego logo.',
    default: null,
    defaultAlt: `Logo ${input.insurerName}`,
    uploadedAlt: `Logo ${input.insurerName}`,
  }));
  return [...breeds, ...logos];
}

const slotValues = async (db?: Parameters<typeof currentValues>[0]) => new Map((await currentValues(db)).filter((v) => v.key.startsWith('obraz:')).map((v) => [v.key.slice(6), { version: v.version, value: v.value as SlotValue | null }]));

export async function mediaOverview(): Promise<{ slots: MediaSlot[]; assets: LibraryAsset[] }> {
  const { id, originalName, width, height, size } = mediaAssets;
  const [places, values, rows] = await Promise.all([slotPlaces(), slotValues(), database().select({ id, originalName, width, height, size }).from(mediaAssets).orderBy(desc(mediaAssets.createdAt))]);
  const assets = rows.map((r) => ({ ...r, url: mediaUrl(r.id) }));
  const label = new Map(places.map((p) => [p.id, p.label]));
  const posts = new Map(await Promise.all(assets.map(async (a) => [a.id, await postsUsingImage(a.id)] as const)));
  return {
    slots: places.map(({ uploadedAlt, ...place }) => {
      const saved = values.get(place.id);
      const asset = assets.find((a) => a.id === saved?.value?.assetId) ?? null;
      return { ...place, defaultAlt: asset ? uploadedAlt : place.defaultAlt, asset, alt: saved?.value?.alt ?? null, credit: saved?.value?.credit ?? null, version: saved?.version ?? 0 };
    }),
    assets: assets.map((a) => ({ ...a, usedIn: [...values].filter(([, v]) => v.value?.assetId === a.id).map(([slot]) => label.get(slot) ?? slot).concat(posts.get(a.id)!.map((title) => `wpis „${title}”`)) })),
  };
}

async function requireSlot(slot: string): Promise<SlotPlace> {
  const place = (await slotPlaces()).find((p) => p.id === slot);
  if (!place) throw new HttpError(404, 'Nie ma takiego miejsca na stronie.');
  return place;
}

/** Typ sprawdzamy w zawartości pliku, nie w nazwie. Przeliczenie usuwa też metadane, np. położenie z telefonu. */
async function compress(file: Buffer): Promise<{ data: Buffer; width: number; height: number }> {
  try {
    const image = sharp(file, { limitInputPixels: MAX_PIXELS });
    const { format, compression } = await image.metadata();
    const type = format === 'heif' && compression === 'av1' ? 'image/avif' : `image/${format}`;
    if (!(UPLOAD_TYPES as readonly string[]).includes(type)) throw new HttpError(400, 'Wybierz plik JPG, PNG, WebP albo AVIF.');
    const { data, info } = await image.rotate().resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true }).webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'Nie udało się odczytać obrazu. Plik może być uszkodzony albo mieć za dużą rozdzielczość.');
  }
}

async function store(tx: Transaction, image: Awaited<ReturnType<typeof compress>>, name: string, actorId: string): Promise<{ id: string }> {
  const originalName = name.replace(/\p{C}/gu, '').trim().slice(0, 120) || 'obraz';
  const hash = hashToken(image.data.toString('base64'));
  const [created] = await tx.insert(mediaAssets).values({ hash, originalName, width: image.width, height: image.height, size: image.data.length, data: image.data, uploadedBy: actorId }).onConflictDoNothing().returning({ id: mediaAssets.id });
  if (created) await audit(tx, actorId, 'media.uploaded', { name: originalName });
  const [asset] = created ? [created] : await tx.select({ id: mediaAssets.id }).from(mediaAssets).where(eq(mediaAssets.hash, hash));
  return asset!;
}

/** Plik bez miejsca na stronie, np. okładka wpisu. Zwraca jego id, także gdy taki sam jest już w bibliotece. */
export async function addToLibrary(file: Buffer, name: string, actorId: string): Promise<string> {
  const image = await compress(file);
  return database().transaction(async (tx) => (await store(tx, image, name, actorId)).id);
}

interface SlotChange { slot: string; version: number }

/** Wgranie pliku od razu podmienia obraz w wybranym miejscu. Ten sam plik trafia do biblioteki tylko raz. */
export async function uploadImage({ slot, version }: SlotChange, file: Buffer, name: string, actorId: string): Promise<void> {
  const place = await requireSlot(slot);
  const image = await compress(file);
  await database().transaction(async (tx) => {
    await lockSite(tx);
    const asset = await store(tx, image, name, actorId);
    await saveValues(tx, [{ key: slotId(slot), version, value: { assetId: asset.id, alt: null, credit: null } satisfies SlotValue }], actorId);
    await audit(tx, actorId, 'media.assigned', { name: place.label }, version + 1);
  });
  refreshSite();
}

/** Inny plik to inny opis i autor, więc poprzednie znikają. */
export async function assignImage({ slot, version }: SlotChange, assetId: string | null, actorId: string): Promise<void> {
  const place = await requireSlot(slot);
  await database().transaction(async (tx) => {
    await lockSite(tx);
    if (assetId && !(await assetsById([assetId], tx)).has(assetId)) throw new HttpError(404, 'Tego pliku nie ma już w bibliotece.');
    await saveValues(tx, [{ key: slotId(slot), version, value: assetId ? ({ assetId, alt: null, credit: null } satisfies SlotValue) : null }], actorId);
    await audit(tx, actorId, 'media.assigned', { name: place.label }, version + 1);
  });
  refreshSite();
}

export async function describeImage({ slot, version }: SlotChange, alt: string | null, credit: string | null, actorId: string): Promise<void> {
  const place = await requireSlot(slot);
  await database().transaction(async (tx) => {
    await lockSite(tx);
    const assetId = (await slotValues(tx)).get(slot)?.value?.assetId ?? null;
    const value: SlotValue = { assetId, alt, credit: assetId ? credit : null };
    await saveValues(tx, [{ key: slotId(slot), version, value: assetId === null && alt === null ? null : value }], actorId);
    await audit(tx, actorId, 'media.assigned', { name: `${place.label}, opis` }, version + 1);
  });
  refreshSite();
}

export async function deleteImage(assetId: string, actorId: string): Promise<void> {
  await database().transaction(async (tx) => {
    await lockSite(tx);
    if ([...(await slotValues(tx)).values()].some((v) => v.value?.assetId === assetId)) throw new HttpError(409, 'Ten plik jest używany na stronie. Najpierw go podmień.');
    if ((await postsUsingImage(assetId, tx)).length > 0) throw new HttpError(409, 'Ten plik jest używany we wpisie Poradnika. Najpierw go podmień.');
    const [gone] = await tx.delete(mediaAssets).where(eq(mediaAssets.id, assetId)).returning({ name: mediaAssets.originalName });
    if (!gone) throw new HttpError(404, 'Tego pliku nie ma już w bibliotece.');
    await audit(tx, actorId, 'media.deleted', { name: gone.name });
  });
}

export async function readImage(id: string): Promise<Buffer | undefined> {
  const [row] = await database().select({ data: mediaAssets.data }).from(mediaAssets).where(eq(mediaAssets.id, id));
  return row?.data;
}
