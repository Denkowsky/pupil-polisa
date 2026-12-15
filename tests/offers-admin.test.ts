/** Dane ofert w panelu: formularz, kontrola jakości, warunki publikacji. */
import assert from 'node:assert/strict';
import { test } from 'vitest';
import { getSeedInsurers } from '@/lib/content';
import { EMPTY_FORM, formFromOffer, offerFromForm } from '@/lib/offer-form';
import { parseOffer, publishBlockers, slugify, toOfferInput, type AdminOffer } from '@/lib/offer-input';
import { OFFER_VIEWS, canPublish, offerChanges, reviewOffer } from '@/lib/offer-review';

const now = new Date('2026-12-16T12:00:00Z');
const seeds = getSeedInsurers().map(({ id, data }) => ({ slug: id, data, input: toOfferInput(data) }));
const seed = (slug: string) => seeds.find((s) => s.slug === slug)!;
const admin = (slug: string, patch: Partial<AdminOffer> = {}): AdminOffer => {
  const { input } = seed(slug);
  return { slug, status: 'published', revision: 1, publishedRevision: 1, input, validUntil: null, savedAt: now.toISOString(), published: { input, validUntil: null }, publishedExpired: false, ...patch };
};

test('oferty z repozytorium przechodzą przez zapis w bazie bez zmian', () => {
  for (const { slug, data, input } of seeds) assert.deepEqual(parseOffer(slug, JSON.parse(JSON.stringify(input))), data, slug);
});

test('otwarcie i zapisanie formularza bez zmian daje te same dane', () => {
  for (const { slug, input } of seeds) {
    const result = offerFromForm(formFromOffer(input, '2027-01-31T22:59:00.000Z'));
    assert.ok(result.ok, JSON.stringify(result));
    assert.deepEqual(parseOffer(slug, result.input), parseOffer(slug, input), slug);
    assert.equal(result.validUntil, '2027-01-31T22:59:00.000Z');
  }
});

test('puste pola to „nie podano”, a zero zostaje zerem', () => {
  const base = { ...EMPTY_FORM, insurerName: 'Testowy', productName: 'Polisa testowa', mark: 'T', affiliateUrl: 'https://example.test/oferta' };
  const empty = offerFromForm(base);
  assert.ok(empty.ok);
  assert.equal(empty.input.sumInsuredPLN, null);
  assert.equal(empty.input.deductible, null);
  assert.deepEqual(empty.input.waitingPeriodDays, { accident: null, illness: null });
  assert.deepEqual(empty.input.monthlyPremiumFromPLN, {});
  const zero = offerFromForm({ ...base, waitAccident: '0', premiumDog: '1 049,90', sumMax: '10 000' });
  assert.ok(zero.ok);
  assert.equal(zero.input.waitingPeriodDays.accident, 0);
  assert.equal(zero.input.monthlyPremiumFromPLN?.dog, 1049.9);
  assert.deepEqual(zero.input.sumInsuredPLN, { min: 10000, max: 10000 });
});

test('błędy trafiają do właściwych pól i mówią, co wpisać', () => {
  const result = offerFromForm({ ...EMPTY_FORM, dog: false, cat: false, affiliateUrl: 'www.pzu.pl', sumMin: '9000', sumMax: '5000', deductibleType: 'choice', deductibleAmounts: 'x', faq: [{ question: 'Czy?', answer: '' }], pros: 'ab', waitIllness: 'dwa' });
  assert.ok(!result.ok);
  assert.deepEqual(Object.keys(result.errors).sort(), ['affiliateUrl', 'deductibleAmounts', 'deductibleRefunds', 'faq.0.answer', 'faq.0.question', 'insurerName', 'mark', 'productName', 'pros', 'species', 'sumMax', 'waitIllness']);
});

test('publikację blokują wygasła data i brak opisu, a nie puste parametry', () => {
  const { input } = seed('barkibu');
  assert.deepEqual(publishBlockers({ ...input, sumInsuredPLN: null, deductible: null }, null, now), []);
  assert.equal(publishBlockers(input, '2026-12-16T11:59:00Z', now).length, 1);
  assert.equal(publishBlockers({ ...input, bestFor: ' ', pros: [], cons: [], claimProcessSummary: '' }, null, now).length, 4);
  assert.equal(canPublish(admin('barkibu')), false, 'ta wersja jest już na stronie');
  assert.equal(canPublish(admin('barkibu', { status: 'archived' })), true, 'wycofaną można przywrócić');
});

test('kontrola jakości dzieli uwagi na koszty, aktualność i linki', () => {
  const categories = (o: AdminOffer) => new Set(reviewOffer(o, now).filter((i) => i.severity === 'action').map((i) => i.category));
  assert.ok(categories(admin('tu-europa-pies-i-kot')).has('links'), 'brak OWU');
  assert.ok(categories(admin('tu-europa-pies-i-kot')).has('freshness'), 'brak daty sprawdzenia');
  const { input } = seed('barkibu');
  const clean = { ...input, verification: { ...input.verification, pendingFields: [] } };
  assert.deepEqual([...categories(admin('barkibu', { input: clean }))], []);
  assert.ok(reviewOffer(admin('barkibu', { input: clean }), new Date('2027-04-01')).some((i) => i.message.includes('90 dni')));
  assert.equal(OFFER_VIEWS.notes.match({ offer: admin('barkibu'), issues: reviewOffer(admin('barkibu', { input: clean }), now) }), true);
  assert.equal(Object.keys(OFFER_VIEWS).length, 11);
});

test('porównanie ze stroną pokazuje tylko zmienione pola', () => {
  const { input } = seed('barkibu');
  assert.deepEqual(offerChanges(admin('barkibu')), []);
  assert.equal(offerChanges(admin('barkibu', { published: null })), null);
  const changes = offerChanges(admin('barkibu', { input: { ...input, deductible: { type: 'percent', value: 10 } } }))!;
  assert.deepEqual(changes, [{ label: 'Udział własny', before: '20% rachunku', after: '10% rachunku' }]);
});

test('adres oferty powstaje z nazwy', () => {
  assert.equal(slugify('Źrebię & Łapa: Pies+Kot 2027'), 'zrebie-lapa-pies-kot-2027');
  assert.equal(slugify('!!!'), 'oferta');
});
