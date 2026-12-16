import { removeOldMeasurements } from '@/server/analytics';
import { fromScheduler } from '@/server/cron';
import { json, route } from '@/server/http';
import { syncSearch } from '@/server/search-sync';

export const maxDuration = 300;

/** Codziennie: kasuje dane po okresie przechowywania, a potem pobiera nowe dane z wyszukiwarek. */
export const GET = route(async (request) => {
  if (!fromScheduler(request)) return new Response(null, { status: 401 });
  const removed = await removeOldMeasurements();
  const search = await syncSearch('recent', null);
  return json({ removed, search }, search.some((r) => r.status === 'error') ? 502 : 200);
});
