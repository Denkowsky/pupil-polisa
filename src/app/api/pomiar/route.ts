import { isBot } from '@/lib/click-tracking';
import { heatmapInput } from '@/lib/heatmap-input';
import { recordMeasurement } from '@/server/heatmap';
import { checkOrigin, readInput, route } from '@/server/http';
import { allow, visitorKey } from '@/server/throttle';

/** Kliknięcia i przewinięcie zebrane za zgodą. Odpowiedź jest zawsze pusta: przeglądarka jej nie czyta. */
export const POST = route(async (request) => {
  checkOrigin(request);
  const input = await readInput(request, heatmapInput, 32_768);
  if (process.env.DATABASE_URL && !isBot(request.headers.get('user-agent')) && (await allow(visitorKey(request, 'pomiar'), { limit: 120 }))) await recordMeasurement(input);
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
});
