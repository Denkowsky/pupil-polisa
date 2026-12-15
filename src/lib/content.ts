import 'server-only';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cache } from 'react';
import type { z } from 'zod';
import { publishedOffers } from '@/server/public-offers';
import { breedSchema, conditionSchema, insurerSchema, type BreedData, type ConditionData, type InsurerData } from '@/content/schema';

/** Wpis z katalogu treści: `id` to nazwa pliku bez rozszerzenia, `data` to dane po walidacji Zod. */
export interface Entry<T> {
  id: string;
  data: T;
}
export type BreedEntry = Entry<BreedData>;
export type ConditionEntry = Entry<ConditionData>;
export type InsurerEntry = Entry<InsurerData>;

function load<S extends z.ZodType<{ slug: string }>>(collection: string, schema: S): Entry<z.infer<S>>[] {
  const dir = join(process.cwd(), 'src', 'content', collection);
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => {
      const id = file.replace(/\.json$/, '');
      const parsed = schema.safeParse(JSON.parse(readFileSync(join(dir, file), 'utf8')));
      if (!parsed.success) {
        const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
        throw new Error(`Błędne dane w ${collection}/${file}: ${issues}`);
      }
      if (parsed.data.slug !== id) throw new Error(`${collection}/${file}: pole "slug" musi być równe nazwie pliku.`);
      return { id, data: parsed.data };
    });
}

export const getBreeds = cache((): BreedEntry[] => load('breeds', breedSchema));
export const getConditions = cache((): ConditionEntry[] => load('conditions', conditionSchema));
/** Oferty startowe z repozytorium. Trafiają do bazy przy pierwszej migracji, potem zmienia się je w panelu. */
export const getSeedInsurers = cache((): InsurerEntry[] => load('insurers', insurerSchema));

/** Oferty widoczne na stronie: opublikowane w panelu, a bez skonfigurowanej bazy startowe. */
export const getInsurers = cache(async (): Promise<InsurerEntry[]> => (process.env.DATABASE_URL ? publishedOffers() : getSeedInsurers()));
