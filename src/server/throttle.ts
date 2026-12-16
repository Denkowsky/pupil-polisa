import 'server-only';
import { sql } from 'drizzle-orm';
import { createHmac } from 'node:crypto';
import { database } from '@/db/client';
import { authAttempts } from '@/db/schema';
import { warsawDay } from '@/lib/analytics';
import { HttpError } from '@/server/errors';
import { hashToken } from '@/server/password';

interface Limit { limit?: number; minutes?: number }

/** Licznik prób w bazie, bo funkcje serwerowe nie mają wspólnej pamięci. Zwraca `false` po przekroczeniu limitu. */
export async function allow(key: string, { limit = 10, minutes = 15 }: Limit = {}): Promise<boolean> {
  const expired = sql`${authAttempts.windowStart} < now() - make_interval(mins => ${minutes}::int)`;
  const [row] = await database()
    .insert(authAttempts)
    .values({ key: hashToken(key), count: 1 })
    .onConflictDoUpdate({
      target: authAttempts.key,
      set: {
        count: sql`CASE WHEN ${expired} THEN 1 ELSE ${authAttempts.count} + 1 END`,
        windowStart: sql`CASE WHEN ${expired} THEN now() ELSE ${authAttempts.windowStart} END`,
      },
    })
    .returning({ count: authAttempts.count });
  return row!.count <= limit;
}

export async function throttle(key: string, options: Limit = {}): Promise<void> {
  if (!(await allow(key, options))) throw new HttpError(429, `Za dużo prób. Spróbuj ponownie za ${options.minutes ?? 15} minut.`);
}

/**
 * Klucz limitu dla osoby bez konta. Adres IP zamieniamy na skrót z tajnym kluczem i datą, więc nie da się go odtworzyć
 * ani połączyć z wczorajszymi wizytami. Skrót nie trafia do statystyk.
 */
export function visitorKey(request: Request, purpose: string): string {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'brak';
  return createHmac('sha256', process.env.ADMIN_ENCRYPTION_KEY ?? '').update(`${purpose}:${warsawDay(new Date())}:${ip}`).digest('hex');
}
