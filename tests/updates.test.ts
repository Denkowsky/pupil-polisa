/** Aktualizacje: paczka JSON, dane z sieci partnerskiej i radar. */
import assert from 'node:assert/strict';
import { test } from 'vitest';
import { getSeedInsurers } from '@/lib/content';
import { mergePartner, parseFeed, parsePartnerFeed, sampleFeed, type PartnerRecord } from '@/lib/offer-feed';
import { sameOffer, toOfferInput } from '@/lib/offer-input';
import { compareSnapshots } from '@/lib/partner-radar';

const now = new Date('2026-12-16T12:00:00Z');
const updatedAt = '2026-12-16T08:00:00Z';
const pzu = toOfferInput(getSeedInsurers().find((o) => o.id === 'pzu-dla-psa-i-kota')!.data);
const record = (externalId: string, offer: object = pzu, more: object = {}) => ({ externalId, updatedAt, validUntil: null, offer, ...more });
const feed = (...records: unknown[]) => ({ schemaVersion: 1, records });

test('przykład z panelu jest poprawny, a przykład z błędem ma dokładnie jeden błędny rekord', () => {
  assert.equal(parseFeed(sampleFeed(now), now).records.length, 2);
  const bad = parseFeed(sampleFeed(now, true), now);
  assert.deepEqual([bad.records.length, bad.errors.length, bad.errors[0]!.index], [2, 1, 3]);
  assert.match(bad.errors[0]!.messages.join(), /deductible/);
});

test('paczka z ofertą z repozytorium niczego w niej nie zmienia', () => {
  assert.ok(sameOffer(parseFeed(feed(record('pzu')), now).records[0]!.input, pzu));
});

test('powtórzony identyfikator odrzuca wszystkie wystąpienia', () => {
  const { records, errors } = parseFeed(feed(record('a'), record('b'), record('a')), now);
  assert.deepEqual([records.map((r) => r.externalId), errors.map((e) => e.index)], [['b'], [1, 3]]);
});

test('data z przyszłości, stare dane, miniona ważność i nieznane pola są odrzucane', () => {
  const bad = [{ updatedAt: '2026-12-16T13:00:00Z' }, { updatedAt: '2026-12-13T11:00:00Z' }, { validUntil: '2026-12-16T11:00:00Z' }, { updatedAt: 'wczoraj' }, { nieznane: 1 }, { externalId: 'ze spacją' }];
  for (const patch of bad) assert.equal(parseFeed(feed(record('a', pzu, patch)), now).errors.length, 1, JSON.stringify(patch));
  assert.equal(parseFeed(feed(record('a', { ...pzu, inne: 1 })), now).errors.length, 1);
});

test('zła koperta i za dużo rekordów zatrzymują całą paczkę', () => {
  for (const bad of [null, [], feed(), { schemaVersion: 2, records: [record('a')] }, feed(...Array.from({ length: 101 }, (_, i) => record(`r${i}`)))]) assert.throws(() => parseFeed(bad, now));
});

const basic = { insurerName: pzu.insurerName, productName: pzu.productName, affiliateUrl: pzu.affiliateUrl };

test('sieć podaje tylko część warunków: reszta zostaje, a brak danych nie staje się zerem', () => {
  const [r] = parsePartnerFeed(feed(record('n1', { ...basic, deductible: { type: 'percent', value: 44 } })), now);
  assert.deepEqual(Object.keys(r!.offer).sort(), ['affiliateUrl', 'deductible', 'insurerName', 'productName']);
  const merged = mergePartner(r!, pzu);
  assert.equal(merged.bestFor, pzu.bestFor);
  assert.ok(merged.verification.pendingFields!.includes('deductible'));
  assert.ok(sameOffer(mergePartner(r!, merged), merged), 'drugie nałożenie nic nie zmienia');
  assert.equal(mergePartner(r!, null).sumInsuredPLN, null);
});

test('jeden błędny rekord odrzuca całą odpowiedź sieci', () => {
  assert.throws(() => parsePartnerFeed(feed(record('n1', basic), record('n2', { insurerName: 'x' })), now));
  assert.throws(() => parsePartnerFeed(feed(record('n1', basic), record('n1', basic)), now));
});

test('radar: punkt odniesienia, nowe, zmienione, pilne i brak zmian', () => {
  const item = (externalId: string, patch: object = {}): PartnerRecord => ({ externalId, validUntil: null, offer: { ...basic, productName: externalId, ...patch } });
  const first = [item('a'), item('b'), item('c'), item('d')];
  assert.deepEqual(compareSnapshots(null, first).changes, []);
  assert.equal(compareSnapshots(first, first).summary.unchanged, 4);
  const { summary, changes } = compareSnapshots(first, [item('a'), item('b', { affiliateUrl: 'https://example.test/' }), item('c', { deductible: { type: 'none' } }), item('e')]);
  assert.deepEqual(summary, { current: 4, added: 1, changed: 2, removed: 1, critical: 2, unchanged: 1 });
  assert.deepEqual(changes.map((c) => [c.externalId, c.risk]), [['b', 'critical'], ['d', 'critical'], ['c', 'warning'], ['e', 'info']]);
});
