import { advisorRequest } from '@/lib/advisor-input';
import { advise, advisorConfigured } from '@/server/advisor';
import { HttpError } from '@/server/errors';
import { checkOrigin, json, readInput, route } from '@/server/http';
import { throttle, visitorKey } from '@/server/throttle';

export const maxDuration = 120;

export const POST = route(async (request) => {
  checkOrigin(request);
  const input = await readInput(request, advisorRequest, 40_000);
  if (!advisorConfigured()) throw new HttpError(503, 'AI Doradca jest teraz niedostępny. Porównaj oferty w rankingu.');
  await throttle(visitorKey(request, 'doradca'), { limit: 12 });
  return json(await advise(input, request.signal));
});
