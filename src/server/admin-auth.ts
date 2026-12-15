import 'server-only';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { TOTP } from 'otpauth';
import { database, type Database, type Transaction } from '@/db/client';
import { adminSessions, adminUsers, auditLogs, authAttempts, type AuditDetails } from '@/db/schema';
import type { AdminIdentity } from '@/lib/admin';
import { HttpError } from '@/server/errors';
import { DUMMY_HASH, decryptSecret, hashPassword, hashToken, verifyPassword } from '@/server/password';

const SESSION_COOKIE = 'spokojnyogon_panel';
const SESSION_HOURS = 8;
const ATTEMPT_LIMIT = 10;
const ATTEMPT_WINDOW_MINUTES = 15;
const WRONG_LOGIN = 'Adres e-mail, hasło albo kod są nieprawidłowe.';

type User = typeof adminUsers.$inferSelect;
const production = process.env.NODE_ENV === 'production';

const identityOf = (user: User): AdminIdentity => ({ id: user.id, email: user.email, displayName: user.displayName, role: user.role, mfaEnabled: user.totpEncrypted !== null });

export const audit = (tx: Database | Transaction, actorId: string, action: string, details: AuditDetails = {}, revision?: number) =>
  tx.insert(auditLogs).values({ actorId, action, details, revision });

export async function currentAdmin(): Promise<AdminIdentity | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const [row] = await database()
    .select({ user: adminUsers })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminUsers.id, adminSessions.userId))
    .where(and(eq(adminSessions.tokenHash, hashToken(token)), gt(adminSessions.expiresAt, new Date()), eq(adminUsers.disabled, false)));
  return row ? identityOf(row.user) : null;
}

/** `admin`: publikowanie i zarządzanie zespołem. Na produkcji wymaga włączonego MFA. */
export async function requireAdmin(role?: 'admin'): Promise<AdminIdentity> {
  const user = await currentAdmin();
  if (!user) throw new HttpError(401, 'Zaloguj się do panelu.');
  if (role && user.role !== role) throw new HttpError(403, 'Ta operacja wymaga roli Administrator.');
  if (role && production && !user.mfaEnabled) throw new HttpError(403, 'Włącz MFA w zakładce Bezpieczeństwo, aby publikować i zarządzać zespołem.');
  return user;
}

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3_600_000);
  const db = database();
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, new Date()));
  await db.insert(adminSessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, secure: production, sameSite: 'strict', path: '/', expires: expiresAt });
}

export async function logout(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await database().delete(adminSessions).where(eq(adminSessions.tokenHash, hashToken(token)));
  store.delete(SESSION_COOKIE);
}

/** Licznik prób w bazie, bo funkcje serwerowe nie mają wspólnej pamięci. */
export async function throttle(key: string): Promise<void> {
  const expired = sql`${authAttempts.windowStart} < now() - make_interval(mins => ${ATTEMPT_WINDOW_MINUTES})`;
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
  if (row!.count > ATTEMPT_LIMIT) throw new HttpError(429, `Za dużo prób. Spróbuj ponownie za ${ATTEMPT_WINDOW_MINUTES} minut.`);
}

/** Krok czasowy pasującego kodu albo `null`. Dopuszcza zegar przesunięty o jeden krok (30 sekund). */
export function totpStep(secret: string, code: string): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const totp = new TOTP({ secret });
  const delta = totp.validate({ token: code, window: 1 });
  return delta === null ? null : totp.counter() + delta;
}

async function consumeSecondFactor(tx: Transaction, user: User, code: string): Promise<void> {
  const recoveryHash = hashToken(code.toLowerCase());
  if (code.length === 12 && user.recoveryHashes.includes(recoveryHash)) {
    await tx.update(adminUsers).set({ recoveryHashes: user.recoveryHashes.filter((hash) => hash !== recoveryHash) }).where(eq(adminUsers.id, user.id));
    await audit(tx, user.id, 'auth.recovery_used');
    return;
  }
  const step = totpStep(decryptSecret(user.totpEncrypted!), code);
  if (step === null || step <= user.lastTotpStep) throw new HttpError(401, WRONG_LOGIN);
  await tx.update(adminUsers).set({ lastTotpStep: step }).where(eq(adminUsers.id, user.id));
}

export async function authenticate(email: string, password: string, code: string): Promise<AdminIdentity> {
  await throttle(`login:${email}`);
  const db = database();
  const [found] = await db.select().from(adminUsers).where(eq(adminUsers.email, email));
  const matches = await verifyPassword(password, found?.passwordHash ?? DUMMY_HASH);
  if (!matches || !found || found.disabled) throw new HttpError(401, WRONG_LOGIN);
  // Blokada wiersza: dwa równoczesne żądania nie użyją tego samego kodu.
  await db.transaction(async (tx) => {
    const [user] = await tx.select().from(adminUsers).where(eq(adminUsers.id, found.id)).for('update');
    if (!user || user.disabled) throw new HttpError(401, WRONG_LOGIN);
    if (user.totpEncrypted) await consumeSecondFactor(tx, user, code);
    await audit(tx, user.id, 'auth.login');
  });
  await db.delete(authAttempts).where(eq(authAttempts.key, hashToken(`login:${email}`)));
  await createSession(found.id);
  return identityOf(found);
}

export const hasAnyUser = async (): Promise<boolean> => (await database().select({ id: adminUsers.id }).from(adminUsers).limit(1)).length > 0;

/** Pierwsze konto. Blokada w bazie pilnuje, żeby dwa równoczesne żądania nie utworzyły dwóch. */
export async function bootstrap(email: string, displayName: string, password: string): Promise<AdminIdentity> {
  const passwordHash = await hashPassword(password);
  const user = await database().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(914381)`);
    if ((await tx.select({ id: adminUsers.id }).from(adminUsers).limit(1)).length) throw new HttpError(409, 'Pierwsze konto już istnieje. Zaloguj się.');
    const [created] = await tx.insert(adminUsers).values({ email, displayName, passwordHash, role: 'admin' }).returning();
    await audit(tx, created!.id, 'auth.bootstrap');
    return created!;
  });
  await createSession(user.id);
  return identityOf(user);
}
