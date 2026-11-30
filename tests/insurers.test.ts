/** Klaster ubezpieczycieli: unikalność treści, pary porównań i deterministyczne porównanie (src/lib/insurers.ts). */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { allPairs, compareInsurers, comparisonFaq, differenceSummary, pairSlug } from '../src/lib/insurers.ts';

const dir = join(import.meta.dirname, '..', 'src', 'content', 'insurers');
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const raw = files.map((f) => ({ file: f, text: readFileSync(join(dir, f), 'utf8') }));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const insurers = raw.map((r) => ({ id: r.file.replace(/\.json$/, ''), data: JSON.parse(r.text) as any }));

test('pros, cons, bestFor i FAQ nie powtarzają się między ubezpieczycielami', () => {
  const seen = new Map<string, string>();
  for (const { id, data } of insurers) {
    const texts = [...data.pros, ...data.cons, data.bestFor, data.claimProcessSummary, ...data.faq.flatMap((f: { question: string; answer: string }) => [f.question, f.answer])];
    for (const t of texts) {
      const key = t.trim().toLowerCase();
      assert.ok(!seen.has(key), `Powtórzony tekst w ${id} i ${seen.get(key)}: "${t}"`);
      seen.set(key, id);
    }
  }
});

test('każdy ubezpieczyciel ma dokładnie 3 pytania FAQ', () => {
  for (const { id, data } of insurers) assert.equal(data.faq.length, 3, id);
});

test('brak emoji w plikach ubezpieczycieli', () => {
  const emoji = /\p{Extended_Pictographic}/u;
  for (const { file, text } of raw) assert.ok(!emoji.test(text), `Emoji w ${file}`);
});

test('pary porównań: n(n-1)/2, slug a < b, wszystkie unikalne i wskazują istniejących ubezpieczycieli', () => {
  const n = insurers.length;
  const pairs = allPairs(insurers);
  assert.equal(pairs.length, (n * (n - 1)) / 2);
  const ids = new Set(insurers.map((i) => i.data.slug));
  const slugs = pairs.map(([a, b]) => {
    assert.ok(a.data.slug < b.data.slug, `${a.data.slug} >= ${b.data.slug}`);
    assert.ok(ids.has(a.data.slug) && ids.has(b.data.slug));
    return pairSlug(a.data.slug, b.data.slug);
  });
  assert.equal(new Set(slugs).size, slugs.length);
  assert.equal(pairSlug('b', 'a'), 'a-vs-b');
});

test('porównanie jest symetryczne: zamiana stron odwraca zwycięzcę', () => {
  const flip = { a: 'b', b: 'a', tie: 'tie' } as const;
  for (const [a, b] of allPairs(insurers)) {
    const ab = compareInsurers(a.data, b.data);
    const ba = compareInsurers(b.data, a.data);
    ab.forEach((r, i) => assert.equal(ba[i]!.winner, r.winner === null ? null : flip[r.winner], `${a.id}/${b.id}: ${r.key}`));
  }
});

test('podsumowanie i FAQ par są niepuste i unikalne między parami', () => {
  const seen = new Set<string>();
  for (const [a, b] of allPairs(insurers)) {
    assert.ok(differenceSummary(a.data, b.data).length >= 1);
    for (const f of comparisonFaq(a.data, b.data)) {
      assert.ok(!seen.has(f.question), `Powtórzone pytanie: ${f.question}`);
      seen.add(f.question);
    }
  }
});

test('ranking: deterministyczny, malejąco po sumie ubezpieczenia, obejmuje wszystkich', async () => {
  const { rankInsurers } = await import('../src/lib/insurers.ts');
  const ranked = rankInsurers(insurers);
  assert.equal(ranked.length, insurers.length);
  for (let i = 1; i < ranked.length; i++) {
    assert.ok(ranked[i - 1]!.data.sumInsuredPLN.max >= ranked[i]!.data.sumInsuredPLN.max);
  }
  assert.deepEqual(rankInsurers([...insurers].reverse()).map((i) => i.id), ranked.map((i) => i.id));
});
