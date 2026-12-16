/**
 * Budowanie na Vercelu. Na produkcji najpierw aktualizuje bazę, bo strony ofert powstają z niej.
 * Podglądy bazy nie zmieniają: mogą korzystać z tej samej, a ich migracje nie są jeszcze zatwierdzone.
 */
import { spawnSync } from 'node:child_process';

const run = (script) => {
  const { status } = spawnSync('npm', ['run', script], { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};
if (process.env.VERCEL_ENV === 'production') {
  const missing = ['DATABASE_URL', 'ADMIN_ENCRYPTION_KEY', 'APP_ORIGIN', 'CRON_SECRET'].filter((name) => !process.env[name]);
  if (missing.length > 0) {
    console.error(`Brakuje zmiennych w Vercelu (Settings > Environment Variables): ${missing.join(', ')}.`);
    process.exit(1);
  }
  run('db:migrate');
}
run('build');
