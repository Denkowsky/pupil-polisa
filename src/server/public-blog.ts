import 'server-only';
import { eq, inArray } from 'drizzle-orm';
import { revalidateTag, unstable_cache } from 'next/cache';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { cache } from 'react';
import { z } from 'zod';
import { database } from '@/db/client';
import { blogAddresses, blogPosts } from '@/db/schema';
import { blogSchema, summarize, type BlogContent, type Post, type PostSummary } from '@/lib/blog';
import { hashToken } from '@/server/password';

const TAG = 'poradnik';
/** Co tyle sekund strona sprawdza, czy nadszedł czas zaplanowanej publikacji. */
const SCHEDULE_CHECK_SECONDS = 300;

const codePost = z.object({ publishedAt: z.iso.datetime(), updatedAt: z.iso.datetime(), content: blogSchema }).strict();
export type CodePost = z.infer<typeof codePost>;
/** Wpisy z repozytorium. Widać je na stronie, dopóki ktoś nie zaimportuje ich do bazy. */
export const codePosts = cache((): CodePost[] => {
  const dir = join(process.cwd(), 'src', 'content', 'blog');
  return readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => codePost.parse(JSON.parse(readFileSync(join(dir, f), 'utf8'))));
});

type Row = { status: 'published' | 'archived'; summary: PostSummary };
const key = (name: string) => [name, hashToken(process.env.DATABASE_URL ?? '')];
const options = { tags: [TAG], revalidate: SCHEDULE_CHECK_SECONDS };

/** Wszystkie adresy znane bazie i dane na listę. Treść wpisów pobieramy osobno, bo pamięć podręczna ma limit rozmiaru. */
const loadIndex = unstable_cache(
  async () => {
    const db = database();
    const [all, addresses] = await Promise.all([db.select({ id: blogPosts.id, slug: blogPosts.slug }).from(blogPosts), db.select().from(blogAddresses)]);
    const visible = await db.select().from(blogPosts).where(inArray(blogPosts.status, ['published', 'archived']));
    const slugs = new Map(all.map((p) => [p.id, p.slug]));
    return {
      taken: [...all.map((p) => p.slug), ...addresses.map((a) => a.slug)],
      moved: Object.fromEntries(addresses.flatMap((a) => (a.postId ? [[a.slug, slugs.get(a.postId)!]] : []))) as Record<string, string>,
      rows: visible.map((p): Row => ({ status: p.status as Row['status'], summary: summarize(p.content, (p.publishedAt ?? p.createdAt).toISOString(), p.updatedAt.toISOString()) })),
    };
  },
  key('poradnik-lista'),
  options,
);
const loadContent = unstable_cache(async (slug: string): Promise<BlogContent | null> => (await database().select({ content: blogPosts.content }).from(blogPosts).where(eq(blogPosts.slug, slug)))[0]?.content ?? null, key('poradnik-wpis'), options);

type Index = { taken: string[]; moved: Record<string, string>; rows: Row[] };
const index = cache(async (): Promise<Index> => (process.env.DATABASE_URL ? loadIndex() : { taken: [], moved: {}, rows: [] }));
const isLive = (p: { publishedAt: string }) => new Date(p.publishedAt).getTime() <= Date.now();

export const livePosts = cache(async (): Promise<PostSummary[]> => {
  const { taken, rows } = await index();
  const fromCode = codePosts().filter((p) => !taken.includes(p.content.slug)).map((p) => summarize(p.content, p.publishedAt, p.updatedAt));
  return [...rows.filter((r) => r.status === 'published').map((r) => r.summary), ...fromCode].filter(isLive).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.title.localeCompare(b.title, 'pl'));
});

/** Co pokazać pod adresem: wpis, przekierowanie na nowy adres albo na listę (archiwum), a dla reszty nic. */
export async function resolvePost(slug: string): Promise<{ post: Post } | { moveTo: string } | { archived: true } | null> {
  const summary = (await livePosts()).find((p) => p.slug === slug);
  const { taken, moved, rows } = await index();
  if (summary) {
    const content = taken.includes(slug) ? await loadContent(slug) : codePosts().find((p) => p.content.slug === slug)!.content;
    return content && { post: { ...summary, content } };
  }
  if (rows.some((r) => r.status === 'archived' && r.summary.slug === slug)) return { archived: true };
  const target = moved[slug];
  if (!target) return null;
  if ((await livePosts()).some((p) => p.slug === target)) return { moveTo: target };
  return rows.some((r) => r.status === 'archived' && r.summary.slug === target) ? { archived: true } : null;
}

export const refreshBlog = () => revalidateTag(TAG, { expire: 0 });
