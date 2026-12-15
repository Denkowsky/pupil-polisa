// Tworzy .env.local z losowym hasłem bazy i kluczem szyfrowania MFA. Istniejącej konfiguracji nie zmienia.
import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const file = new URL('../.env.local', import.meta.url);
const existing = await readFile(file, 'utf8').catch((error) => {
  if (error.code === 'ENOENT') return '';
  throw error;
});

if (/^DATABASE_URL=/m.test(existing)) {
  console.log('Konfiguracja bazy już istnieje w .env.local. Nic nie zmieniono.');
} else {
  const password = randomBytes(24).toString('hex');
  const lines = [
    `SPOKOJNYOGON_DB_PASSWORD=${password}`,
    `DATABASE_URL=postgresql://spokojnyogon:${password}@127.0.0.1:5434/spokojnyogon`,
    `ADMIN_ENCRYPTION_KEY=${randomBytes(32).toString('hex')}`,
  ];
  await writeFile(file, `${existing ? `${existing.trimEnd()}\n` : ''}${lines.join('\n')}\n`, { mode: 0o600 });
  console.log('Utworzono .env.local. Sekrety zostają na tym komputerze.');
}
