import { fromScheduler } from '@/server/cron';
import { json } from '@/server/http';
import { scheduledSync } from '@/server/partner-sync';

export const maxDuration = 60;

export async function GET(request: Request): Promise<Response> {
  if (!fromScheduler(request)) return new Response(null, { status: 401 });
  const result = await scheduledSync();
  return json({ result }, result === 'błąd' ? 502 : 200);
}
