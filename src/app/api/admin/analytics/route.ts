import { ANALYTICS_RANGES, type AnalyticsRange } from '@/lib/analytics';
import { requireAdmin } from '@/server/admin-auth';
import { analyticsReport } from '@/server/analytics';
import { HttpError } from '@/server/errors';
import { json, route } from '@/server/http';

export const GET = route(async (request) => {
  await requireAdmin();
  const range = Number(new URL(request.url).searchParams.get('zakres') ?? 30);
  if (!(ANALYTICS_RANGES as readonly number[]).includes(range)) throw new HttpError(400, 'Wybierz zakres: 7, 30 albo 90 dni.');
  return json(await analyticsReport(range as AnalyticsRange));
});
