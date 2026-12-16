import { eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { Secret, TOTP } from 'otpauth';
import QRCode from 'qrcode';
import { z } from 'zod';
import { SITE } from '@/config/site';
import { database } from '@/db/client';
import { adminSessions, adminUsers } from '@/db/schema';
import { PASSWORD_MAX } from '@/lib/admin';
import { audit, createSession, requireAdmin, totpStep } from '@/server/admin-auth';
import { HttpError } from '@/server/errors';
import { checkOrigin, json, readInput, route } from '@/server/http';
import { decryptSecret, encryptSecret, hashToken, verifyPassword } from '@/server/password';
import { throttle } from '@/server/throttle';

const ENROLL_MINUTES = 10;
const RECOVERY_CODES = 8;

const input = z.object({ action: z.enum(['enroll', 'confirm']), password: z.string().min(1).max(PASSWORD_MAX), code: z.string().trim().max(6).default('') });

export const POST = route(async (request) => {
  checkOrigin(request);
  const identity = await requireAdmin();
  const data = await readInput(request, input);
  await throttle(`mfa:${identity.id}`);
  const db = database();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, identity.id));
  if (!user || !(await verifyPassword(data.password, user.passwordHash))) throw new HttpError(400, 'Hasło jest nieprawidłowe.');
  if (user.totpEncrypted) throw new HttpError(409, 'MFA jest już włączone.');

  if (data.action === 'enroll') {
    const secret = new Secret({ size: 20 }).base32;
    const uri = new TOTP({ issuer: SITE.name, label: user.email, secret }).toString();
    await db
      .update(adminUsers)
      .set({ pendingTotpEncrypted: encryptSecret(secret), pendingTotpExpiresAt: new Date(Date.now() + ENROLL_MINUTES * 60_000) })
      .where(eq(adminUsers.id, user.id));
    return json({ secret, qr: await QRCode.toDataURL(uri, { width: 440, margin: 2 }) });
  }

  const recoveryCodes = Array.from({ length: RECOVERY_CODES }, () => randomBytes(6).toString('hex'));
  await db.transaction(async (tx) => {
    const [locked] = await tx.select().from(adminUsers).where(eq(adminUsers.id, user.id)).for('update');
    if (!locked || locked.totpEncrypted || !locked.pendingTotpEncrypted || !locked.pendingTotpExpiresAt || locked.pendingTotpExpiresAt < new Date())
      throw new HttpError(410, 'Kod QR wygasł. Wygeneruj nowy i zeskanuj go jeszcze raz.');
    const step = totpStep(decryptSecret(locked.pendingTotpEncrypted), data.code);
    if (step === null) throw new HttpError(400, 'Kod z aplikacji jest nieprawidłowy. Wpisz ten, który widzisz teraz.');
    await tx
      .update(adminUsers)
      .set({ totpEncrypted: locked.pendingTotpEncrypted, pendingTotpEncrypted: null, pendingTotpExpiresAt: null, lastTotpStep: step, recoveryHashes: recoveryCodes.map(hashToken) })
      .where(eq(adminUsers.id, user.id));
    await tx.delete(adminSessions).where(eq(adminSessions.userId, user.id));
    await audit(tx, user.id, 'auth.mfa_enabled');
  });
  await createSession(user.id);
  return json({ recoveryCodes });
});
