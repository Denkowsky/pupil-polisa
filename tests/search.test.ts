import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeForSearch, searchBreeds, type SearchableBreed } from '../src/lib/search.ts';

const b = (name: string, keywords = ''): SearchableBreed => ({ name, keywords, path: '/', species: 'dog', premiumMin: 1, premiumMax: 2 });
const items = [b('Buldog francuski', 'frenchie'), b('Buldog angielski'), b('Maltańczyk'), b('Łajka zachodniosyberyjska'), b('Maine coon')];

test('normalizacja polskich znaków', () => {
  assert.equal(normalizeForSearch('Maltańczyk'), 'maltanczyk');
  assert.equal(normalizeForSearch('ŁAJKA Żółta'), 'lajka zolta');
  assert.equal(normalizeForSearch('  Maine-Coon '), 'maine coon');
});

test('wyszukiwanie z diakrytykami i bez', () => {
  assert.equal(searchBreeds(items, 'maltanczyk')[0]?.name, 'Maltańczyk');
  assert.equal(searchBreeds(items, 'MALTAŃ')[0]?.name, 'Maltańczyk');
  assert.equal(searchBreeds(items, 'lajka')[0]?.name, 'Łajka zachodniosyberyjska');
});

test('wiele słów w dowolnej kolejności i słowa kluczowe', () => {
  assert.deepEqual(searchBreeds(items, 'fran buld').map((i) => i.name), ['Buldog francuski']);
  assert.deepEqual(searchBreeds(items, 'frenchie').map((i) => i.name), ['Buldog francuski']);
  assert.equal(searchBreeds(items, 'buldog').length, 2);
  assert.equal(searchBreeds(items, '   ').length, 0);
});
