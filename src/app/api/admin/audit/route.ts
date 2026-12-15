import { desc, eq } from 'drizzle-orm';
import { database } from '@/db/client';
import { adminUsers, auditLogs } from '@/db/schema';
import type { AuditEntry } from '@/lib/admin';
import { requireAdmin } from '@/server/admin-auth';
import { json, route } from '@/server/http';

export const GET = route(async () => {
  await requireAdmin();
  const rows = await database()
    .select({ log: auditLogs, actor: adminUsers.displayName })
    .from(auditLogs)
    .leftJoin(adminUsers, eq(auditLogs.actorId, adminUsers.id))
    .orderBy(desc(auditLogs.createdAt))
    .limit(100);
  const logs: AuditEntry[] = rows.map(({ log, actor }) => ({ id: log.id, action: log.action, actor, name: log.details.name ?? null, revision: log.revision, createdAt: log.createdAt.toISOString() }));
  return json({ logs });
});
