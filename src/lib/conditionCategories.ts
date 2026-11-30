/** Kategorie chorób w klastrze /choroby/ — współdzielone przez schemat Zod i UI. */
export const CONDITION_CATEGORIES = [
  'ortopedia',
  'kardiologia',
  'oddechowe',
  'dermatologia',
  'neurologia',
  'nefrologia',
  'okulistyka',
  'gastroenterologia',
  'zakazne',
  'inne',
] as const;

export type ConditionCategory = (typeof CONDITION_CATEGORIES)[number];
