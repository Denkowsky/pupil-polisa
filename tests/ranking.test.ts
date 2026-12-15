/** Ocena zakresu i filtry rankingu. */
import assert from 'node:assert/strict';
import { test } from 'vitest';
import { AFFILIATE_ACTIVE, OFFER_LINK_REL } from '@/config/affiliate';
import { getInsurers } from '@/lib/content';
import { mismatch, offerPrice, orderOffers, parseAge, parseSpecies, toOffers } from '@/lib/offers';
import { SCORE_CRITERIA, scopeScore } from '@/lib/score';

const insurers = await getInsurers();
const offers = toOffers(insurers);
const verified = (slug: string) => {
  const data = structuredClone(insurers.find((i) => i.id === slug)!.data);
  return { ...data, verification: { ...data.verification, status: 'verified' as const, pendingFields: [], checkedAt: new Date() } };
};

test('wagi oceny sumują się do 100, a każdy wynik mieści się w 0–1', () => {
  assert.equal(SCORE_CRITERIA.reduce((s, c) => s + c.weight, 0), 100);
  for (const { data } of insurers) for (const c of SCORE_CRITERIA) {
    const v = c.value(data);
    assert.ok(v >= 0 && v <= 1, `${data.slug}: ${c.label} = ${v}`);
  }
});

test('oferta z niepotwierdzonymi parametrami nie dostaje oceny', () => {
  for (const { data } of insurers) if (data.verification.status !== 'verified') assert.equal(scopeScore(data), undefined, data.slug);
});

test('po weryfikacji ocena jest powtarzalna i zgodna z wagami', () => {
  // suma: 30 · 20%: 9 · przewlekłe: 15 · wady (nierozstrzygnięte): 0 · karencja 60 dni: 0 · ortopedia 60/180: 3,33 · wiek 8/12: 3,33 · OC: 5 · leki 1000/50 000: 0,1
  assert.equal(scopeScore(verified('pzu-dla-psa-i-kota'), 'dog'), 66);
  assert.equal(scopeScore(verified('pethelp-plus')), undefined, 'abonamentów nie punktujemy');
});

test('kolejność zmienia się na ocenę dopiero, gdy ma ją cała grupa', () => {
  const [a, b] = offers as [typeof offers[0], typeof offers[0]];
  const scored = (o: typeof a, any?: number) => ({ ...o, score: { any } });
  assert.deepEqual(orderOffers([scored(a, 50), scored(b)]).map((o) => o.slug), [a.slug, b.slug]);
  assert.deepEqual(orderOffers([scored(a, 50), scored(b, 80)]).map((o) => o.slug), [b.slug, a.slug]);
});

test('filtry odrzucają gatunek i wiek spoza zakresu, z powodem', () => {
  const by = (slug: string) => offers.find((o) => o.slug === slug)!;
  assert.equal(mismatch(by('bezpieczny-generali'), { species: 'cat' }), 'Nie obejmuje kotów');
  assert.equal(mismatch(by('pzu-dla-psa-i-kota'), { species: 'dog', age: 9 }), 'Przyjmuje zwierzęta przed 8. urodzinami');
  assert.equal(mismatch(by('pzu-dla-psa-i-kota'), { species: 'cat', age: 7 }), undefined);
  assert.equal(mismatch(by('pzu-dla-psa-i-kota'), { species: 'cat', age: 8 }), 'Przyjmuje zwierzęta przed 8. urodzinami', 'ośmiolatek jest już po 8. urodzinach');
  assert.equal(mismatch(by('barkibu'), { species: 'dog', age: 10 }), undefined);
  assert.equal(mismatch(by('barkibu'), {}), undefined);
  assert.equal(offerPrice(by('bezpieczny-generali'), 'dog'), undefined);
});

test('parametry z adresu: błędne wartości są ignorowane', () => {
  assert.equal(parseAge('0'), 0);
  for (const bad of ['', '-1', '4.5', '26', 'cztery', null]) assert.equal(parseAge(bad), undefined);
  assert.equal(parseSpecies('kot'), 'cat');
  assert.equal(parseSpecies('<script>'), undefined);
});

test('link jest oznaczony jako sponsorowany tylko przy aktywnej afiliacji', () => {
  assert.equal(OFFER_LINK_REL.includes('sponsored'), AFFILIATE_ACTIVE);
});
