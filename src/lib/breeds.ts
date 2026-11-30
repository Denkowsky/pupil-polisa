import type { CollectionEntry } from 'astro:content';

type Breed = CollectionEntry<'breeds'>;
type Condition = Breed['data']['commonConditions'][number];

/** Schorzenia posortowane malejąco wg górnej granicy kosztu leczenia. */
export function conditionsByCost(breed: Breed): Condition[] {
  return [...breed.data.commonConditions].sort(
    (a, b) => b.avgTreatmentCostPLN.max - a.avgTreatmentCostPLN.max,
  );
}

/** Najwyższy pojedynczy koszt leczenia spośród typowych schorzeń rasy. */
export function maxTreatmentCost(breed: Breed): { value: number; condition: Condition } {
  const [top] = conditionsByCost(breed);
  if (!top) throw new Error(`Rasa "${breed.id}" nie ma zdefiniowanych schorzeń.`);
  return { value: top.avgTreatmentCostPLN.max, condition: top };
}

/**
 * Linkowanie wewnętrzne:
 * 1. ręcznie wskazane relatedBreeds, które istnieją w kolekcji,
 * 2. uzupełnienie: ten sam gatunek, najbliższy riskScore, potem ta sama kategoria wielkości,
 * 3. jeśli nadal brakuje — pozostałe rasy (np. na starcie, gdy kolekcja jest mała).
 */
export function resolveRelatedBreeds(breed: Breed, all: Breed[], limit = 4): Breed[] {
  const others = all.filter((b) => b.id !== breed.id);
  const byId = new Map(others.map((b) => [b.id, b]));

  const explicit = breed.data.relatedBreeds
    .map((slug) => byId.get(slug))
    .filter((b): b is Breed => b !== undefined);

  const picked = new Set(explicit.map((b) => b.id));
  const score = (b: Breed) =>
    (b.data.species === breed.data.species ? 0 : 100) +
    Math.abs(b.data.riskScore - breed.data.riskScore) * 10 +
    (b.data.sizeCategory === breed.data.sizeCategory ? 0 : 1);

  const fallback = others
    .filter((b) => !picked.has(b.id))
    .sort((a, b) => score(a) - score(b) || a.data.name.localeCompare(b.data.name, 'pl'));

  return [...explicit, ...fallback].slice(0, limit);
}

/**
 * Rasy, dla których produkt ma największy sens:
 * - polisa: najwięcej typowych chorób zwykle objętych ochroną + wysokie ryzyko (duże, refundowalne rachunki),
 * - abonament: najniższe ryzyko (profilaktyka ważniejsza niż ochrona przed dużym rachunkiem).
 */
export function recommendBreedsFor(
  productType: 'insurance' | 'vet-subscription',
  species: ('dog' | 'cat')[],
  all: Breed[],
  limit = 6,
): Breed[] {
  const pool = all.filter((b) => species.includes(b.data.species));
  const covered = (b: Breed) => b.data.commonConditions.filter((c) => c.coveredUsually).length;
  const sorted =
    productType === 'insurance'
      ? pool.sort((a, b) => covered(b) * 2 + b.data.riskScore - (covered(a) * 2 + a.data.riskScore) || a.data.name.localeCompare(b.data.name, 'pl'))
      : pool.sort((a, b) => a.data.riskScore - b.data.riskScore || a.data.name.localeCompare(b.data.name, 'pl'));
  // Przy produktach dla psów i kotów zachowujemy oba gatunki w rekomendacji.
  if (species.length === 2) {
    const dogs = sorted.filter((b) => b.data.species === 'dog').slice(0, Math.ceil(limit / 2));
    const cats = sorted.filter((b) => b.data.species === 'cat').slice(0, Math.floor(limit / 2));
    return [...dogs, ...cats];
  }
  return sorted.slice(0, limit);
}
