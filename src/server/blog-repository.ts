import 'server-only';
import { desc, eq, sql } from 'drizzle-orm';
import { database, type Transaction } from '@/db/client';
import { adminUsers, blogAddresses, blogPosts, blogRevisions } from '@/db/schema';
import type { AdminRole } from '@/lib/admin';
import { publishProblems, type AdminPost, type BlogContent, type EditablePost } from '@/lib/blog';
import { getBreeds } from '@/lib/content';
import { mediaUrl } from '@/lib/media';
import { audit } from '@/server/admin-auth';
import { HttpError } from '@/server/errors';
import { codePosts, refreshBlog } from '@/server/public-blog';
import { assetsById, lockSite } from '@/server/site-values';

type Status = 'draft' | 'published' | 'archived';
const iso = (d: Date | null) => d?.toISOString() ?? null;

export async function listPosts(): Promise<AdminPost[]> {
  const db = database();
  const [rows, addresses] = await Promise.all([db.select().from(blogPosts), db.select({ slug: blogAddresses.slug }).from(blogAddresses)]);
  const taken = new Set([...rows, ...addresses].map((r) => r.slug));
  return [
    ...rows.map((p): AdminPost => ({ id: p.id, slug: p.slug, title: p.content.title, topic: p.content.topic, status: p.status, publishedAt: iso(p.publishedAt), updatedAt: iso(p.updatedAt) })),
    ...codePosts().filter((p) => !taken.has(p.content.slug)).map((p): AdminPost => ({ id: null, slug: p.content.slug, title: p.content.title, topic: p.content.topic, status: 'code', publishedAt: p.publishedAt, updatedAt: p.updatedAt })),
  ];
}

export async function getPost(id: string): Promise<EditablePost> {
  const db = database();
  const [post] = await db.select().from(blogPosts).where(eq(blogPosts.id, id));
  if (!post) throw new HttpError(404, 'Nie ma takiego wpisu.');
  const revisions = await db
    .select({ revision: blogRevisions.revision, status: blogRevisions.status, author: adminUsers.displayName, createdAt: blogRevisions.createdAt })
    .from(blogRevisions)
    .leftJoin(adminUsers, eq(adminUsers.id, blogRevisions.authorId))
    .where(eq(blogRevisions.postId, id))
    .orderBy(desc(blogRevisions.revision))
    .limit(50);
  return { id, revision: post.revision, status: post.status, publishedAt: iso(post.publishedAt), content: post.content, revisions: revisions.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) };
}

export function getCodePost(slug: string): EditablePost {
  const post = codePosts().find((p) => p.content.slug === slug);
  if (!post) throw new HttpError(404, 'Nie ma takiego wpisu.');
  return { id: null, revision: 0, status: 'code', publishedAt: post.publishedAt, content: post.content, revisions: [] };
}

export async function getRevision(id: string, revision: number): Promise<BlogContent> {
  const [row] = await database().select({ content: blogRevisions.content }).from(blogRevisions).where(sql`${blogRevisions.postId} = ${id} AND ${blogRevisions.revision} = ${revision}`);
  if (!row) throw new HttpError(404, 'Nie ma takiej wersji wpisu.');
  return row.content;
}

/** Jedna blokada na zapisy bloga: adresy, przekierowania i import muszą widzieć ten sam stan. */
const lock = (tx: Transaction) => tx.execute(sql`SELECT pg_advisory_xact_lock(914385)`);

/** Adres wolny dla tego wpisu. Adres trwale usuniętego wpisu można wykorzystać ponownie. */
async function claimSlug(tx: Transaction, slug: string, postId: string | null): Promise<void> {
  const [other] = await tx.select({ id: blogPosts.id }).from(blogPosts).where(eq(blogPosts.slug, slug));
  const [address] = await tx.select().from(blogAddresses).where(eq(blogAddresses.slug, slug));
  const busy = (other && other.id !== postId) || (address?.postId && address.postId !== postId) || (!other && !address && codePosts().some((p) => p.content.slug === slug));
  if (busy) throw new HttpError(409, 'Ten adres zajmuje już inny wpis. Wybierz inny.');
  if (address) await tx.delete(blogAddresses).where(eq(blogAddresses.slug, slug));
}

/** Pliki z biblioteki użyte we wpisie muszą istnieć; blokada strony pilnuje, żeby nikt ich w tej chwili nie usunął. */
async function requireImages(tx: Transaction, content: BlogContent): Promise<void> {
  await lockSite(tx);
  const ids = [...new Set([...JSON.stringify(content).matchAll(/\/media\/([0-9a-f-]{36})\.webp/g)].map((m) => m[1]!))];
  const found = await assetsById(ids, tx);
  if (ids.some((id) => !found.has(id))) throw new HttpError(409, 'Wpis używa obrazu, którego nie ma już w bibliotece. Podmień go i zapisz jeszcze raz.');
}

export interface SavePost {
  id: string | null;
  /** Wersja, którą widziała osoba zapisująca. */
  revision: number;
  status: Status;
  /** `null`: publikacja od razu albo bez zmiany dotychczasowej daty. */
  publishAt: string | null;
  content: BlogContent;
}

const ACTION: Record<string, string> = { 'draft>published': 'blog.published', 'archived>published': 'blog.published', 'published>draft': 'blog.unpublished', 'archived>draft': 'blog.restored' };

export async function savePost({ id, revision, status, publishAt, content }: SavePost, user: { id: string; role: AdminRole }): Promise<string> {
  // Redaktor pracuje tylko na szkicach. To, co widać na stronie, zatwierdza Administrator.
  const forbidden = () => new HttpError(403, 'Publikację i zmiany w opublikowanych wpisach zatwierdza Administrator.');
  if (user.role !== 'admin' && status !== 'draft') throw forbidden();
  if (status === 'published') {
    const problems = publishProblems(content);
    if (problems.length > 0) throw new HttpError(422, problems.join(' '));
  }
  if (content.calculator && !getBreeds().some((b) => b.id === content.calculator)) throw new HttpError(400, 'Kalkulator: wybierz rasę z listy.');
  const saved = await database().transaction(async (tx) => {
    await lock(tx);
    const [current] = id ? await tx.select().from(blogPosts).where(eq(blogPosts.id, id)).for('update') : [];
    if (id && !current) throw new HttpError(404, 'Ten wpis został w międzyczasie usunięty.');
    if (user.role !== 'admin' && current && current.status !== 'draft') throw forbidden();
    if (current && current.revision !== revision) throw new HttpError(409, 'Ktoś zapisał w międzyczasie nowszą wersję tego wpisu. Skopiuj swoje zmiany i otwórz wpis jeszcze raz.');
    await claimSlug(tx, content.slug, id);
    await requireImages(tx, content);

    const now = new Date();
    const publishedAt = status !== 'published' ? (current?.publishedAt ?? null) : publishAt ? new Date(publishAt) : current?.status === 'published' && current.publishedAt && current.publishedAt <= now ? current.publishedAt : now;
    const values = { slug: content.slug, status, content, publishedAt, updatedAt: now };
    if (!current) {
      const [created] = await tx.insert(blogPosts).values(values).returning({ id: blogPosts.id });
      await tx.insert(blogRevisions).values({ postId: created!.id, revision: 1, status, content, authorId: user.id });
      await audit(tx, user.id, status === 'published' ? 'blog.published' : 'blog.created', { name: content.title }, 1);
      return created!.id;
    }
    const next = current.revision + 1;
    await tx.update(blogPosts).set({ ...values, revision: next }).where(eq(blogPosts.id, current.id));
    await tx.insert(blogRevisions).values({ postId: current.id, revision: next, status, content, authorId: user.id });
    // Adres, który był już na stronie, zostaje i prowadzi na nowy.
    if (current.slug !== content.slug && current.publishedAt && current.publishedAt <= now) await tx.insert(blogAddresses).values({ slug: current.slug, postId: current.id }).onConflictDoUpdate({ target: blogAddresses.slug, set: { postId: current.id } });
    const scheduled = status === 'published' && publishedAt! > now;
    await audit(tx, user.id, status === 'archived' ? 'blog.archived' : scheduled ? 'blog.scheduled' : (ACTION[`${current.status}>${status}`] ?? 'blog.updated'), { name: content.title }, next);
    return current.id;
  });
  refreshBlog();
  return saved;
}

/** Przenosi wpisy z kodu do bazy z tym samym adresem i datą, więc strona się nie zmienia. */
export async function importPosts(slugs: string[] | null, actorId: string): Promise<number> {
  const count = await database().transaction(async (tx) => {
    await lock(tx);
    const taken = new Set([...(await tx.select({ slug: blogPosts.slug }).from(blogPosts)), ...(await tx.select({ slug: blogAddresses.slug }).from(blogAddresses))].map((r) => r.slug));
    const posts = codePosts().filter((p) => !taken.has(p.content.slug) && (!slugs || slugs.includes(p.content.slug)));
    for (const { content, publishedAt, updatedAt } of posts) {
      const [post] = await tx.insert(blogPosts).values({ slug: content.slug, status: 'published', content, publishedAt: new Date(publishedAt), updatedAt: new Date(updatedAt) }).returning({ id: blogPosts.id });
      await tx.insert(blogRevisions).values({ postId: post!.id, revision: 1, status: 'published', content, authorId: actorId });
      await audit(tx, actorId, 'blog.imported', { name: content.title }, 1);
    }
    return posts.length;
  });
  refreshBlog();
  return count;
}

/** Tylko z archiwum. Adres zostaje zapisany jako usunięty, żeby nie wróciła pod nim wersja z kodu. */
export async function deletePost(id: string, actorId: string): Promise<void> {
  await database().transaction(async (tx) => {
    await lock(tx);
    const [post] = await tx.select().from(blogPosts).where(eq(blogPosts.id, id)).for('update');
    if (!post) throw new HttpError(404, 'Nie ma takiego wpisu.');
    if (post.status !== 'archived') throw new HttpError(409, 'Najpierw przenieś wpis do archiwum.');
    await tx.delete(blogPosts).where(eq(blogPosts.id, id));
    await tx.insert(blogAddresses).values({ slug: post.slug }).onConflictDoNothing();
    await audit(tx, actorId, 'blog.deleted', { name: post.content.title });
  });
  refreshBlog();
}

/** Tytuły wpisów, które używają danego obrazu. */
export async function postsUsingImage(assetId: string, db: Transaction | ReturnType<typeof database> = database()): Promise<string[]> {
  const rows = await db.select({ title: sql<string>`${blogPosts.content}->>'title'` }).from(blogPosts).where(sql`position(${mediaUrl(assetId)} in ${blogPosts.content}::text) > 0`);
  return rows.map((r) => r.title);
}
