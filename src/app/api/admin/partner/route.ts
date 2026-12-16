import { z } from 'zod';
import { requireAdmin } from '@/server/admin-auth';
import { checkOrigin, json, readInput, route } from '@/server/http';
import { applySync, previewSync, syncOverview } from '@/server/partner-sync';
import { throttle } from '@/server/throttle';

export const maxDuration = 60;

const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('preview') }),
  z.object({ action: z.literal('apply'), hash: z.string().regex(/^[0-9a-f]{64}$/), selected: z.array(z.string().min(1).max(80)).min(1).max(1000) }),
]);

export const GET = route(async () => {
  await requireAdmin();
  return json(await syncOverview());
});

export const POST = route(async (request) => {
  checkOrigin(request);
  const user = await requireAdmin('admin');
  const data = await readInput(request, input, 131_072);
  await throttle(`partner:${user.id}`);
  return json(data.action === 'preview' ? { plan: await previewSync(user.id) } : await applySync(data.hash, data.selected, user.id));
});
