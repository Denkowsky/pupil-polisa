import { z } from 'zod';
import { offerInputSchema, type OfferInput } from '@/lib/offer-input';
import { requireAdmin } from '@/server/admin-auth';
import { changePublication, listOffers, offerHistory, saveOffer } from '@/server/offer-repository';
import { checkOrigin, json, readInput, route } from '@/server/http';

const slug = z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const revision = z.number().int().positive();

const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('save'), input: offerInputSchema, validUntil: z.iso.datetime().nullable(), existing: z.object({ slug, revision }).optional() }),
  z.object({ action: z.literal('publication'), steps: z.array(z.object({ slug, revision, action: z.enum(['publish', 'archive']) })).min(1).max(100).refine((s) => new Set(s.map((x) => x.slug)).size === s.length) }),
]);

export const GET = route(async (request) => {
  await requireAdmin();
  const wanted = new URL(request.url).searchParams.get('slug');
  return json(wanted === null ? { offers: await listOffers() } : { history: await offerHistory(slug.parse(wanted)) });
});

export const POST = route(async (request) => {
  checkOrigin(request);
  // Redaktor zapisuje szkice, publikuje i wycofuje tylko Administrator.
  const user = await requireAdmin();
  const data = await readInput(request, input, 65_536);
  if (data.action === 'save') {
    // Przez JSON: daty wracają do tekstu, a puste klucze znikają.
    const { status: _status, checkedAt, ...verification } = data.input.verification;
    const stored = JSON.parse(JSON.stringify({ ...data.input, verification: { ...verification, checkedAt: checkedAt?.toISOString().slice(0, 10) } })) as OfferInput;
    return json(await saveOffer({ input: stored, validUntil: data.validUntil, existing: data.existing }, user.id), data.existing ? 200 : 201);
  }
  const admin = await requireAdmin('admin');
  await changePublication(data.steps, admin.id);
  return json({ ok: true });
});
