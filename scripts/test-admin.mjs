/**
 * Test panelu na prawdziwej bazie i zbudowanej aplikacji: npm run build && npm run test:admin.
 * Tworzy osobną bazę o losowej nazwie i usuwa tylko ją. Wymaga lokalnego PostgreSQL z prawem tworzenia baz.
 */
import nextEnv from '@next/env';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { TOTP } from 'otpauth';
import postgres from 'postgres';

nextEnv.loadEnvConfig(process.cwd());
const base = new URL(process.env.DATABASE_URL ?? '');
if (!['127.0.0.1', 'localhost'].includes(base.hostname)) throw new Error('Test wymaga lokalnego PostgreSQL.');
const name = `spokojnyogon_test_${randomBytes(6).toString('hex')}`;
const target = new URL(base);
target.pathname = `/${name}`;
const env = { ...process.env, DATABASE_URL: target.href, ADMIN_ENCRYPTION_KEY: randomBytes(32).toString('hex'), APP_ORIGIN: '' };
const root = postgres(base.href, { max: 1, onnotice: () => {} });
const servers = [];

async function serve(mode, port) {
  const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', mode, '-H', '127.0.0.1', '-p', String(port)], { env: { ...env, NODE_ENV: undefined }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (d) => (log += d));
  servers.push({ child, log: () => log });
  const origin = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`Serwer nie wystartował:\n${log}`);
    if (await fetch(`${origin}/api/admin/auth/`).then((r) => r.ok, () => false)) return origin;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Serwer nie odpowiada:\n${log}`);
}

/** Przeglądarka w miniaturze: pamięta ciasteczko sesji i wysyła nagłówek Origin. */
function client(origin) {
  let cookie = '';
  const call = async (path, body, headers = {}) => {
    const r = await fetch(`${origin}/api/admin/${path}/`, { method: body === undefined ? 'GET' : 'POST', headers: { ...(cookie && { cookie }), ...(body !== undefined && { origin }), ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
    return { status: r.status, set, headers: r.headers, data: await r.json() };
  };
  return { call, copy: () => { const c = client(origin); c.use(cookie); return c; }, use: (value) => (cookie = value), cookie: () => cookie };
}

let passed = 0;
const step = (title) => { passed++; console.log(`  ✓ ${title}`); };
const PASSWORD = 'dlugie-haslo-testowe';
const admin = { email: 'ania@example.test', password: PASSWORD };

try {
  await root.unsafe(`CREATE DATABASE "${name}"`);
  const migrate = spawn(process.execPath, ['--conditions=react-server', '--import', 'tsx', 'scripts/migrate.ts'], { env, stdio: 'inherit' });
  assert.equal((await once(migrate, 'exit'))[0], 0, 'migracje');
  const db = postgres(target.href, { max: 1 });

  const prod = await serve('start', 3121);
  const a = client(prod);
  let r = await a.call('auth');
  assert.deepEqual(r.data, { user: null, needsSetup: true, setupAllowed: false });
  assert.match(r.headers.get('cache-control'), /no-store/);
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  assert.equal((await a.call('auth', { action: 'bootstrap', ...admin, displayName: 'Ania' })).status, 403);
  step('na produkcji nie da się założyć pierwszego konta');

  const dev = client(await serve('dev', 3122));
  assert.equal((await dev.call('auth', { action: 'bootstrap', ...admin, displayName: 'Ania', password: 'krotkie' })).status, 400);
  const both = await Promise.all([dev.call('auth', { action: 'bootstrap', ...admin, displayName: 'Ania' }), dev.copy().call('auth', { action: 'bootstrap', email: 'inny@example.test', password: PASSWORD, displayName: 'Inny' })]);
  assert.deepEqual(both.map((x) => x.status).sort(), [201, 409]);
  if (both[0].status !== 201) await db`UPDATE admin_users SET email = ${admin.email}`;
  servers.pop().child.kill();
  step('lokalnie powstaje dokładnie jedno pierwsze konto, hasło ma co najmniej 12 znaków');

  for (const path of ['users', 'audit']) assert.equal((await a.call(path)).status, 401);
  for (const path of ['users', 'security']) assert.equal((await a.call(path, {})).status, 401);
  step('bez logowania API panelu jest zamknięte');

  assert.equal((await a.call('auth', { action: 'login', ...admin }, { origin: 'https://example.test' })).status, 403);
  assert.equal((await a.call('auth', 'x'.repeat(20_000))).status, 413);
  assert.equal((await a.call('auth', '{')).status, 400);
  assert.equal((await a.call('auth', { action: 'nie ma' })).status, 400);
  step('obcy adres, zbyt duże i błędne żądania są odrzucane');

  const wrong = await a.call('auth', { action: 'login', ...admin, password: 'zle' });
  const unknown = await a.call('auth', { action: 'login', email: 'nikt@example.test', password: 'zle' });
  assert.deepEqual([wrong.status, wrong.data], [unknown.status, unknown.data]);
  r = await a.call('auth', { action: 'login', email: ' ANIA@example.test ', password: PASSWORD });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal('passwordHash' in r.data.user, false);
  for (const flag of [/HttpOnly/i, /Secure/i, /SameSite=strict/i]) assert.match(r.set, flag);
  const [session] = await db`SELECT token_hash, expires_at - created_at AS age, extract(epoch FROM expires_at - now()) AS left FROM admin_sessions ORDER BY created_at DESC LIMIT 1`;
  assert.ok(!a.cookie().includes(session.token_hash) && Math.abs(Number(session.left) - 8 * 3600) < 60);
  step('logowanie: jednakowy komunikat o błędzie, bezpieczne ciasteczko, sesja na 8 godzin, w bazie tylko skrót');

  for (let i = 0; i < 10; i++) assert.equal((await a.copy().call('auth', { action: 'login', email: 'atak@example.test', password: 'x' })).status, 401);
  assert.equal((await a.copy().call('auth', { action: 'login', email: 'atak@example.test', password: 'x' })).status, 429);
  await db`UPDATE auth_attempts SET window_start = now() - interval '16 minutes'`;
  assert.equal((await a.copy().call('auth', { action: 'login', email: 'atak@example.test', password: 'x' })).status, 401);
  step('po 10 próbach logowanie blokuje się na 15 minut');

  assert.equal((await a.call('users')).status, 403);
  const second = client(prod);
  await second.call('auth', { action: 'login', ...admin });
  assert.equal((await a.call('security', { action: 'enroll', password: 'zle' })).status, 400);
  const enroll = await a.call('security', { action: 'enroll', password: PASSWORD });
  assert.match(enroll.data.qr, /^data:image\/png/);
  const totp = new TOTP({ secret: enroll.data.secret });
  assert.equal((await a.call('security', { action: 'confirm', password: PASSWORD, code: '000000' })).status, 400);
  await db`UPDATE admin_users SET pending_totp_expires_at = now() - interval '1 minute'`;
  assert.equal((await a.call('security', { action: 'confirm', password: PASSWORD, code: totp.generate() })).status, 410);
  await db`UPDATE admin_users SET pending_totp_expires_at = now() + interval '1 minute'`;
  const used = totp.generate();
  const confirm = await a.call('security', { action: 'confirm', password: PASSWORD, code: used });
  assert.equal(confirm.data.recoveryCodes.length, 8);
  assert.equal((await a.call('security', { action: 'enroll', password: PASSWORD })).status, 409);
  const [stored] = await db`SELECT totp_encrypted, recovery_hashes FROM admin_users WHERE email = ${admin.email}`;
  assert.ok(!stored.totp_encrypted.includes(enroll.data.secret) && !JSON.stringify(stored.recovery_hashes).includes(confirm.data.recoveryCodes[0]));
  assert.equal((await second.call('audit')).status, 401);
  assert.equal((await a.call('users')).status, 200);
  step('MFA: hasło, kod QR ważny 10 minut, 8 kodów zapasowych, szyfrowany sekret, wylogowanie innych sesji, dostęp do zespołu');

  const login = (code) => client(prod).call('auth', { action: 'login', ...admin, code });
  assert.equal((await login('')).status, 401);
  assert.equal((await login(used)).status, 401, 'kod użyty przy włączaniu MFA');
  await db`UPDATE admin_users SET last_totp_step = 0`;
  const fresh = totp.generate();
  const race = await Promise.all([login(fresh), login(fresh), login(fresh)]);
  assert.deepEqual(race.map((x) => x.status).sort(), [200, 401, 401]);
  const [recoveryCode] = confirm.data.recoveryCodes;
  assert.equal((await login(recoveryCode.toUpperCase())).status, 200);
  assert.equal((await login(recoveryCode)).status, 401);
  step('kod z telefonu i kod zapasowy działają tylko raz, także przy równoczesnych żądaniach');

  const editor = { email: 'redaktor@example.test', password: 'haslo-redaktora-1', displayName: 'Redaktor', role: 'editor' };
  assert.equal((await a.call('users', { action: 'create', ...editor })).status, 201);
  assert.equal((await a.call('users', { action: 'create', ...editor, email: 'REDAKTOR@example.test' })).status, 409);
  assert.equal((await a.call('users', { action: 'create', ...editor, email: 'x@example.test', role: 'owner' })).status, 400);
  const e = client(prod);
  assert.equal((await e.call('auth', { action: 'login', email: editor.email, password: editor.password })).data.user.role, 'editor');
  assert.equal((await e.call('users')).status, 403);
  assert.equal((await e.call('users', { action: 'create', ...editor, email: 'y@example.test' })).status, 403);
  assert.equal((await e.call('audit')).status, 200);
  step('redaktor widzi historię, ale nie zarządza zespołem; adres e-mail jest unikalny');

  const { users } = (await a.call('users')).data;
  assert.ok(users.every((u) => Object.keys(u).sort().join() === 'disabled,displayName,email,id,mfaEnabled,role'));
  const id = (email) => users.find((u) => u.email === email).id;
  assert.equal((await a.call('users', { action: 'toggle', id: id(admin.email), disabled: true })).status, 400);
  assert.equal((await a.call('users', { action: 'toggle', id: crypto.randomUUID(), disabled: true })).status, 404);
  assert.equal((await a.call('users', { action: 'toggle', id: id(editor.email), disabled: true })).status, 200);
  assert.equal((await e.call('audit')).status, 401);
  assert.equal((await e.call('auth', { action: 'login', email: editor.email, password: editor.password })).status, 401);
  assert.equal((await a.call('users', { action: 'toggle', id: id(editor.email), disabled: false })).status, 200);
  assert.equal((await e.call('auth', { action: 'login', email: editor.email, password: editor.password })).status, 200);
  step('blokada kończy sesje i zamyka logowanie, własnego konta nie da się zablokować');

  const { logs } = (await a.call('audit')).data;
  const actions = new Set(logs.map((l) => l.action));
  for (const action of ['auth.bootstrap', 'auth.login', 'auth.mfa_enabled', 'auth.recovery_used', 'user.created', 'user.disabled', 'user.enabled']) assert.ok(actions.has(action), action);
  assert.ok(logs.every((l, i) => i === 0 || logs[i - 1].createdAt >= l.createdAt) && logs.length <= 100);
  assert.equal(logs.find((l) => l.action === 'user.created').name, 'Redaktor');
  step('historia zmian zapisuje logowania i zmiany w zespole, od najnowszych');

  const old = a.copy();
  await db`UPDATE admin_sessions SET expires_at = now() - interval '1 second' WHERE user_id = ${id(editor.email)}`;
  assert.equal((await e.call('audit')).status, 401);
  await a.call('auth', { action: 'logout' });
  assert.equal((await old.call('audit')).status, 401);
  step('wygasła sesja i wylogowanie zamykają dostęp także dla skopiowanego ciasteczka');

  await db.end();
  console.log(`\nPanel: ${passed} z ${passed} scenariuszy przeszło.`);
} catch (error) {
  for (const s of servers) console.error(s.log().slice(-2000));
  throw error;
} finally {
  for (const s of servers) s.child.kill();
  await root.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await root.end();
}
