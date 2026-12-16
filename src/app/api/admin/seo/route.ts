import { z } from 'zod';
import { SEO_RANGES, type SeoRange, type SourceFilter } from '@/lib/seo-report';
import { requireAdmin } from '@/server/admin-auth';
import { HttpError } from '@/server/errors';
import { checkOrigin, json, readInput, route } from '@/server/http';
import { syncSearch } from '@/server/search-sync';
import { seoReport } from '@/server/seo-report';
import { throttle } from '@/server/throttle';

/** Pobranie historii z dwóch wyszukiwarek może potrwać kilka minut. */
export const maxDuration = 300;

export const GET = route(async (request) => {
  await requireAdmin();
  const query = new URL(request.url).searchParams;
  const range = Number(query.get('zakres') ?? 28);
  if (!(SEO_RANGES as readonly number[]).includes(range)) throw new HttpError(400, 'Wybierz zakres: 7, 28 albo 90 dni.');
  const source = query.get('zrodlo') ?? 'all';
  if (!['all', 'google', 'bing'].includes(source)) throw new HttpError(400, 'Wybierz źródło: razem, Google albo Bing.');
  return json(await seoReport(source as SourceFilter, range as SeoRange));
});

export const POST = route(async (request) => {
  checkOrigin(request);
  const user = await requireAdmin('admin');
  const { mode } = await readInput(request, z.object({ mode: z.enum(['recent', 'history']) }));
  await throttle(`seo:${user.id}`);
  return json({ results: await syncSearch(mode, user.id) });
});
