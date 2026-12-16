import { z } from 'zod';
import { FEED_LIMIT_BYTES } from '@/lib/offer-feed';
import { requireAdmin } from '@/server/admin-auth';
import { checkOrigin, json, readInput, route } from '@/server/http';
import { applyImport, getPreview, importOverview, previewImport } from '@/server/import-repository';
import { throttle } from '@/server/throttle';

const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('preview'), feed: z.unknown() }),
  z.object({ action: z.literal('apply'), id: z.uuid(), skipErrors: z.boolean() }),
]);

export const GET = route(async (request) => {
  await requireAdmin();
  const id = new URL(request.url).searchParams.get('id');
  return json(id === null ? await importOverview() : { preview: await getPreview(z.uuid().parse(id)) });
});

/** Import zapisuje wyłącznie szkice, więc jest dostępny także dla Redaktora. */
export const POST = route(async (request) => {
  checkOrigin(request);
  const user = await requireAdmin();
  // Zapas na opakowanie żądania: limit 256 KB dotyczy samej paczki.
  const data = await readInput(request, input, FEED_LIMIT_BYTES + 512);
  if (data.action === 'apply') return json({ preview: await applyImport(data.id, user.id, data.skipErrors) });
  await throttle(`import:${user.id}`);
  return json({ preview: await previewImport(data.feed, user.id) }, 201);
});
