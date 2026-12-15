/** Miejsca na obrazy i biblioteka: typy wspólne dla strony, API i panelu. */
export const UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;
export const UPLOAD_LIMIT_BYTES = 4 * 1024 * 1024;
export const ALT_LIMIT = 250;
export const CREDIT_LIMIT = 160;

/** Zapis dla jednego miejsca. Brak `assetId` oznacza grafikę domyślną, brak `alt` opis domyślny. */
export interface SlotValue {
  assetId: string | null;
  alt: string | null;
  /** Podpis autora, jeśli wymaga go licencja zdjęcia. */
  credit: string | null;
}
export interface MediaAsset {
  id: string;
  url: string;
  originalName: string;
  width: number;
  height: number;
  size: number;
}
export interface LibraryAsset extends MediaAsset {
  usedIn: string[];
}
export interface MediaSlot {
  id: string;
  section: string;
  label: string;
  page: string | null;
  hint: string;
  default: { src: string; width: number; height: number } | null;
  /** Opis, gdy nikt nie wpisał własnego. Dla wgranego pliku jest ogólny, bo nie wiemy, co na nim widać. */
  defaultAlt: string;
  asset: MediaAsset | null;
  alt: string | null;
  credit: string | null;
  version: number;
}
export const mediaUrl = (id: string): string => `/media/${id}.webp`;
export const breedSlot = (slug: string): string => `rasa.${slug}`;
export const logoSlot = (slug: string): string => `logo.${slug}`;
