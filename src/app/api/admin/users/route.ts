import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { database } from '@/db/client';
import { adminSessions, adminUsers } from '@/db/schema';
import { emailSchema, nameSchema, newPasswordSchema, type TeamMember } from '@/lib/admin';
import { audit, requireAdmin } from '@/server/admin-auth';
import { HttpError } from '@/server/errors';
import { checkOrigin, json, readInput, route } from '@/server/http';
import { hashPassword } from '@/server/password';

const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), email: emailSchema, displayName: nameSchema, password: newPasswordSchema, role: z.enum(['admin', 'editor']) }),
  z.object({ action: z.literal('toggle'), id: z.uuid(), disabled: z.boolean() }),
]);

export const GET = route(async () => {
  await requireAdmin('admin');
  const rows = await database().select().from(adminUsers).orderBy(asc(adminUsers.createdAt));
  const users: TeamMember[] = rows.map((u) => ({ id: u.id, email: u.email, displayName: u.displayName, role: u.role, disabled: u.disabled, mfaEnabled: u.totpEncrypted !== null }));
  return json({ users });
});

export const POST = route(async (request) => {
  checkOrigin(request);
  const actor = await requireAdmin('admin');
  const data = await readInput(request, input);
  const db = database();

  if (data.action === 'create') {
    const passwordHash = await hashPassword(data.password);
    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(adminUsers)
        .values({ email: data.email, displayName: data.displayName, role: data.role, passwordHash })
        .onConflictDoNothing({ target: adminUsers.email })
        .returning({ id: adminUsers.id });
      if (!created) throw new HttpError(409, 'Użytkownik z tym adresem e-mail już istnieje.');
      await audit(tx, actor.id, 'user.created', { name: data.displayName, userId: created.id, role: data.role });
    });
    return json({ ok: true }, 201);
  }

  if (data.id === actor.id) throw new HttpError(400, 'Nie możesz zablokować własnego konta.');
  await db.transaction(async (tx) => {
    const [changed] = await tx.update(adminUsers).set({ disabled: data.disabled }).where(eq(adminUsers.id, data.id)).returning({ name: adminUsers.displayName });
    if (!changed) throw new HttpError(404, 'Nie ma takiego użytkownika.');
    if (data.disabled) await tx.delete(adminSessions).where(eq(adminSessions.userId, data.id));
    await audit(tx, actor.id, data.disabled ? 'user.disabled' : 'user.enabled', { name: changed.name, userId: data.id });
  });
  return json({ ok: true });
});
