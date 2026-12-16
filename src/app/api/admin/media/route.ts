import { z } from 'zod';
import { ALT_LIMIT, CREDIT_LIMIT, UPLOAD_LIMIT_BYTES } from '@/lib/media';
import { requireAdmin } from '@/server/admin-auth';
import { HttpError } from '@/server/errors';
import { checkOrigin, json, readForm, readInput, route } from '@/server/http';
import { addToLibrary, assignImage, deleteImage, describeImage, mediaOverview, uploadImage } from '@/server/media-repository';

const slot = { slot: z.string().min(1).max(120), version: z.coerce.number().int().min(0) };
const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('assign'), ...slot, assetId: z.uuid().nullable() }),
  z.object({ action: z.literal('describe'), ...slot, alt: z.string().trim().max(ALT_LIMIT).nullable(), credit: z.string().trim().max(CREDIT_LIMIT).nullable() }),
  z.object({ action: z.literal('delete'), assetId: z.uuid() }),
]);

export const GET = route(async () => {
  await requireAdmin();
  return json(await mediaOverview());
});

export const POST = route(async (request) => {
  checkOrigin(request);
  const user = await requireAdmin();
  if (request.headers.get('content-type')?.startsWith('multipart/form-data')) {
    const form = await readForm(request, UPLOAD_LIMIT_BYTES + 8192);
    const file = form.get('file');
    if (!(file instanceof File) || file.size === 0) throw new HttpError(400, 'Wybierz plik.');
    if (file.size > UPLOAD_LIMIT_BYTES) throw new HttpError(413, 'Plik jest większy niż 4 MB.');
    if (form.get('slot') === null) {
      const added = await addToLibrary(Buffer.from(await file.arrayBuffer()), file.name, user.id);
      return json({ ...(await mediaOverview()), added });
    }
    const target = z.object(slot).parse({ slot: form.get('slot'), version: form.get('version') });
    await uploadImage(target, Buffer.from(await file.arrayBuffer()), file.name, user.id);
  } else {
    const data = await readInput(request, input);
    if (data.action === 'assign') await assignImage(data, data.assetId, user.id);
    else if (data.action === 'describe') await describeImage(data, data.alt, data.credit || null, user.id);
    else await deleteImage(data.assetId, user.id);
  }
  return json(await mediaOverview());
});
