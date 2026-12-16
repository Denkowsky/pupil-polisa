import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { hashToken } from '@/server/password';

/** Harmonogram Vercela wysyła sekret CRON_SECRET w nagłówku. Bez sekretu zadanie jest wyłączone. */
export function fromScheduler(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get('authorization')?.replace(/^Bearer /, '');
  return Boolean(secret && given && timingSafeEqual(Buffer.from(hashToken(secret)), Buffer.from(hashToken(given))));
}
