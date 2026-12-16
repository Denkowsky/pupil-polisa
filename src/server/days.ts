import 'server-only';
import { sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';

/** Początek dnia w polskiej strefie czasowej. */
export const dayStart = (day: string): SQL => sql`(${day}::date::timestamp AT TIME ZONE 'Europe/Warsaw')`;
export const dayOf = (column: PgColumn): SQL<string> => sql<string>`to_char(${column} AT TIME ZONE 'Europe/Warsaw', 'YYYY-MM-DD')`;
