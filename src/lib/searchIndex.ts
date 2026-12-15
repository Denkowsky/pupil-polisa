import 'server-only';
import { getBreeds } from '@/lib/content';
import type { SearchableBreed } from '@/lib/search';
import { breedPath, type Species } from '@/lib/species';

/** Indeks wyszukiwarki ras, przekazywany do komponentu klienckiego (bez osobnego zapytania). */
export function getSearchIndex(species?: Species): SearchableBreed[] {
  return getBreeds()
    .filter((b) => !species || b.data.species === species)
    .map(({ data }) => ({
      name: data.name,
      path: breedPath(data.species, data.slug),
      species: data.species,
      premiumMin: data.estimatedMonthlyPremiumPLN.min,
      premiumMax: data.estimatedMonthlyPremiumPLN.max,
      keywords: data.searchAliases.join(' '),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pl'));
}
