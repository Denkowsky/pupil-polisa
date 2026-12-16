/** Poradnik: reguły wpisu, rozszerzony Markdown i wpisy zapisane w kodzie. */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'vitest';
import { EMPTY_POST, blogSchema, isScheduled, postSlug, publishProblems, sortPosts, takeaways, type AdminPost, type BlogContent } from '@/lib/blog';
import { parseMarkdown, plainText } from '@/lib/markdown';
import { getPages } from '@/lib/pages';
import { codePosts, livePosts, resolvePost } from '@/server/public-blog';

const full: BlogContent = { ...EMPTY_POST, slug: 'wpis', title: 'Wpis', description: 'Zajawka', lead: 'Wstęp', sections: [{ ...EMPTY_POST.sections[0]!, title: 'Sekcja', body: 'Pierwsze zdanie tej sekcji jest tutaj. Drugie już nie.' }] };

test('szkic może mieć puste pola, a publikacja wymaga kompletu', () => {
  assert.ok(blogSchema.safeParse({ ...EMPTY_POST, slug: 'abc', title: 'T' }).success);
  assert.ok(!blogSchema.safeParse(EMPTY_POST).success, 'bez tytułu i adresu nie ma szkicu');
  assert.deepEqual(publishProblems(full), []);
  assert.equal(publishProblems({ ...EMPTY_POST, slug: 'abc', title: 'T' }).length, 3);
  assert.equal(publishProblems({ ...full, faq: [{ question: 'P', answer: '' }], sources: [{ label: 'A', url: 'http://example.test' }], example: { title: 'T', formula: '', result: '', note: '' } }).length, 3);
});

test('złe kotwice, źródła, okładki i linki są odrzucane', () => {
  const s = full.sections[0]!;
  for (const patch of [{ sections: [s, s] }, { sections: [{ ...s, sources: [0] }] }, { sections: [{ ...s, link: { path: '//zla.test', label: 'x' } }] }, { cover: { src: 'https://zla.test/a.jpg', alt: '', width: 1, height: 1, credit: '' } }, { slug: 'Zły adres' }, { tags: Array(13).fill('x') }, { obce: 1 }])
    assert.ok(!blogSchema.safeParse({ ...full, ...patch }).success, JSON.stringify(patch).slice(0, 80));
});

test('„W skrócie” bierze wpisane wnioski, a bez nich pierwsze zdania sekcji', () => {
  assert.deepEqual(takeaways(full), ['Pierwsze zdanie tej sekcji jest tutaj.']);
  assert.deepEqual(takeaways({ ...full, takeaways: ['Własny'] }), ['Własny']);
});

test('adres z tytułu, zaplanowana publikacja i trzy kolejności', () => {
  assert.equal(postSlug('Ile kosztuje leczenie łapy?'), 'ile-kosztuje-leczenie-lapy');
  assert.equal(postSlug('   '), '');
  assert.ok(isScheduled({ status: 'published', publishedAt: new Date(Date.now() + 60_000).toISOString() }));
  assert.ok(!isScheduled({ status: 'draft', publishedAt: '2999-01-01T00:00:00Z' }));
  const p = (title: string, publishedAt: string | null, updatedAt: string): AdminPost => ({ id: title, slug: title, title, topic: 'owu', status: 'draft', publishedAt, updatedAt });
  const posts = [p('B', '2026-01-01', '2026-03-01'), p('A', '2026-02-01', '2026-01-01'), p('C', null, '2026-02-01')];
  assert.deepEqual((['published', 'updated', 'title'] as const).map((s) => sortPosts(posts, s).map((x) => x.title).join('')), ['CAB', 'BCA', 'ABC']);
});

test('Markdown: tabela, zdjęcie, cytat i karta oferty', () => {
  const blocks = parseMarkdown('| A | B |\n| --- | --- |\n| **1** | a \\| b |\n\n![Opis](/media/x.webp "Podpis")\n\n> cytat\n> dalej\n\n{{oferta slug="barkibu"}}\n#### Mały');
  assert.deepEqual(blocks.map((b) => b.kind), ['table', 'image', 'quote', 'embed', 'h4']);
  const [table, image, quote, embed] = blocks;
  assert.ok(table?.kind === 'table' && plainText(table.rows[0]![1]!) === 'a | b' && table.rows[0]![0]![0]!.kind === 'strong');
  assert.deepEqual(image, { kind: 'image', alt: 'Opis', src: '/media/x.webp', caption: 'Podpis' });
  assert.ok(quote?.kind === 'quote' && plainText(quote.children) === 'cytat dalej');
  assert.deepEqual(embed, { kind: 'embed', embed: { name: 'oferta', attrs: { slug: 'barkibu' } } });
});

test('Markdown: obce zdjęcia i nieznane karty zostają tekstem', () => {
  for (const bad of ['![x](https://zla.test/a.png)', '![x](/api/admin/a.png)', '{{skrypt src="x"}}', '<script>alert(1)</script>']) assert.equal(parseMarkdown(bad)[0]!.kind, 'p', bad);
});

test('wpisy z kodu są kompletne, a ich odnośniki i okładki istnieją', async () => {
  const paths = new Set((await getPages()).map((p) => p.path));
  const slugs = new Set(codePosts().map((p) => p.content.slug));
  assert.ok(slugs.size >= 4);
  for (const { content } of codePosts()) {
    assert.deepEqual(publishProblems(content), [], content.slug);
    for (const link of [...JSON.stringify(content.sections).matchAll(/\]\((\/[^)#]*)/g)].map((m) => m[1]!).concat(content.sections.flatMap((s) => s.link?.path ?? []))) assert.ok(paths.has(link), `${content.slug} → ${link}`);
    for (const r of content.related) assert.ok(slugs.has(r), `${content.slug} → ${r}`);
    assert.ok(content.cover && existsSync(join(process.cwd(), 'public', content.cover.src)), content.slug);
  }
});

test('bez bazy strona pokazuje wpisy z kodu, a nieznany adres nic', async () => {
  const [first] = await livePosts();
  assert.ok('post' in (await resolvePost(first!.slug))!);
  assert.equal(await resolvePost('nie-ma-takiego'), null);
});
