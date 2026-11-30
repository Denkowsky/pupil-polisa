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
  commonConditions: { name: string; waitingPeriodNote: string; conditionSlug?: string }[];
  owuTraps: { title: string; detail: string }[];
  faq: { question: string; answer: string }[];
}

const dir = join(import.meta.dirname, '..', 'src', 'content', 'breeds');
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const breeds = files.map((f) => ({ file: f, data: JSON.parse(readFileSync(join(dir, f), 'utf8')) as BreedJson }));
const slugs = new Set(breeds.map((b) => b.data.slug));

interface ConditionJson {
  slug: string;
  name: string;
  summary: string;
  insuranceCoverage: { typicalWaitingPeriodNote: string; keyOwuRisk: string };
  faq: { question: string; answer: string }[];
}

const conditionsDir = join(import.meta.dirname, '..', 'src', 'content', 'conditions');
const conditionFiles = readdirSync(conditionsDir).filter((f) => f.endsWith('.json'));
const conditions = conditionFiles.map((f) => ({
  file: f,
  data: JSON.parse(readFileSync(join(conditionsDir, f), 'utf8')) as ConditionJson,
}));
const conditionSlugs = new Set(conditions.map((c) => c.data.slug));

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

/* -------------------------------------------------------------------------- */
/*  Klaster /choroby/                                                         */
/* -------------------------------------------------------------------------- */

test('choroby: nazwa pliku = slug', () => {
  assert.ok(conditions.length > 0, 'Brak plików w src/content/conditions');
  for (const { file, data } of conditions) assert.equal(`${data.slug}.json`, file);
});

test('conditionSlug w rasach wskazuje na istniejącą chorobę', () => {
  for (const { data } of breeds) {
    for (const c of data.commonConditions) {
      if (c.conditionSlug === undefined) continue;
      assert.ok(conditionSlugs.has(c.conditionSlug), `${data.slug} → „${c.name}” linkuje do brakującej choroby "${c.conditionSlug}"`);
    }
  }
});

test('ta sama choroba nie jest podpięta dwa razy w jednej rasie', () => {
  for (const { data } of breeds) {
    const linked = data.commonConditions.flatMap((c) => (c.conditionSlug ? [c.conditionSlug] : []));
    assert.equal(new Set(linked).size, linked.length, `${data.slug}: zduplikowany conditionSlug`);
  }
});

test('każda choroba jest podlinkowana przez co najmniej jedną rasę (brak stron-sierot)', () => {
  const linked = new Set(breeds.flatMap((b) => b.data.commonConditions.flatMap((c) => (c.conditionSlug ? [c.conditionSlug] : []))));
  for (const slug of conditionSlugs) assert.ok(linked.has(slug), `Żadna rasa nie linkuje do choroby "${slug}"`);
});

test('FAQ chorób jest unikalne między chorobami i nie powtarza FAQ ras', () => {
  const seen = new Map<string, string>();
  for (const { data } of breeds) for (const f of data.faq) seen.set(f.question.trim().toLowerCase(), `rasa:${data.slug}`);
  for (const { data } of breeds) for (const f of data.faq) seen.set(f.answer.trim().toLowerCase(), `rasa:${data.slug}`);
  for (const { data } of conditions) {
    for (const text of data.faq.flatMap((f) => [f.question, f.answer])) {
      const key = text.trim().toLowerCase();
      const other = seen.get(key);
      assert.ok(!other || other === `choroba:${data.slug}`, `FAQ choroby "${data.slug}" powtarza treść z ${other}: ${text.slice(0, 80)}`);
      seen.set(key, `choroba:${data.slug}`);
    }
  }
});

test('opisy i zapisy OWU chorób są unikalne', () => {
  const seen = new Map<string, string>();
  for (const { data } of conditions) {
    for (const text of [data.summary, data.insuranceCoverage.typicalWaitingPeriodNote, data.insuranceCoverage.keyOwuRisk]) {
      const key = text.trim().toLowerCase();
      const other = seen.get(key);
      assert.ok(!other || other === data.slug, `Tekst choroby powtórzony w "${other}" i "${data.slug}": ${text.slice(0, 80)}`);
      seen.set(key, data.slug);
    }
  }
});

test('każda choroba ma dokładnie 3 pytania FAQ (FAQPage)', () => {
  for (const { data } of conditions) assert.equal(data.faq.length, 3, `Choroba "${data.slug}" ma ${data.faq.length} pytań FAQ`);
});

test('brak emoji w plikach chorób', () => {
  const emoji = /\p{Extended_Pictographic}/u;
  for (const { file } of conditions) {
    assert.ok(!emoji.test(readFileSync(join(conditionsDir, file), 'utf8')), `Emoji w ${file}`);
  }
});
