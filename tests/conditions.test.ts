/** Sumowanie kosztów chorób (src/lib/conditions.ts) na prawdziwych plikach JSON. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { summarizeCosts } from '../src/lib/conditions.ts';

type Entry = Parameters<typeof summarizeCosts>[0];
const load = (slug: string): Entry => {
  const data = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'src', 'content', 'conditions', `${slug}.json`), 'utf8'));
  // Domyślne wartości ze schematu Zod (alternative/prevention = false) uzupełniamy jak loader Astro.
  data.costBreakdown = data.costBreakdown.map((i: Record<string, unknown>) => ({ alternative: false, prevention: false, ...i }));
  return { id: slug, data } as unknown as Entry;
};

test('dysplazja: endoproteza zastępuje resekcję zamiast się z nią sumować', () => {
  const s = summarizeCosts(load('dysplazja-stawow-biodrowych'));
  assert.equal(s.oneOff.max, 700 + 18000);
  assert.equal(s.annual.max, 400 * 12);
  assert.equal(s.firstYearMax, 700 + 18000 + 4800);
});

test('skręt żołądka: profilaktyczna gastropeksja nie wchodzi do kosztu leczenia', () => {
  const s = summarizeCosts(load('skret-zoladka-gdv'));
  assert.equal(s.oneOff.max, 2000 + 7000 + 3000);
  assert.equal(s.annual.max, 0);
});

test('HCM: koszt roczny łączy pozycje miesięczne ×12 i roczne', () => {
  const s = summarizeCosts(load('hcm-kardiomiopatia-przerostowa'));
  assert.deepEqual(s.annual, { min: 80 * 12 + 350, max: 250 * 12 + 700 });
});
