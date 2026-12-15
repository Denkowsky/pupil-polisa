import { timingSafeEqual } from 'node:crypto';
import { json } from '@/server/http';
import { hashToken } from '@/server/password';
import { scheduledSync } from '@/server/partner-sync';

export const maxDuration = 60;

/** Wywołuje ją harmonogram Vercela (vercel.json), z sekretem CRON_SECRET w nagłówku. */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!secret || !given || !timingSafeEqual(Buffer.from(hashToken(secret)), Buffer.from(hashToken(given)))) return new Response(null, { status: 401 });
  const result = await scheduledSync();
  return json({ result }, result === 'błąd' ? 502 : 200);
}
