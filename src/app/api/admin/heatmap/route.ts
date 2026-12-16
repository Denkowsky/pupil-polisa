import { publicPath } from '@/lib/click-tracking';
import { HEATMAP_RANGES, type HeatmapRange } from '@/lib/heatmap';
import { requireAdmin } from '@/server/admin-auth';
import { HttpError } from '@/server/errors';
import { heatmapPages, heatmapReport } from '@/server/heatmap';
import { json, route } from '@/server/http';

export const GET = route(async (request) => {
  await requireAdmin();
  const query = new URL(request.url).searchParams;
  const range = Number(query.get('zakres') ?? 30);
  if (!(HEATMAP_RANGES as readonly number[]).includes(range)) throw new HttpError(400, 'Wybierz zakres: 7, 30 albo 60 dni.');
  const viewport = query.get('urzadzenie') ?? 'desktop';
  if (viewport !== 'desktop' && viewport !== 'mobile') throw new HttpError(400, 'Wybierz komputer albo telefon.');
  const wanted = query.get('strona');
  if (wanted === null) return json({ pages: await heatmapPages(range as HeatmapRange, viewport) });
  const path = publicPath(wanted);
  if (!path) throw new HttpError(400, 'Nie ma takiej podstrony.');
  return json(await heatmapReport(path, range as HeatmapRange, viewport));
});
