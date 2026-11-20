export type Species = 'dog' | 'cat';

interface SpeciesMeta {
  /** Segment URL po "ubezpieczenie-": /ubezpieczenie-psa/, /ubezpieczenie-kota/ */
  urlSegment: 'psa' | 'kota';
  /** "Ubezpieczenie psa" — dopełniacz l.poj. */
  genitive: string;
  /** "Ubezpieczenia dla psów" — dopełniacz l.mn. */
  genitivePlural: string;
  /** "Rasy psów" w nawigacji. */
  breedsLabel: string;
}

export const SPECIES: Record<Species, SpeciesMeta> = {
  dog: { urlSegment: 'psa', genitive: 'psa', genitivePlural: 'psów', breedsLabel: 'Rasy psów' },
  cat: { urlSegment: 'kota', genitive: 'kota', genitivePlural: 'kotów', breedsLabel: 'Rasy kotów' },
};

export const SPECIES_LIST = Object.keys(SPECIES) as Species[];

export function speciesFromSegment(segment: string | undefined): Species | undefined {
  return SPECIES_LIST.find((s) => SPECIES[s].urlSegment === segment);
}

export function speciesHubPath(species: Species): string {
  return `/ubezpieczenie-${SPECIES[species].urlSegment}/`;
}

export function breedPath(species: Species, slug: string): string {
  return `${speciesHubPath(species)}${slug}/`;
}

/** /og/ubezpieczenie-psa-buldog-francuski.png */
export function breedOgPath(species: Species, slug: string): string {
  return `/og/ubezpieczenie-${SPECIES[species].urlSegment}-${slug}.png`;
}

export const DEFAULT_OG_PATH = '/og/default.png';
