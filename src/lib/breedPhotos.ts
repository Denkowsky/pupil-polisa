import type { ImageMetadata } from 'astro';

/**
 * Zdjęcia ras z src/assets/breeds/*.jpg, importowane w czasie buildu (astro:assets optymalizuje je do WebP).
 * Brak pliku nie psuje buildu: komponenty pokazują wtedy ilustrację SVG gatunku.
 */
const files = import.meta.glob<ImageMetadata>('/src/assets/breeds/*.jpg', { eager: true, import: 'default' });

const bySlug = new Map<string, ImageMetadata>(
  Object.entries(files).map(([path, img]) => [path.replace(/^.*\/([^/]+)\.jpg$/, '$1'), img]),
);

export function breedPhoto(slug: string): ImageMetadata | undefined {
  return bySlug.get(slug);
}

/** Licencje wymagające podpisu autora przy zdjęciu. */
export function requiresAttribution(license: string): boolean {
  return /^CC BY/i.test(license);
}
