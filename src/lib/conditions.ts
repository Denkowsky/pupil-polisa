import type { BreedEntry, ConditionEntry } from '@/lib/content';
import type { ConditionCategory } from '@/lib/conditionCategories';

type Condition = ConditionEntry;
type Breed = BreedEntry;
export type { ConditionCategory };

export const CATEGORY_LABELS: Record<ConditionCategory, string> = {
  ortopedia: 'Ortopedia',
  kardiologia: 'Kardiologia',
  oddechowe: 'Układ oddechowy',
  dermatologia: 'Dermatologia',
  neurologia: 'Neurologia',
  nefrologia: 'Nefrologia i układ moczowy',
  okulistyka: 'Okulistyka',
  gastroenterologia: 'Gastroenterologia',
  zakazne: 'Choroby zakaźne',
  inne: 'Inne',
};

export const SPECIES_LABELS: Record<Condition['data']['species'], string> = {
  dog: 'Psy',
  cat: 'Koty',
  both: 'Psy i koty',
};

export const BASIS_LABELS = { jednorazowo: 'jednorazowo', rocznie: 'rocznie', miesiecznie: 'miesięcznie' } as const;

export interface CostSummary {
  /** Suma pozycji jednorazowych (diagnostyka, zabiegi, hospitalizacja). */
  oneOff: { min: number; max: number };
  /** Koszt roczny leczenia przewlekłego: pozycje roczne + miesięczne ×12. */
  annual: { min: number; max: number };
  /** Najgorszy realistyczny scenariusz pierwszego roku: najdroższa pozycja jednorazowa + leczenie roczne. */
  firstYearMax: number;
}

/**
 * Pozycje jednorazowe tworzą ścieżkę leczenia. Pozycja oznaczona `alternative` zastępuje poprzednią
 * (liczy się droższa z pary), a `prevention` nie wchodzi do sumy, bo to zabieg planowy.
 * Dolna granica = najtańsza pozycja leczenia, górna = pełna ścieżka.
 */
export function summarizeCosts(condition: Condition): CostSummary {
  const items = condition.data.costBreakdown.filter((i) => !i.prevention);
  const once = items.filter((i) => i.basis === 'jednorazowo');
  const recurring = items.filter((i) => i.basis !== 'jednorazowo');

  const pathMax: number[] = [];
  for (const i of once) {
    if (i.alternative && pathMax.length > 0) pathMax[pathMax.length - 1] = Math.max(pathMax.at(-1)!, i.costPLN.max);
    else pathMax.push(i.costPLN.max);
  }
  const oneOff = {
    min: once.length ? Math.min(...once.map((i) => i.costPLN.min)) : 0,
    max: pathMax.reduce((s, v) => s + v, 0),
  };
  const yearly = (i: (typeof items)[number], k: 'min' | 'max') => (i.basis === 'miesiecznie' ? i.costPLN[k] * 12 : i.costPLN[k]);
  const annual = {
    min: recurring.reduce((s, i) => s + yearly(i, 'min'), 0),
    max: recurring.reduce((s, i) => s + yearly(i, 'max'), 0),
  };
  return { oneOff, annual, firstYearMax: oneOff.max + annual.max };
}

/** Rasy z bazy, które mają tę chorobę w commonConditions (po conditionSlug), od najwyższego ryzyka. */
export function breedsWithCondition(condition: Condition, breeds: Breed[]): Breed[] {
  return breeds
    .filter((b) => b.data.commonConditions.some((c) => c.conditionSlug === condition.data.slug))
    .sort((a, b) => b.data.riskScore - a.data.riskScore || a.data.name.localeCompare(b.data.name, 'pl'));
}

export function conditionPath(slug: string): string {
  return `/choroby/${slug}/`;
}

export function conditionOgPath(slug: string): string {
  return `/og/choroby-${slug}.png`;
}

export const CONDITIONS_HUB_PATH = '/choroby/';

/** „Dyskopatia (IVDD)” → „Dyskopatia” */
export const shortName = (name: string) => name.replace(/\s*\(.*\)$/, '');

/** Trzy choroby najbliższe tematycznie: najpierw ta sama specjalizacja, potem ten sam gatunek. */
export function relatedConditions(condition: Condition, all: Condition[], limit = 3): Condition[] {
  const a = condition.data;
  const distance = ({ data: b }: Condition) =>
    (b.category === a.category ? 0 : 10) + (b.species === a.species || b.species === 'both' || a.species === 'both' ? 0 : 5);
  return all
    .filter((c) => c.id !== condition.id)
    .sort((x, y) => distance(x) - distance(y) || x.data.name.localeCompare(y.data.name, 'pl'))
    .slice(0, limit);
}
