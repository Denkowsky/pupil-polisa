/** Mapowanie liter, których NFD nie rozkłada (ł, Ł) + ligatury. */
const EXTRA: Record<string, string> = { ł: 'l', ß: 'ss', æ: 'ae', ø: 'o', œ: 'oe' };

/**
 * Normalizacja do wyszukiwania: małe litery, bez diakrytyków, pojedyncze spacje.
 * "Maltańczyk" → "maltanczyk", "Łajka" → "lajka", "  Buldog   FRANCUSKI " → "buldog francuski".
 */
export function normalizeForSearch(input: string): string {
  return input
    .toLocaleLowerCase('pl-PL')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[łßæøœ]/g, (ch) => EXTRA[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export interface SearchableBreed {
  name: string;
  path: string;
  species: 'dog' | 'cat';
  premiumMin: number;
  premiumMax: number;
  /** Dodatkowe frazy: inne nazwy rasy, skróty. */
  keywords: string;
}

/**
 * Ranking: dopasowanie od początku nazwy > od początku słowa > w środku > tylko w słowach kluczowych.
 * Każde słowo zapytania musi wystąpić (AND), więc "fr buld" znajduje "Buldog francuski".
 */
export function searchBreeds<T extends SearchableBreed>(items: readonly T[], query: string, limit = 8): T[] {
  const q = normalizeForSearch(query);
  if (!q) return [];
  const tokens = q.split(' ');

  const scored: { item: T; score: number }[] = [];
  for (const item of items) {
    const name = normalizeForSearch(item.name);
    const haystack = `${name} ${normalizeForSearch(item.keywords)}`;
    if (!tokens.every((t) => haystack.includes(t))) continue;

    let score = 3;
    if (name.startsWith(q)) score = 0;
    else if (name.split(' ').some((w) => w.startsWith(tokens[0] ?? ''))) score = 1;
    else if (name.includes(tokens[0] ?? '')) score = 2;
    scored.push({ item, score });
  }

  return scored
    .sort((a, b) => a.score - b.score || a.item.name.localeCompare(b.item.name, 'pl'))
    .slice(0, limit)
    .map((s) => s.item);
}
