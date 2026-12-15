/** Tworzy brakujące tabele w bazie z DATABASE_URL. Można uruchamiać wielokrotnie. */
import nextEnv from '@next/env';
import { migrate } from 'drizzle-orm/postgres-js/migrator';

nextEnv.loadEnvConfig(process.cwd());
const { closeDatabase, database } = await import('../src/db/client');
try {
  await migrate(database(), { migrationsFolder: './src/db/migrations' });
  console.log('Baza jest aktualna.');
} finally {
  await closeDatabase();
}
