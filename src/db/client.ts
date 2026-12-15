import 'server-only';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { ConfigError } from '@/server/errors';
import * as schema from './schema';

const connect = () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new ConfigError('DATABASE_URL');
  // prepare: false pozwala korzystać z poolera w trybie transakcyjnym (Neon, Supabase).
  return postgres(url, { max: 5, prepare: false, connect_timeout: 10 });
};

// Jedna pula połączeń także po odświeżeniu modułu w trybie deweloperskim.
const registry = globalThis as unknown as { spokojnyOgonSql?: ReturnType<typeof connect> };
let current: ReturnType<typeof create> | undefined;
const create = (client: ReturnType<typeof connect>) => drizzle(client, { schema, casing: 'snake_case' });

export function database() {
  registry.spokojnyOgonSql ??= connect();
  current ??= create(registry.spokojnyOgonSql);
  return current;
}
export type Database = ReturnType<typeof database>;
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export async function closeDatabase() {
  await registry.spokojnyOgonSql?.end();
  delete registry.spokojnyOgonSql;
  current = undefined;
}
