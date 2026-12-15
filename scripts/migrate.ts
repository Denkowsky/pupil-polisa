/** Tworzy brakujące tabele w bazie z DATABASE_URL i przenosi oferty startowe. Można uruchamiać wielokrotnie. */
import nextEnv from '@next/env';
import { migrate } from 'drizzle-orm/postgres-js/migrator';

nextEnv.loadEnvConfig(process.cwd());
const { closeDatabase, database } = await import('../src/db/client');
const { seedOffers } = await import('../src/server/seed-offers');
try {
  await migrate(database(), { migrationsFolder: './src/db/migrations' });
  const added = await seedOffers();
  console.log(`Baza jest aktualna.${added > 0 ? ` Przeniesiono oferty: ${added}.` : ''}`);
} finally {
  await closeDatabase();
}
