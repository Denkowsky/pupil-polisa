/** Podstrony etapu 3: obrazy do udostępniania, wybór ofert i opisy. */
import assert from 'node:assert/strict';
import { test } from 'vitest';
import { relatedConditions } from '@/lib/conditions';
import { getConditions, getInsurers } from '@/lib/content';
import { insurerParams } from '@/lib/insurers';
import { selectOffers, toOffers } from '@/lib/offers';
import { getOgCards } from '@/lib/og';
import { clip, getPages } from '@/lib/pages';

const offers = toOffers(await getInsurers());

test('każda strona z własnym obrazem ma go na liście generowanych obrazów', async () => {
  const cards = await getOgCards();
  const images = (await getPages()).flatMap((p) => p.image?.path ?? []);
  assert.deepEqual(images.filter((path) => !cards.has(path)), []);
  assert.equal(new Set(images).size, images.length);
});

test('opisy stron mieszczą się w 160 znakach i nie urywają się w połowie słowa', async () => {
  assert.equal(clip('Krótki opis.'), 'Krótki opis.');
  assert.equal(clip('Pierwsze zdanie jest tu. Drugie już nie', 30), 'Pierwsze zdanie jest tu.');
  assert.equal(clip('jedno bardzo długie zdanie, bez kropki', 27), 'jedno bardzo długie zdanie…');
  for (const p of await getPages()) assert.ok(p.description.length <= 161, `${p.path}: ${p.description.length}`);
});

test('porównanie pokazuje tylko oferty dla gatunku i spełniające wszystkie filtry', () => {
  assert.ok(selectOffers(offers, 'cat', [], 'suma').every((o) => o.species.includes('cat')));
  for (const o of selectOffers(offers, 'dog', ['chronic', 'noDeductible'], 'suma')) assert.ok(o.chronic && o.noDeductible);
});

test('kolejność w porównaniu odpowiada wyborowi, a oferty bez ceny są na końcu', () => {
  const sums = selectOffers(offers, 'dog', [], 'suma').map((o) => o.sumMax);
  assert.deepEqual(sums, [...sums].sort((a, b) => (a === b ? 0 : b - a)));
  const waits = selectOffers(offers, 'dog', [], 'karencja').map((o) => o.illnessWaiting ?? Infinity);
  assert.deepEqual(waits, [...waits].sort((a, b) => (a === b ? 0 : a - b)));
  const prices = selectOffers(offers, 'dog', [], 'skladka').map((o) => o.premium.dog ?? Infinity);
  assert.deepEqual(prices, [...prices].sort((a, b) => (a === b ? 0 : a - b)));
});

test('parametry oferty oznaczają każde pole, które czeka na potwierdzenie w OWU', async () => {
  for (const { data } of await getInsurers()) {
    const pending = insurerParams(data).filter((p) => p.pending).length;
    const visible = data.verification.pendingFields.filter((f) => !['affiliateUrl', 'owuUrl', 'productName'].includes(f));
    assert.ok(pending >= visible.length, data.slug);
  }
});

test('powiązane choroby nie zawierają bieżącej', () => {
  const all = getConditions();
  for (const c of all) {
    const related = relatedConditions(c, all);
    assert.equal(related.length, 3);
    assert.ok(!related.includes(c));
  }
});
