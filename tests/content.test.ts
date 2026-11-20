/**
 * Lint treści pSEO: spójność linkowania i unikalność tekstów między rasami.
 * Uruchamiany razem z testami jednostkowymi (npm test).
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

interface BreedJson {
  slug: string;
  name: string;
  species: 'dog' | 'cat';
  relatedBreeds: string[];
  commonConditions: { name: string; waitingPeriodNote: string }[];
  owuTraps: { title: string; detail: string }[];
  faq: { question: string; answer: string }[];
}

const dir = join(import.meta.dirname, '..', 'src', 'content', 'breeds');
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const breeds = files.map((f) => ({ file: f, data: JSON.parse(readFileSync(join(dir, f), 'utf8')) as BreedJson }));
const slugs = new Set(breeds.map((b) => b.data.slug));

/** Tekst, który nie może się powtarzać między rasami (kopiuj-wklej = sygnał thin content). */
function assertUnique(label: string, pick: (b: BreedJson) => string[]) {
  const seen = new Map<string, string>();
  for (const { data } of breeds) {
    for (const text of pick(data)) {
      const key = text.trim().toLowerCase();
      const other = seen.get(key);
      assert.ok(!other || other === data.slug, `${label} powtórzone w "${other}" i "${data.slug}": ${text.slice(0, 80)}`);
      seen.set(key, data.slug);
    }
  }
}

test('nazwa pliku = slug', () => {
  for (const { file, data } of breeds) assert.equal(`${data.slug}.json`, file);
});

test('relatedBreeds wskazują na istniejące rasy i nie linkują do siebie', () => {
  for (const { data } of breeds) {
    for (const rel of data.relatedBreeds) {
      assert.ok(slugs.has(rel), `${data.slug} → brak rasy "${rel}"`);
      assert.notEqual(rel, data.slug, `${data.slug} linkuje do siebie`);
    }
    assert.equal(new Set(data.relatedBreeds).size, data.relatedBreeds.length, `${data.slug}: zduplikowane relatedBreeds`);
  }
});

test('każda rasa jest linkowana przez co najmniej jedną inną (brak sierot)', () => {
  const linked = new Set(breeds.flatMap((b) => b.data.relatedBreeds));
  for (const slug of slugs) assert.ok(linked.has(slug), `Nikt nie linkuje do "${slug}"`);
});

test('pytania i odpowiedzi FAQ są unikalne między rasami', () => {
  assertUnique('Pytanie FAQ', (b) => b.faq.map((f) => f.question));
  assertUnique('Odpowiedź FAQ', (b) => b.faq.map((f) => f.answer));
});

test('pułapki OWU i opisy karencji są unikalne między rasami', () => {
  assertUnique('Pułapka OWU', (b) => b.owuTraps.map((t) => t.detail));
  assertUnique('Opis karencji', (b) => b.commonConditions.map((c) => c.waitingPeriodNote));
});

test('brak emoji w treściach', () => {
  const emoji = /\p{Extended_Pictographic}/u;
  for (const { file } of breeds) {
    assert.ok(!emoji.test(readFileSync(join(dir, file), 'utf8')), `Emoji w ${file}`);
  }
});
