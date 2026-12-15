import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const moment = () => timestamp({ withTimezone: true });

export const adminRole = pgEnum('admin_role', ['admin', 'editor']);

export const adminUsers = pgTable(
  'admin_users',
  {
    id: uuid().defaultRandom().primaryKey(),
    email: text().notNull().unique(),
    displayName: text().notNull(),
    passwordHash: text().notNull(),
    role: adminRole().default('editor').notNull(),
    disabled: boolean().default(false).notNull(),
    /** Sekret MFA zaszyfrowany kluczem ADMIN_ENCRYPTION_KEY. */
    totpEncrypted: text(),
    pendingTotpEncrypted: text(),
    pendingTotpExpiresAt: moment(),
    /** Ostatni wykorzystany krok kodu: ten sam kod nie zadziała drugi raz. */
    lastTotpStep: integer().default(0).notNull(),
    recoveryHashes: jsonb().$type<string[]>().default([]).notNull(),
    createdAt: moment().defaultNow().notNull(),
  },
  (t) => [check('admin_email_lowercase', sql`${t.email} = lower(${t.email})`)],
);

/** W bazie jest tylko skrót tokenu, więc jej odczyt nie pozwala przejąć sesji. */
export const adminSessions = pgTable(
  'admin_sessions',
  {
    tokenHash: text().primaryKey(),
    userId: uuid().notNull().references(() => adminUsers.id, { onDelete: 'cascade' }),
    expiresAt: moment().notNull(),
    createdAt: moment().defaultNow().notNull(),
  },
  (t) => [index('admin_sessions_user_idx').on(t.userId), index('admin_sessions_expires_idx').on(t.expiresAt)],
);

export const authAttempts = pgTable('auth_attempts', {
  key: text().primaryKey(),
  count: integer().default(0).notNull(),
  windowStart: moment().defaultNow().notNull(),
});

export interface AuditDetails {
  /** Czego dotyczy zdarzenie, np. nazwa użytkownika albo oferty. */
  name?: string;
  [key: string]: unknown;
}

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid().defaultRandom().primaryKey(),
    actorId: uuid().references(() => adminUsers.id),
    action: text().notNull(),
    revision: integer(),
    details: jsonb().$type<AuditDetails>().notNull().default({}),
    createdAt: moment().defaultNow().notNull(),
  },
  (t) => [index('audit_logs_created_idx').on(t.createdAt)],
);
