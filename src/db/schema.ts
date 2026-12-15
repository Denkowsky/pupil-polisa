import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { OfferInput } from '../lib/offer-input';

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

export const publicationStatus = pgEnum('publication_status', ['draft', 'published', 'archived']);

export const offers = pgTable(
  'offers',
  {
    id: uuid().defaultRandom().primaryKey(),
    /** Adres oferty na stronie. Nie zmienia się po utworzeniu. */
    slug: text().notNull().unique(),
    status: publicationStatus().default('draft').notNull(),
    currentRevision: integer().default(1).notNull(),
    publishedRevision: integer(),
    createdAt: moment().defaultNow().notNull(),
  },
  (t) => [
    check('offer_revision_bounds', sql`${t.currentRevision} > 0 AND (${t.publishedRevision} IS NULL OR ${t.publishedRevision} BETWEEN 1 AND ${t.currentRevision})`),
    check('offer_published_has_revision', sql`${t.status} <> 'published' OR ${t.publishedRevision} IS NOT NULL`),
  ],
);

/** Każdy zapis to nowy wiersz: historii nie nadpisujemy. */
export const offerVersions = pgTable(
  'offer_versions',
  {
    id: uuid().defaultRandom().primaryKey(),
    offerId: uuid().notNull().references(() => offers.id),
    version: integer().notNull(),
    input: jsonb().$type<OfferInput>().notNull(),
    validUntil: moment(),
    authorId: uuid().references(() => adminUsers.id),
    createdAt: moment().defaultNow().notNull(),
    publishedAt: moment(),
  },
  (t) => [uniqueIndex('offer_version_unique').on(t.offerId, t.version)],
);
