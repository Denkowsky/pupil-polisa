/** Przebudowa nie może zgubić adresów ani metadanych, które zna już Google. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'vitest';
import { getPages } from '@/lib/pages';

interface LegacyPage {
  path: string;
  title: string;
  description: string;
  h1: string;
}
const legacy = JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures', 'legacy-pages.json'), 'utf8')) as LegacyPage[];
const pages = new Map((await getPages()).map((p) => [p.path, p]));
/** Zapis wzorca zamienił twarde spacje w kwotach na zwykłe. */
const plainSpaces = (text: string) => text.replace(/\s+/g, ' ').trim();
const withoutBrand = (title: string) => title.replace(/ \| [^|]+$/, '');

/** Strony, którym zmiana marki świadomie zmieniła tytuł, opis lub nagłówek. */
const REBRANDED = new Set(['/', '/polityka-prywatnosci/']);

test('każdy dotychczasowy adres istnieje w nowym serwisie', () => {
  assert.equal(legacy.length, 78);
  assert.deepEqual(legacy.map((p) => p.path).filter((path) => !pages.has(path)), []);
});

test('adresy w spisie stron są unikalne i kończą się ukośnikiem', async () => {
  const all = (await getPages()).map((p) => p.path);
  assert.equal(new Set(all).size, all.length);
  for (const path of all) assert.match(path, /^\/(?:[a-z0-9-]+\/)*$/);
});

test('tytuły, opisy i nagłówki H1 są takie same jak przed przebudową', () => {
  for (const old of legacy.filter((p) => !REBRANDED.has(p.path))) {
    const page = pages.get(old.path)!;
    const yearless = (s: string) => withoutBrand(s).replace(/ 20\d\d$/, '');
    assert.equal(yearless(page.title), yearless(old.title), old.path);
    assert.equal(page.h1, old.h1, old.path);
    // Parametry polis poprawiono po sprawdzeniu OWU (15.12.2026), więc opisy ofert i porównań mają nowe liczby.
    if (/^\/(ubezpieczyciel|porownanie)\/./.test(old.path)) continue;
    // Baza ras urosła z 40 do 80 (16.12.2026), więc opisy list ras podają większą liczbę.
    if (/^\/ubezpieczenie-(psa|kota)\/$/.test(old.path)) continue;
    // Dawne opisy były ucinane w połowie słowa na 160. znaku; nowe kończą się na całym zdaniu albo słowie.
    const kept = plainSpaces(page.description).replace(/…$/, '');
    if (old.description.length >= 159) assert.ok(plainSpaces(old.description).startsWith(kept) && kept.length > 80, old.path);
    else assert.equal(kept, plainSpaces(old.description), old.path);
  }
});
