import { sql } from 'drizzle-orm';
import { boolean, check, customType, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { ImportCounts, ImportPlan, PartnerRecord } from '../lib/offer-feed';
import type { OfferInput } from '../lib/offer-input';

const bytes = customType<{ data: Buffer }>({ dataType: () => 'bytea' });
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

/** Powiązanie rekordu ze źródła (plik JSON, sieć partnerska) z ofertą w katalogu. */
export const offerSources = pgTable(
  'offer_sources',
  {
    id: uuid().defaultRandom().primaryKey(),
    source: text().notNull(),
    externalId: text().notNull(),
    offerId: uuid().notNull().references(() => offers.id),
    lastSeenAt: moment().notNull(),
  },
  (t) => [uniqueIndex('offer_source_record_unique').on(t.source, t.externalId), uniqueIndex('offer_source_offer_unique').on(t.source, t.offerId)],
);

export const importRuns = pgTable(
  'import_runs',
  {
    id: uuid().defaultRandom().primaryKey(),
    actorId: uuid().notNull().references(() => adminUsers.id),
    status: text().$type<'preview' | 'rejected' | 'applied'>().notNull(),
    plan: jsonb().$type<ImportPlan>().notNull(),
    result: jsonb().$type<ImportCounts>(),
    startedAt: moment().defaultNow().notNull(),
    expiresAt: moment().notNull(),
    completedAt: moment(),
  },
  (t) => [index('import_runs_started_idx').on(t.startedAt)],
);

/** Kolejne stany katalogu sieci. Nowy wiersz powstaje tylko wtedy, gdy coś się zmieniło. */
export const partnerSnapshots = pgTable(
  'partner_snapshots',
  {
    id: uuid().defaultRandom().primaryKey(),
    source: text().notNull(),
    hash: text().notNull(),
    records: jsonb().$type<PartnerRecord[]>().notNull(),
    capturedAt: moment().defaultNow().notNull(),
    checkedAt: moment().defaultNow().notNull(),
  },
  (t) => [index('partner_snapshots_captured_idx').on(t.source, t.capturedAt)],
);

/**
 * Ustawienia strony z panelu: teksty (`tekst:…`), obrazy w miejscach na stronie (`obraz:…`) i kolory (`kolory`).
 * Każdy zapis dodaje wiersz. Obowiązuje najwyższa wersja, a `null` oznacza powrót do wartości domyślnej.
 */
export const siteValues = pgTable(
  'site_values',
  {
    id: uuid().defaultRandom().primaryKey(),
    key: text().notNull(),
    version: integer().notNull(),
    value: jsonb(),
    authorId: uuid().notNull().references(() => adminUsers.id),
    createdAt: moment().defaultNow().notNull(),
  },
  (t) => [uniqueIndex('site_values_key_version_unique').on(t.key, t.version)],
);

/** Biblioteka obrazów. Plik po skalowaniu i kompresji trzymamy w bazie, więc kopia bazy obejmuje też grafiki. */
export const mediaAssets = pgTable('media_assets', {
  id: uuid().defaultRandom().primaryKey(),
  hash: text().notNull().unique(),
  originalName: text().notNull(),
  width: integer().notNull(),
  height: integer().notNull(),
  size: integer().notNull(),
  data: bytes().notNull(),
  uploadedBy: uuid().notNull().references(() => adminUsers.id),
  createdAt: moment().defaultNow().notNull(),
});
