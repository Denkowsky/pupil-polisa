import { z } from 'zod';
import { blogSchema } from '@/lib/blog';
import { getBreeds } from '@/lib/content';
import { requireAdmin } from '@/server/admin-auth';
import { deletePost, getCodePost, getPost, getRevision, importPosts, listPosts, savePost } from '@/server/blog-repository';
import { HttpError } from '@/server/errors';
import { checkOrigin, json, readInput, route } from '@/server/http';

const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('save'), id: z.uuid().nullable(), revision: z.int().min(0), status: z.enum(['draft', 'published', 'archived']), publishAt: z.iso.datetime({ offset: true }).nullable(), content: z.unknown() }),
  z.object({ action: z.literal('import'), slugs: z.array(z.string().max(100)).min(1).max(200).nullable() }),
  z.object({ action: z.literal('revision'), id: z.uuid(), revision: z.int().min(1) }),
  z.object({ action: z.literal('delete'), id: z.uuid() }),
]);

export const GET = route(async (request) => {
  await requireAdmin();
  const query = new URL(request.url).searchParams;
  if (query.has('id')) return json({ post: await getPost(z.uuid().parse(query.get('id'))) });
  if (query.has('kod')) return json({ post: getCodePost(query.get('kod')!) });
  return json({ posts: await listPosts(), breeds: getBreeds().map(({ id, data }) => ({ slug: id, name: data.name })).sort((a, b) => a.name.localeCompare(b.name, 'pl')) });
});

export const POST = route(async (request) => {
  checkOrigin(request);
  const user = await requireAdmin();
  const data = await readInput(request, input, 1_048_576);
  if (data.action === 'revision') return json({ content: await getRevision(data.id, data.revision) });
  if (data.action === 'save') {
    const content = blogSchema.safeParse(data.content);
    if (!content.success) throw new HttpError(400, [...new Set(content.error.issues.map((i) => i.message))].slice(0, 5).join(' '));
    return json({ post: await getPost(await savePost({ ...data, content: content.data }, user)) });
  }
  if (user.role !== 'admin') throw new HttpError(403, 'To może zrobić tylko Administrator.');
  if (data.action === 'import') return json({ imported: await importPosts(data.slugs, user.id) });
  await deletePost(data.id, user.id);
  return json({ ok: true });
});
