/**
 * Test panelu na prawdziwej bazie: npm run test:admin. Sam buduje aplikację, bo strony ofert powstają z bazy.
 * Tworzy osobną bazę o losowej nazwie i usuwa tylko ją. Wymaga lokalnego PostgreSQL z prawem tworzenia baz.
 */
import nextEnv from '@next/env';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { TOTP } from 'otpauth';
import postgres from 'postgres';
import sharp from 'sharp';

nextEnv.loadEnvConfig(process.cwd());
const base = new URL(process.env.DATABASE_URL ?? '');
if (!['127.0.0.1', 'localhost'].includes(base.hostname)) throw new Error('Test wymaga lokalnego PostgreSQL.');
const name = `spokojnyogon_test_${randomBytes(6).toString('hex')}`;
const target = new URL(base);
target.pathname = `/${name}`;
const env = { ...process.env, DATABASE_URL: target.href, ADMIN_ENCRYPTION_KEY: randomBytes(32).toString('hex'), APP_ORIGIN: '', PARTNER_FEED_NAME: '', PARTNER_FEED_URL: '', PARTNER_FEED_TOKEN: '', CRON_SECRET: '', ANTHROPIC_API_KEY: '', GSC_CLIENT_EMAIL: '', GSC_PRIVATE_KEY: '', GSC_SITE_URL: '', BING_WEBMASTER_API_KEY: '', BING_SITE_URL: '' };
// Atrapa sieci partnerskiej: zwraca to, co ustawi scenariusz.
const network = { status: 200, records: [], token: null };
const networkServer = createServer((request, response) => {
  network.token = request.headers.authorization;
  response.writeHead(network.status, { 'Content-Type': 'application/json' }).end(JSON.stringify({ schemaVersion: 1, records: network.records }));
}).listen(0, '127.0.0.1');
await once(networkServer, 'listening');
// Atrapa modelu AI i wyszukiwarek.
const outside = { status: 200, replies: [], asked: [], google: [], bing: 200 };
const ago = (days) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
const outsideServer = createServer(async (request, response) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  const send = (data, status = 200) => response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
  if (request.url === '/v1/messages') {
    outside.asked.push({ key: request.headers['x-api-key'], ...JSON.parse(body) });
    const reply = outside.replies.shift();
    return send({ stop_reason: reply === 'refusal' ? 'refusal' : 'end_turn', content: reply === 'refusal' ? [] : [{ type: 'text', text: JSON.stringify(reply) }] }, outside.status);
  }
  if (request.url === '/token') return send({ access_token: 'token-google' });
  if (request.url.includes('/searchAnalytics/')) {
    const { dimensions, startDate, startRow } = JSON.parse(body);
    const rows = outside.google.filter((r) => r.day >= startDate && r.dimension === (dimensions[1] ?? 'site'));
    return send({ rows: startRow > 0 ? [] : rows.map((r) => ({ keys: dimensions[1] ? [r.day, r.key] : [r.day], clicks: r.clicks, impressions: r.impressions, position: r.position })) }, request.headers.authorization === 'Bearer token-google' ? 200 : 401);
  }
  const bingRow = (name) => ({ Date: `/Date(${Date.parse(ago(4))}-0700)/`, Clicks: 2, Impressions: 50, AvgImpressionPosition: 6, Query: name });
  return send({ d: request.url.includes('GetRankAndTrafficStats') ? [bingRow()] : [bingRow('polisa dla psa')] }, outside.bing);
}).listen(0, '127.0.0.1');
await once(outsideServer, 'listening');
const outsideUrl = `http://127.0.0.1:${outsideServer.address().port}`;
const services = {
  ANTHROPIC_API_KEY: 'klucz-testowy', ANTHROPIC_BASE_URL: outsideUrl, ADVISOR_DAILY_LIMIT: '8', CRON_SECRET: 'sekret-cron',
  GSC_CLIENT_EMAIL: 'konto@example.test', GSC_PRIVATE_KEY: generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }).replaceAll('\n', '\\n'), GSC_SITE_URL: 'sc-domain:spokojnyogon.pl', GSC_TOKEN_URL: `${outsideUrl}/token`, GSC_API_URL: `${outsideUrl}/google`,
  BING_WEBMASTER_API_KEY: 'klucz-bing', BING_SITE_URL: 'https://spokojnyogon.pl/', BING_API_URL: `${outsideUrl}/bing`,
};
const partner = { PARTNER_FEED_NAME: 'Testowa', PARTNER_FEED_URL: `http://127.0.0.1:${networkServer.address().port}/`, PARTNER_FEED_TOKEN: 'token-sieci', CRON_SECRET: 'sekret-cron' };
const root = postgres(base.href, { max: 1, onnotice: () => {} });
const servers = [];

async function serve(mode, port, extra = {}) {
  const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', mode, '-H', '127.0.0.1', '-p', String(port)], { env: { ...env, ...extra, NODE_ENV: undefined }, stdio: ['ignore', 'pipe', 'pipe'] });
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
    const r = await fetch(`${origin}/api/admin/${path.includes('?') ? path : `${path}/`}`, { method: body === undefined ? 'GET' : 'POST', headers: { ...(cookie && { cookie }), ...(body !== undefined && { origin }), ...headers }, body: body === undefined ? undefined : typeof body === 'string' || body instanceof FormData ? body : JSON.stringify(body) });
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

  const build = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'build'], { env: { ...env, NODE_ENV: undefined }, stdio: ['ignore', 'ignore', 'inherit'] });
  assert.equal((await once(build, 'exit'))[0], 0, 'budowanie');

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

  const page = async (path) => {
    const r = await fetch(`${prod}${path}`);
    return { status: r.status, html: (await r.text()).replaceAll('\u00a0', ' ') };
  };
  const offersOf = async (c = a) => (await c.call('offers')).data.offers;
  const bySlug = async (slug) => (await offersOf()).find((o) => o.slug === slug);
  const save = (c, input, existing, validUntil = null) => c.call('offers', { action: 'save', input, validUntil, ...(existing && { existing }) });
  const publication = (c, ...steps) => c.call('offers', { action: 'publication', steps });

  const seeded = await offersOf();
  assert.equal(seeded.length, 5);
  assert.ok(seeded.every((o) => o.status === 'published' && o.revision === 1));
  const again = spawn(process.execPath, ['--conditions=react-server', '--import', 'tsx', 'scripts/migrate.ts'], { env, stdio: 'ignore' });
  assert.equal((await once(again, 'exit'))[0], 0);
  assert.equal((await offersOf()).length, 5);
  assert.equal((await client(prod).call('offers')).status, 401);
  step('pięć ofert startowych trafia do bazy raz, ponowna migracja ich nie powiela');

  const pzu = await bySlug('pzu-dla-psa-i-kota');
  const before = await page('/ubezpieczyciel/pzu-dla-psa-i-kota/');
  assert.ok(before.html.includes('20% rachunku'));
  const draft = { ...pzu.input, deductible: { type: 'percent', value: 15 } };
  await e.call('auth', { action: 'login', email: editor.email, password: editor.password });
  assert.equal((await save(e, draft, { slug: pzu.slug, revision: 1 })).data.revision, 2);
  assert.ok(!(await page('/ubezpieczyciel/pzu-dla-psa-i-kota/')).html.includes('15% rachunku'));
  assert.equal((await publication(e, { slug: pzu.slug, revision: 2, action: 'publish' })).status, 403);
  assert.equal((await publication(e, { slug: pzu.slug, revision: 2, action: 'archive' })).status, 403);
  step('redaktor zapisuje szkic, strona się nie zmienia, a publikacja i wycofanie są dla niego zamknięte');

  assert.equal((await save(a, draft, { slug: pzu.slug, revision: 1 })).status, 409);
  assert.equal((await publication(a, { slug: pzu.slug, revision: 1, action: 'publish' })).status, 409);
  const saves = await Promise.all([save(a, draft, { slug: pzu.slug, revision: 2 }), save(e, pzu.input, { slug: pzu.slug, revision: 2 })]);
  assert.deepEqual(saves.map((x) => x.status).sort(), [200, 409]);
  if (saves[0].status !== 200) assert.equal((await save(a, draft, { slug: pzu.slug, revision: 3 })).status, 200);
  const { revision } = await bySlug(pzu.slug);
  assert.equal((await publication(a, { slug: pzu.slug, revision, action: 'publish' })).status, 200);
  for (const path of ['/ubezpieczyciel/pzu-dla-psa-i-kota/', '/ranking/', '/ubezpieczenie-psa/beagle/', '/choroby/boas/', '/porownanie/barkibu-vs-pzu-dla-psa-i-kota/']) assert.ok((await page(path)).html.includes('15% rachunku'), path);
  assert.equal((await publication(a, { slug: pzu.slug, revision, action: 'publish' })).status, 409);
  step('konflikt wersji nie nadpisuje cudzej pracy, a publikacja od razu zmienia wszystkie strony z ofertą');

  for (const bad of [{ affiliateUrl: 'javascript:alert(1)' }, { affiliateUrl: 'http://example.test/' }, { productName: '' }, { species: [] }, { sumInsuredPLN: { min: 5, max: 1 } }, { nieznane: 1 }]) assert.equal((await save(a, { ...pzu.input, ...bad })).status, 400, JSON.stringify(bad));
  assert.equal((await a.call('offers', 'x'.repeat(70_000))).status, 413);
  step('błędne dane i linki inne niż https są odrzucane');

  const blank = { ...pzu.input, productName: 'Łapa Test <script>alert(1)</script>', insurerName: 'Testowy', monthlyPremiumFromPLN: {}, sumInsuredPLN: null, deductible: null, waitingPeriodDays: { accident: null, illness: null }, entryBeforeBirthday: {}, coversChronicConditions: null, coversCongenitalConditions: null, thirdPartyLiability: null, medicationLimitPLN: undefined, notes: {}, faq: [], bestFor: '' };
  const created = await save(a, blank);
  assert.equal(created.status, 201);
  const { slug } = created.data;
  assert.equal(slug, 'lapa-test-script-alert-1-script');
  assert.equal((await page(`/ubezpieczyciel/${slug}/`)).status, 404);
  assert.equal((await publication(a, { slug, revision: 1, action: 'publish' })).status, 409, 'brak opisu blokuje publikację');
  await save(a, { ...blank, bestFor: 'Opis testowy' }, { slug, revision: 1 });
  assert.equal((await publication(a, { slug, revision: 2, action: 'publish' }, { slug: 'barkibu', revision: 99, action: 'archive' })).status, 409);
  assert.equal((await bySlug(slug)).status, 'draft', 'nieudany pakiet niczego nie zmienia');
  assert.equal((await publication(a, { slug, revision: 2, action: 'publish' }, { slug: 'barkibu', revision: 1, action: 'archive' })).status, 200);
  const fresh2 = await page(`/ubezpieczyciel/${slug}/`);
  assert.equal(fresh2.status, 200);
  assert.ok(fresh2.html.includes('nie podano') && !fresh2.html.includes('<script>alert(1)'));
  for (const path of ['/', '/ranking/', '/ubezpieczyciele/', '/porownanie/', `/porownanie/${slug}-vs-pzu-dla-psa-i-kota/`, '/ubezpieczenie-kota/maine-coon/', '/metodologia/']) assert.equal((await page(path)).status, 200, path);
  assert.equal((await fetch(`${prod}/og/ubezpieczyciel-${slug}.png`)).headers.get('content-type'), 'image/png');
  assert.ok((await page('/sitemap.xml')).html.includes(`/ubezpieczyciel/${slug}/`));
  step('pakiet zmian zapisuje się cały albo wcale; puste pola strona pokazuje jako „nie podano”');

  assert.equal((await page('/ubezpieczyciel/barkibu/')).status, 404);
  assert.equal((await page('/porownanie/barkibu-vs-pzu-dla-psa-i-kota/')).status, 404);
  assert.ok(!(await page('/ranking/')).html.includes('Barkibu'));
  assert.equal((await publication(a, { slug: 'barkibu', revision: 1, action: 'archive' })).status, 409);
  assert.equal((await publication(a, { slug: 'barkibu', revision: 1, action: 'publish' })).status, 200);
  assert.ok((await page('/ranking/')).html.includes('Barkibu'));
  step('wycofana oferta znika ze strony i można ją przywrócić');

  const past = new Date(Date.now() - 60_000).toISOString();
  await save(a, { ...blank, bestFor: 'Opis' }, { slug, revision: 2 }, past);
  assert.equal((await publication(a, { slug, revision: 3, action: 'publish' })).status, 409);
  await db`UPDATE offer_versions SET valid_until = now() - interval '1 second' WHERE version = 2 AND offer_id = (SELECT id FROM offers WHERE slug = ${slug})`;
  // Dowolna publikacja odświeża dane; bez niej strona sprawdza ważność co 10 minut.
  await publication(a, { slug: 'barkibu', revision: 1, action: 'archive' });
  assert.equal((await page(`/ubezpieczyciel/${slug}/`)).status, 404);
  assert.equal((await bySlug(slug)).publishedExpired, true);
  step('wygasła oferta znika ze strony i nie da się jej opublikować');

  const { history } = (await a.call('offers/?slug=' + pzu.slug)).data;
  assert.equal(history.length, revision);
  assert.equal(history.at(-1).input.deductible.value, 20);
  assert.equal(history.at(-2).author, 'Redaktor');
  const offerLogs = (await a.call('audit')).data.logs.map((l) => l.action);
  for (const action of ['offer.seeded', 'offer.created', 'offer.updated', 'offer.published', 'offer.archived']) assert.ok(offerLogs.includes(action), action);
  step('historia pokazuje wszystkie wersje z autorem i warunkami');

  // --- import z pliku ---
  const stamp = () => new Date(Date.now() - 60_000).toISOString();
  const record = (externalId, offer, more = {}) => ({ externalId, updatedAt: stamp(), validUntil: null, offer, ...more });
  const feed = (...records) => ({ schemaVersion: 1, records });
  const check = (c, data) => c.call('imports', { action: 'preview', feed: data });
  const apply = (c, runId, skipErrors = false) => c.call('imports', { action: 'apply', id: runId, skipErrors });
  const resetThrottle = () => db`DELETE FROM auth_attempts`;
  const newOffer = { ...pzu.input, insurerName: 'Importowy', productName: 'Polisa z pliku', affiliateUrl: 'https://example.test/z-pliku' };
  assert.equal((await client(prod).call('imports')).status, 401);
  assert.equal((await check(a, { schemaVersion: 2, records: [] })).status, 400);
  assert.equal((await check(a, feed(record('x', { ...newOffer, bestFor: 'x'.repeat(300_000) })))).status, 413);
  const { deductible: _d, ...incomplete } = newOffer;
  const mixed = await check(e, feed(record('zly', incomplete), record('nowa-z-pliku', newOffer), record('stara', { ...newOffer, productName: 'Stara' }, { updatedAt: '2020-01-01T00:00:00Z' })));
  assert.equal(mixed.status, 201, JSON.stringify(mixed.data));
  assert.deepEqual(mixed.data.preview.plan.errors.map((x) => x.index), [1, 3]);
  assert.match(mixed.data.preview.plan.errors[0].messages.join(), /deductible/);
  assert.equal(await bySlug('polisa-z-pliku'), undefined, 'podgląd niczego nie zapisuje');
  assert.equal((await apply(e, mixed.data.preview.id)).status, 422);
  const applied = await Promise.all([apply(e, mixed.data.preview.id, true), apply(a, mixed.data.preview.id, true)]);
  assert.deepEqual(applied.map((x) => x.data.preview?.result), Array(2).fill({ created: 1, updated: 0, unchanged: 0, rejected: 2 }));
  const imported = await bySlug('polisa-z-pliku');
  assert.deepEqual([imported.status, imported.revision], ['draft', 1]);
  assert.equal((await page('/ubezpieczyciel/polisa-z-pliku/')).status, 404);
  step('import: podgląd niczego nie zapisuje, błędne rekordy trzeba pominąć świadomie, podwójny zapis tworzy jeden szkic');

  r = await check(a, feed(record('nowa-z-pliku', newOffer)));
  assert.equal(r.data.preview.plan.entries[0].action, 'unchanged');
  assert.deepEqual((await apply(a, r.data.preview.id)).data.preview.result, { created: 0, updated: 0, unchanged: 1, rejected: 0 });
  assert.equal((await bySlug('polisa-z-pliku')).revision, 1);
  const onSite = await bySlug(pzu.slug);
  r = await check(a, feed(record(pzu.slug, { ...onSite.input, deductible: { type: 'percent', value: 33 } }), record('inny-id', onSite.input)));
  assert.equal(r.data.preview.status, 'rejected', 'ta sama oferta dwa razy w paczce');
  r = await check(a, feed(record('inny-id', onSite.input)));
  assert.match(r.data.preview.plan.errors[0].messages[0], /pzu-dla-psa-i-kota/);
  r = await check(a, feed(record(pzu.slug, { ...onSite.input, deductible: { type: 'percent', value: 33 } })));
  assert.equal(r.data.preview.plan.entries[0].action, 'update');
  const conflicted = r.data.preview.id;
  await save(a, { ...onSite.input, bestFor: 'Zmiana w trakcie' }, { slug: pzu.slug, revision: onSite.revision });
  assert.equal((await apply(a, conflicted)).status, 409);
  assert.equal((await bySlug(pzu.slug)).input.bestFor, 'Zmiana w trakcie');
  await resetThrottle();
  r = await check(a, feed(record(pzu.slug, { ...onSite.input, deductible: { type: 'percent', value: 33 } })));
  assert.equal((await apply(a, r.data.preview.id)).data.preview.result.updated, 1);
  assert.ok(!(await page(`/ubezpieczyciel/${pzu.slug}/`)).html.includes('33% rachunku'));
  r = await check(a, feed(record('kolejna', { ...newOffer, productName: 'Kolejna', affiliateUrl: 'https://example.test/kolejna' })));
  await db`UPDATE import_runs SET expires_at = now() - interval '1 second' WHERE id = ${r.data.preview.id}`;
  assert.equal((await apply(a, r.data.preview.id)).status, 409);
  const overview = (await e.call('imports')).data;
  assert.equal(overview.runs[0].status, 'expired');
  assert.equal((await e.call(`imports/?id=${conflicted}`)).data.preview.id, conflicted);
  step('import: bez zmian nie powstaje wersja, konflikt i wygasły podgląd blokują zapis, strona czeka na publikację');

  // --- sieć partnerska ---
  r = await a.call('partner');
  assert.deepEqual([r.data.source, r.data.missing.length, r.data.radar], [null, 3, null]);
  assert.equal((await a.call('partner', { action: 'preview' })).status, 503);
  const cron = (origin, secret) => fetch(`${origin}/api/cron/partner-sync/`, { headers: secret ? { authorization: `Bearer ${secret}` } : {} });
  assert.equal((await cron(prod, 'sekret-cron')).status, 401);
  step('sieć partnerska bez konfiguracji zgłasza brakujące zmienne i niczego nie udaje');

  const net = await serve('start', 3123, partner);
  const na = client(net);
  na.use(a.cookie());
  const ne = client(net);
  ne.use(e.cookie());
  assert.equal((await ne.call('partner')).data.missing.length, 0);
  assert.equal((await ne.call('partner', { action: 'preview' })).status, 403);
  assert.equal((await cron(net, 'zly')).status, 401);
  const short = { insurerName: 'Sieciowy', productName: 'Krótka', affiliateUrl: 'https://example.test/krotka' };
  const full = { ...pzu.input, insurerName: 'Sieciowy', productName: 'Pełna z sieci', affiliateUrl: 'https://example.test/pelna' };
  network.records = [record('n1', full), record('n2', short), record('n3', { ...short, productName: 'Dubel', affiliateUrl: onSite.input.affiliateUrl })];
  const sync = () => na.call('partner', { action: 'preview' });
  const syncApply = (plan, ...selected) => na.call('partner', { action: 'apply', hash: plan.hash, selected });
  r = await sync();
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(network.token, 'Bearer token-sieci');
  assert.deepEqual(r.data.plan.counts, { create: 2, update: 0, unchanged: 0, duplicate: 1 });
  assert.equal((await syncApply(r.data.plan, 'n3')).status, 400, 'duplikatu nie da się zapisać');
  assert.equal((await syncApply({ hash: '0'.repeat(64) }, 'n1')).status, 409);
  const twice = await Promise.all([syncApply(r.data.plan, 'n1', 'n2'), syncApply(r.data.plan, 'n1', 'n2')]);
  assert.deepEqual(twice.map((x) => x.status).sort(), [200, 409]);
  assert.deepEqual(twice.find((x) => x.status === 200).data, { published: 1, drafts: 1 });
  assert.equal((await offersOf()).filter((o) => o.input.insurerName === 'Sieciowy').length, 2);
  assert.equal((await bySlug('krotka')).status, 'draft');
  assert.ok((await fetch(`${net}/ubezpieczyciel/pelna-z-sieci/`)).ok);
  step('sieć: tylko Administrator zapisuje, duplikaty są pomijane, kompletne oferty trafiają na stronę, niepełne do szkiców');

  await resetThrottle();
  network.records = [record('n1', { insurerName: full.insurerName, productName: full.productName, affiliateUrl: full.affiliateUrl, deductible: { type: 'percent', value: 44 } })];
  r = await sync();
  assert.equal(r.data.plan.items[0].action, 'update');
  assert.ok(r.data.plan.items[0].changes.includes('udział własny'));
  assert.equal((await syncApply(r.data.plan, 'n1')).data.published, 1);
  const changed = await bySlug('pelna-z-sieci');
  assert.equal(changed.input.bestFor, full.bestFor, 'opis zostaje, gdy sieć go nie podaje');
  assert.ok(changed.input.verification.pendingFields.includes('deductible'));
  assert.ok((await (await fetch(`${net}/ubezpieczyciel/pelna-z-sieci/`)).text()).replaceAll('\u00a0', ' ').includes('44% rachunku'));
  assert.equal((await cron(net, 'sekret-cron')).status, 200);
  let { radar, runs } = (await na.call('partner')).data;
  assert.equal(runs[0].action, 'scheduled');
  assert.deepEqual([radar.summary.removed, radar.summary.changed, radar.summary.current], [2, 1, 1]);
  network.records = [record('n9', short)];
  r = await sync();
  assert.deepEqual(r.data.plan.withdrawn.map((w) => w.slug), ['pelna-z-sieci']);
  assert.equal((await bySlug('pelna-z-sieci')).status, 'published', 'zniknięcie z sieci nie wycofuje oferty');
  network.status = 500;
  assert.equal((await sync()).status, 502);
  network.status = 200;
  network.records = [record('n9', { insurerName: 'Bez linku' })];
  assert.equal((await cron(net, 'sekret-cron')).status, 502);
  ({ radar, runs } = (await na.call('partner')).data);
  assert.deepEqual(runs.slice(0, 2).map((x) => x.action), ['failed', 'failed']);
  assert.equal(radar.summary.current, 1, 'błędna odpowiedź nie psuje radaru');
  step('sieć: zmiana warunku wraca do sprawdzenia w OWU, codzienne sprawdzenie i błędy są w historii, radar liczy różnice');

  // --- treści ---
  await resetThrottle();
  const textSave = (c, ...changes) => c.call('texts', { action: 'save', changes });
  const LEAD = 'glowna.start.lead';
  assert.equal((await client(prod).call('texts')).status, 401);
  assert.deepEqual((await e.call('texts')).data.values, {});
  for (const bad of [{ key: 'nie.ma', version: 0, value: 'x' }, { key: LEAD, version: 0, value: '  ' }, { key: LEAD, version: 0, value: 'x'.repeat(301) }, { key: LEAD, version: 0, value: 'Ma {nieznany} znacznik' }, { key: 'glowna.start.h1', version: 0, value: 'dwa\nwiersze' }]) assert.equal((await textSave(a, bad)).status, 400, JSON.stringify(bad));
  r = await textSave(e, { key: LEAD, version: 0, value: 'Nowy wstęp <b>test</b>' }, { key: 'wspolne.menuRanking', version: 0, value: 'Zestawienie' }, { key: 'gatunek.h1', version: 0, value: 'Polisa dla {gatunek}' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  let home = (await page('/')).html;
  assert.ok(home.includes('Nowy wstęp &lt;b&gt;test&lt;/b&gt;') && home.includes('Zestawienie'));
  assert.ok((await page('/ubezpieczenie-kota/')).html.includes('Polisa dla kota</h1>'));
  assert.ok((await page('/choroby/boas/')).html.includes('Zestawienie'));
  assert.equal((await textSave(a, { key: LEAD, version: 0, value: 'Spóźniona zmiana' }, { key: 'wspolne.menuPsy', version: 0, value: 'Pieski' })).status, 409);
  assert.ok(!(await page('/')).html.includes('Pieski'), 'konflikt nie zapisuje części zmian');
  assert.equal((await textSave(a, { key: LEAD, version: 1, value: null })).status, 200);
  assert.ok((await page('/')).html.includes('Porównaj zakres, limity i cenę w jednym miejscu.'));
  r = await a.call(`texts/?key=${LEAD}`);
  assert.deepEqual(r.data.history.map((h) => [h.version, h.value]), [[2, null], [1, 'Nowy wstęp <b>test</b>']]);
  assert.equal(r.data.history[1].author, 'Redaktor');
  assert.equal((await textSave(a, { key: 'metodologia.dane.koszty', version: 0, value: '**Grubo** i [zły](javascript:alert(1)) oraz [dobry](/ranking/)' })).status, 200);
  const method = (await page('/metodologia/')).html;
  assert.ok(method.includes('Grubo</strong>') && !method.includes('href="javascript') && method.includes('>dobry</a>'));
  step('treści: zmiana widoczna od razu na wszystkich stronach, walidacja, konflikt, historia i powrót do domyślnych');

  // --- media ---
  const slotOf = async (slot) => (await a.call('media')).data.slots.find((x) => x.id === slot);
  const picture = (width, color, format = 'png') => sharp({ create: { width, height: Math.round(width / 2), channels: 3, background: color } }).toFormat(format).toBuffer();
  const upload = (c, slot, version, data, fileName = 'zdjecie.png') => {
    const form = new FormData();
    form.set('file', new File([data], fileName));
    form.set('slot', slot);
    form.set('version', String(version));
    return c.call('media', form);
  };
  const red = await picture(3000, '#aa2222');
  assert.equal((await upload(client(prod), 'rasa.mops', 0, red)).status, 401);
  assert.equal((await upload(a, 'nie.ma', 0, red)).status, 404);
  for (const bad of [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), Buffer.from('to nie obraz'), await picture(50, '#fff', 'gif')]) assert.equal((await upload(a, 'rasa.mops', 0, bad)).status, 400);
  assert.equal((await upload(a, 'rasa.mops', 0, Buffer.alloc(4 * 1024 * 1024 + 1))).status, 413);
  r = await upload(e, 'rasa.mops', 0, red, 'mój mops.png');
  assert.equal(r.status, 200, JSON.stringify(r.data));
  let mops = await slotOf('rasa.mops');
  assert.deepEqual([mops.asset.width, mops.asset.height, mops.version, mops.asset.originalName], [2000, 1000, 1, 'mój mops.png']);
  const served = await fetch(prod + mops.asset.url);
  assert.deepEqual([served.headers.get('content-type'), served.headers.get('cache-control')], ['image/webp', 'public, max-age=31536000, immutable']);
  assert.ok((await page('/ubezpieczenie-psa/mops/')).html.includes(mops.asset.id));
  assert.equal((await fetch(`${prod}/_next/image/?url=${encodeURIComponent(mops.asset.url)}&w=640&q=75`)).status, 200);
  for (const path of ['/media/nie-ma.webp', `/media/${crypto.randomUUID()}.webp`]) assert.equal((await fetch(prod + path)).status, 404);
  step('media: wgrany obraz jest zmniejszony, od razu widoczny na stronie, a złe i za duże pliki są odrzucane');

  const describe = (version, alt, credit = null) => a.call('media', { action: 'describe', slot: 'rasa.mops', version, alt, credit });
  assert.equal((await describe(0, 'x')).status, 409);
  assert.equal((await describe(1, 'x'.repeat(251))).status, 400);
  assert.equal((await describe(1, 'Mops na trawie', 'Jan Testowy, CC BY 4.0')).status, 200);
  const mopsPage = (await page('/ubezpieczenie-psa/mops/')).html;
  assert.ok(mopsPage.includes('alt="Mops na trawie"') && mopsPage.includes('Jan Testowy, CC BY 4.0') && !mopsPage.includes('Wikimedia Commons</a>, <a class="link" href="https://creativecommons.org/licenses/by-sa/4.0"'));
  assert.equal((await a.call('media', { action: 'delete', assetId: mops.asset.id })).status, 409);
  const barkibuLogo = await upload(a, 'logo.pzu-dla-psa-i-kota', 0, red, 'logo.png');
  assert.equal(barkibuLogo.data.assets.length, 1, 'ten sam plik jest w bibliotece raz');
  assert.equal(barkibuLogo.data.assets[0].usedIn.length, 2);
  assert.ok((await page('/ranking/')).html.includes('alt="Logo PZU SA"'));
  assert.equal((await a.call('media', { action: 'assign', slot: 'rasa.mops', version: 2, assetId: null })).status, 200);
  mops = await slotOf('rasa.mops');
  assert.deepEqual([mops.asset, mops.alt, mops.version], [null, null, 3]);
  assert.ok((await page('/ubezpieczenie-psa/mops/')).html.includes('Wikimedia Commons'));
  assert.equal((await a.call('media', { action: 'assign', slot: 'logo.pzu-dla-psa-i-kota', version: 1, assetId: null })).status, 200);
  assert.equal((await a.call('media', { action: 'delete', assetId: barkibuLogo.data.assets[0].id })).data.assets.length, 0);
  step('media: opis i podpis autora, jeden plik w kilku miejscach, używanego nie da się usunąć, powrót do grafiki domyślnej');

  // --- wygląd ---
  const theme = (c, body) => c.call('theme', body);
  assert.equal((await e.call('theme')).status, 200);
  assert.equal((await theme(e, { action: 'save', version: 0, colors: { rudy: '#ffcc00' } })).status, 403);
  for (const colors of [{ rudy: 'red' }, { rudy: '#fff;}body{display:none' }, { inny: '#ffffff' }]) assert.equal((await theme(a, { action: 'save', version: 0, colors })).status, 400);
  assert.deepEqual((await theme(a, { action: 'save', version: 0, colors: { rudy: '#ffcc00', szary: '#2f4356' } })).data.theme, { rudy: '#ffcc00' });
  home = (await page('/')).html;
  assert.ok(home.includes('--color-rudy:#ffcc00') && home.includes('--color-rudy-hover:color-mix') && !home.includes('--color-szary:'));
  // Dane strony 404 są w każdej odpowiedzi, dlatego szukamy działającego znacznika, a nie samego tekstu.
  assert.match(home, /<style[^>]*>:root\{--color-rudy:#ffcc00/);
  assert.doesNotMatch((await page('/admin/')).html, /<style[^>]*>:root\{--color/, 'panel zostaje w kolorach marki');
  assert.equal((await theme(a, { action: 'reset', version: 0 })).status, 409);
  r = await theme(a, { action: 'reset', version: 1 });
  assert.deepEqual([r.data.theme, r.data.history.length], [{}, 2]);
  assert.ok(!(await page('/')).html.includes('--color-rudy:'));
  const siteLogs = (await a.call('audit')).data.logs.map((l) => l.action);
  for (const action of ['content.updated', 'media.uploaded', 'media.assigned', 'media.deleted', 'theme.updated', 'theme.reset']) assert.ok(siteLogs.includes(action), action);
  step('wygląd: kolory zmienia tylko Administrator, strona reaguje od razu, można wrócić do domyślnych');

  // --- poradnik ---
  await resetThrottle();
  const blog = (c, body) => c.call('blog', body);
  const postsOf = async () => (await blog(a)).data.posts;
  const visit = (path) => fetch(prod + path, { redirect: 'manual' });
  const section = (id, title, body) => ({ id, title, body, bullets: [], sources: [], link: null });
  const entry = (slug, more = {}) => ({ slug, title: `Wpis ${slug}`, description: 'Zajawka', lead: 'Wstęp wpisu', kicker: '', topic: 'owu', tags: [], cover: null, takeaways: [], sections: [section('pierwsza', 'Pierwsza', 'Treść **ważna**.')], example: { title: '', formula: '', result: '', note: '' }, calculator: null, faq: [], sources: [], related: [], seoTitle: '', seoDescription: '', ...more });
  const savePost = (c, content, { post = null, status = 'draft', publishAt = null } = {}) => blog(c, { action: 'save', id: post?.id ?? null, revision: post?.revision ?? 0, status, publishAt, content });
  const CODE = 'skret-zoladka-u-psa';
  assert.equal((await blog(client(prod))).status, 401);
  assert.equal((await postsOf()).filter((p) => p.status === 'code').length, 4);
  assert.equal((await visit(`/blog/${CODE}/`)).status, 200);
  assert.equal((await blog(e, { action: 'import', slugs: null })).status, 403);
  assert.deepEqual([(await blog(a, { action: 'import', slugs: [CODE] })).data.imported, (await blog(a, { action: 'import', slugs: null })).data.imported, (await blog(a, { action: 'import', slugs: null })).data.imported], [1, 3, 0]);
  assert.equal((await visit(`/blog/${CODE}/`)).status, 200);
  assert.ok((await page('/blog/')).html.includes('Skręt żołądka u psa'));
  step('poradnik: wpisy z kodu widać od razu, import zachowuje adresy i nie dubluje wpisów');

  r = await savePost(e, entry('moj-wpis', { description: '' }));
  assert.equal(r.status, 200, JSON.stringify(r.data));
  let mine = r.data.post;
  assert.equal((await visit('/blog/moj-wpis/')).status, 404);
  assert.equal((await savePost(e, mine.content, { post: mine, status: 'published' })).status, 403);
  assert.equal((await savePost(a, mine.content, { post: mine, status: 'published' })).status, 422, 'bez zajawki nie ma publikacji');
  assert.equal((await savePost(a, entry('moj-wpis'))).status, 409, 'zajęty adres');
  for (const bad of [{ slug: 'Zły' }, { obce: 1 }, { calculator: 'nie-ma-rasy' }]) assert.equal((await savePost(a, entry('inny-wpis', bad))).status, 400, JSON.stringify(bad));
  const body = 'Treść <img src=x onerror=alert(1)> i {{oferta}}\n\n{{oferta slug="barkibu"}}\n\n{{oferta slug="pzu-dla-psa-i-kota"}}\n\n| A | B |\n| --- | --- |\n| 1 | 2 |';
  r = await savePost(a, entry('moj-wpis', { sections: [section('pierwsza', 'Pierwsza', body)], calculator: 'mops', faq: [{ question: 'Pytanie?', answer: 'Odpowiedź.' }] }), { post: mine, status: 'published' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal((await savePost(a, mine.content, { post: mine })).status, 409, 'nieaktualna wersja');
  mine = r.data.post;
  const article = (await page('/blog/moj-wpis/')).html;
  for (const part of ['&lt;img src=x', 'href="/ubezpieczyciel/pzu-dla-psa-i-kota/"', 'role="rowheader"', 'BlogPosting', 'Czy polisa się opłaca?']) assert.ok(article.includes(part), part);
  assert.ok(!article.includes('<img src=x'), 'HTML z treści nie trafia na stronę');
  assert.ok(!article.includes('href="/ubezpieczyciel/barkibu/"'), 'wycofana oferta znika też z wpisu');
  assert.ok((await (await fetch(`${prod}/sitemap.xml`)).text()).includes('/blog/moj-wpis/'));
  assert.equal((await fetch(`${prod}/og/poradnik-moj-wpis.png`)).headers.get('content-type'), 'image/png');
  assert.equal((await savePost(e, mine.content, { post: mine })).status, 403, 'redaktor nie cofnie publikacji');
  step('poradnik: redaktor pisze szkice, publikuje Administrator, niepełny wpis i stara wersja nie przejdą, HTML się nie wykona');

  mine = (await savePost(a, { ...mine.content, slug: 'moj-wpis-2' }, { post: mine, status: 'published' })).data.post;
  let moved = await visit('/blog/moj-wpis/');
  assert.deepEqual([moved.status, moved.headers.get('location')], [308, '/blog/moj-wpis-2/']);
  assert.equal((await savePost(a, entry('moj-wpis'))).status, 409, 'adres z przekierowaniem jest zajęty');
  const later = new Date(Date.now() + 3_600_000).toISOString();
  const plan = (await savePost(a, entry('zaplanowany'), { status: 'published', publishAt: later })).data.post;
  assert.equal(plan.publishedAt, later);
  assert.equal((await visit('/blog/zaplanowany/')).status, 404);
  assert.ok(!(await page('/blog/')).html.includes('Wpis zaplanowany'));
  mine = (await savePost(a, mine.content, { post: mine, status: 'archived' })).data.post;
  for (const path of ['/blog/moj-wpis-2/', '/blog/moj-wpis/']) {
    moved = await visit(path);
    assert.deepEqual([moved.status, moved.headers.get('location')], [307, '/blog/'], path);
  }
  step('poradnik: zmiana adresu przekierowuje na stałe, zaplanowany wpis czeka, a archiwum prowadzi na listę');

  assert.equal((await blog(a, { action: 'delete', id: plan.id })).status, 409, 'usuwa się tylko z archiwum');
  assert.equal((await blog(e, { action: 'delete', id: mine.id })).status, 403);
  assert.deepEqual((await blog(a)).data.posts.find((p) => p.id === mine.id).status, 'archived');
  const versions = (await a.call(`blog/?id=${mine.id}`)).data.post.revisions;
  assert.deepEqual(versions.map((v) => [v.revision, v.status]), [[4, 'archived'], [3, 'published'], [2, 'published'], [1, 'draft']]);
  assert.equal((await blog(a, { action: 'revision', id: mine.id, revision: 1 })).data.content.description, '');
  const picture2 = await picture(900, '#2244aa');
  const form = new FormData();
  form.set('file', new File([picture2], 'okladka.png'));
  const uploaded = (await a.call('media', form)).data;
  const asset = uploaded.assets.find((x) => x.id === uploaded.added);
  const withCover = (await savePost(a, { ...plan.content, cover: { src: asset.url, alt: 'Okładka', width: asset.width, height: asset.height, credit: '' } }, { post: plan, status: 'published' })).data.post;
  assert.ok((await page('/blog/zaplanowany/')).html.includes(asset.id), 'publikacja od razu mimo wcześniejszego planu');
  assert.equal((await a.call('media', { action: 'delete', assetId: asset.id })).status, 409);
  assert.deepEqual((await a.call('media')).data.assets.find((x) => x.id === asset.id).usedIn, ['wpis „Wpis zaplanowany”']);
  assert.equal((await savePost(a, { ...withCover.content, cover: { ...withCover.content.cover, src: `/media/${crypto.randomUUID()}.webp` } }, { post: withCover, status: 'published' })).status, 409);
  assert.equal((await blog(a, { action: 'delete', id: mine.id })).status, 200);
  for (const path of ['/blog/moj-wpis-2/', '/blog/moj-wpis/']) assert.equal((await visit(path)).status, 404, path);
  const fromCode = (await postsOf()).find((p) => p.slug === CODE);
  const opened = (await a.call(`blog/?id=${fromCode.id}`)).data.post;
  await savePost(a, opened.content, { post: opened, status: 'archived' });
  await blog(a, { action: 'delete', id: opened.id });
  assert.equal((await visit(`/blog/${CODE}/`)).status, 404, 'usunięty wpis nie wraca z kodu');
  assert.equal((await savePost(a, entry(CODE))).status, 200, 'adres usuniętego wpisu jest znowu wolny');
  step('poradnik: historia wersji, okładka z biblioteki, trwałe usunięcie daje 404 i wpis nie wraca z kodu');

  await (async () => {
    const browser = { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 Version/19.0 Safari/605.1.15' };
    const go = (path, headers = {}, method = 'GET') => fetch(`${prod}${path}`, { method, redirect: 'manual', headers: { ...browser, ...headers } });
    const until = async (read, expected) => {
      let value;
      for (let i = 0; i < 40; i++) {
        value = await read();
        if (JSON.stringify(value) === JSON.stringify(expected)) return;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      assert.deepEqual(value, expected);
    };
    const clicksOf = async () => (await db`SELECT placement, source_path FROM offer_clicks ORDER BY occurred_at`).map((c) => [c.placement, c.source_path]);
    const [live] = await db`SELECT o.slug, v.input FROM offers o JOIN offer_versions v ON v.offer_id = o.id AND v.version = o.published_revision WHERE o.status = 'published' ORDER BY o.slug LIMIT 1`;
    let out = await go(`/go/${live.slug}/`, { referer: `${prod}/ubezpieczenie-psa/mops/?wiek=4` });
    assert.deepEqual([out.status, out.headers.get('location'), out.headers.get('cache-control')], [302, live.input.affiliateUrl, 'no-store']);
    await until(clicksOf, [['breed', '/ubezpieczenie-psa/mops/']]);
    await go(`/go/${live.slug}/?z=advisor`, { referer: 'https://inny.example/strona/' });
    await until(clicksOf, [['breed', '/ubezpieczenie-psa/mops/'], ['advisor', null]]);
    await go(`/go/${live.slug}/`, { 'user-agent': 'Googlebot/2.1' });
    await go(`/go/${live.slug}/`, { 'sec-purpose': 'prefetch' });
    await go(`/go/${live.slug}/`, {}, 'HEAD');
    out = await go('/go/nie-ma-takiej/');
    assert.deepEqual([out.status, out.headers.get('location')], [302, '/ranking/']);
    assert.equal((await clicksOf()).length, 2, 'robot, pobranie z wyprzedzeniem i HEAD nie są przejściami');
    assert.ok((await page('/ranking/')).html.includes(`/go/${live.slug}/`));
    step('przejścia do ofert liczy serwer: miejsce, strona i czas, bez robotów i bez blokowania przekierowania');

    await db`INSERT INTO offer_clicks (offer_id, placement, source_path, occurred_at) SELECT id, 'ranking', '/ranking/', now() - interval '9 days' FROM offers WHERE slug = ${live.slug}`;
    r = await a.call('analytics/?zakres=7');
    assert.deepEqual([r.data.clicks.total.current, r.data.clicks.total.previous, r.data.clicks.sourceShare, r.data.clicks.daily.length], [2, 1, 50, 7]);
    assert.deepEqual(r.data.clicks.byOffer.map((o) => [o.key, o.current, o.previous]), [[live.slug, 2, 1]]);
    assert.equal(r.data.clicks.daily.at(-1).value, 2);
    assert.equal(r.data.advisor.configured, false);
    assert.equal((await a.call('analytics/?zakres=30')).data.clicks.total.current, 3);
    assert.equal((await a.call('analytics/?zakres=8')).status, 400);
    for (const path of ['analytics', 'seo', 'heatmap']) {
      assert.equal((await client(prod).call(path)).status, 401, path);
      assert.equal((await e.call(path)).status, 200, path);
    }
    step('analityka: zakres z porównaniem, udział znanych stron, dostęp tylko po zalogowaniu');

    const send = (origin, path, body, headers = {}) => fetch(`${origin}${path}`, { method: 'POST', headers: { ...browser, origin, 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
    const press = { x: 12.5, y: 40, element: 'link: "Zobacz ofertę"', interactive: true, rage: false };
    const visitOf = (change = {}) => ({ path: '/ranking/', viewport: 'desktop', clicks: [press, { ...press, element: 'tekst', interactive: false, rage: true }], view: true, reached: [25, 50, 50], ...change });
    assert.equal((await send(prod, '/api/pomiar/', visitOf())).status, 204);
    assert.equal((await send(prod, '/api/pomiar/', visitOf({ clicks: [], view: false, reached: [75] }))).status, 204);
    assert.equal((await send(prod, '/api/pomiar/', visitOf({ path: '/nie-ma/' }))).status, 204);
    assert.equal((await send(prod, '/api/pomiar/', visitOf(), { origin: 'https://obcy.example' })).status, 403);
    for (const bad of [{ path: '/admin/' }, { clicks: [{ ...press, x: 101 }] }, { clicks: [{ ...press, element: '<script>' }] }, { viewport: 'tv' }]) assert.equal((await send(prod, '/api/pomiar/', visitOf(bad))).status, 400);
    r = await a.call('heatmap/?zakres=7&urzadzenie=desktop&strona=/ranking/');
    assert.deepEqual([r.data.clicks, r.data.views, r.data.top.length, r.data.problems.map((x) => [x.element, x.rage]), r.data.reached.map((x) => x.percent)], [2, 1, 2, [['tekst', 1]], [100, 100, 100, 0]]);
    const listed = (await a.call('heatmap/?zakres=7&urzadzenie=desktop')).data.pages;
    assert.deepEqual([listed[0].path, listed[0].clicks, listed.some((x) => x.path === '/nie-ma/')], ['/ranking/', 2, false]);
    assert.equal((await a.call('heatmap/?zakres=7&urzadzenie=mobile&strona=/ranking/')).data.clicks, 0);
    assert.equal((await fetch(`${prod}/ranking/`)).headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal((await fetch(`${prod}/admin/`)).headers.get('x-frame-options'), 'DENY');
    step('heatmapa: przyjmuje tylko istniejące strony i poprawne dane, liczy martwe kliknięcia i przewinięcie');

    assert.equal((await send(prod, '/api/doradca/', { question: 'Która polisa?' })).status, 503);
    assert.deepEqual((await a.call('seo')).data.config.map((c) => [c.configured, c.missing.length]), [[false, 3], [false, 2]]);
    assert.deepEqual((await a.call('seo', { mode: 'recent' })).data.results.map((x) => x.status), ['skipped', 'skipped']);
    const outer = await serve('start', 3124, services);
    const ask = (body) => send(outer, '/api/doradca/', body).then(async (x) => ({ status: x.status, data: await x.json() }));
    const slug = live.slug;
    outside.replies = [{ answer: 'Ta oferta pasuje. Zobacz https://zly.example', offers: [slug, slug], topic: 'wiek' }];
    r = await ask({ question: 'Mops 5 lat, jan@wp.pl, tel. 600 700 800', path: '/ubezpieczenie-psa/mops/', history: [{ role: 'assistant', text: 'Początek' }, { role: 'user', text: 'Pierwsze' }, { role: 'assistant', text: 'Odpowiedź' }] });
    assert.equal(r.status, 200);
    assert.deepEqual([r.data.answer, r.data.offers.map((o) => o.slug)], ['Ta oferta pasuje. Zobacz', [slug]]);
    const sent = outside.asked[0];
    assert.equal(sent.key, 'klucz-testowy');
    assert.deepEqual(sent.messages.map((m) => m.role), ['user', 'assistant', 'user']);
    assert.ok(sent.system[0].text.includes(`identyfikator: ${slug}`) && sent.messages[2].content.includes('Rasa: Mops'));
    assert.ok(!JSON.stringify(sent).includes('jan@wp.pl') && !JSON.stringify(sent).includes('600 700 800'));
    assert.equal((await db`SELECT question FROM advisor_questions`)[0].question, 'Mops 5 lat, [e-mail] tel. [numer]');
    step('AI Doradca: dostaje katalog i dane rasy, nie dostaje e-maila ani telefonu, a odpowiedź nie ma linków');

    outside.replies = [{ answer: 'Składka to 987654 zł.', offers: [], topic: 'skladka' }, { answer: 'Składka to 987654 zł.', offers: [slug], topic: 'skladka' }];
    r = await ask({ question: 'Ile kosztuje?' });
    assert.ok(r.data.answer.startsWith('Nie mam pewnej odpowiedzi') && outside.asked.length === 3);
    outside.replies = ['refusal'];
    r = await ask({ question: 'Coś spoza tematu' });
    assert.deepEqual([r.status, r.data.offers], [200, []]);
    outside.status = 529;
    assert.equal((await ask({ question: 'Czy działa?' })).status, 502);
    outside.status = 200;
    assert.equal((await ask({ question: 'a' })).status, 400);
    assert.equal((await ask({ question: 'x'.repeat(501) })).status, 400);
    r = (await a.call('analytics/?zakres=7')).data.advisor;
    assert.deepEqual([r.questions.current, r.withoutOffers.current, r.missing.map((q) => q.topic)], [3, 1, ['Poza tematem']]);
    await db`INSERT INTO advisor_questions (question, topic, offers) SELECT 'Pytanie', 'inne', 1 FROM generate_series(1, 5)`;
    assert.equal((await ask({ question: 'Dziewiąte pytanie' })).status, 429, 'dzienny limit');
    step('AI Doradca: zmyślona kwota nie trafia na stronę, awaria i odmowa mają czytelny komunikat, działa dzienny limit');

    outside.google = [['site', ''], ['query', 'polisa dla psa'], ['page', 'https://spokojnyogon.pl/ranking/']].flatMap(([dimension, key]) => [3, 4, 40].map((days) => ({ day: ago(days), dimension, key, clicks: 3, impressions: 100, position: 8 })));
    const f = client(outer);
    f.use(a.cookie());
    const editorFull = client(outer);
    editorFull.use(e.cookie());
    assert.equal((await editorFull.call('seo', { mode: 'recent' })).status, 403);
    r = await f.call('seo', { mode: 'history' });
    assert.deepEqual(r.data.results.map((x) => [x.source, x.status, x.rows]), [['google', 'ok', 9], ['bing', 'ok', 3]]);
    r = (await f.call('seo/?zrodlo=google&zakres=28')).data;
    assert.deepEqual([r.to, r.totals.clicks.current, r.totals.clicks.previous, r.totals.position, r.topQueries[0].impressions, r.quickQueries[0].potential, r.gains[0].delta], [ago(3), 6, 3, 8, 200, 14, 3]);
    r = (await f.call('seo/?zrodlo=all&zakres=28')).data;
    assert.deepEqual([r.totals.clicks.current, r.totals.impressions.current], [8, 250]);
    assert.equal((await f.call('seo/?zrodlo=bing&zakres=7')).data.totals.position, 6);
    outside.google = [];
    outside.bing = 400;
    r = await f.call('seo', { mode: 'recent' });
    assert.deepEqual(r.data.results.map((x) => x.status), ['ok', 'error']);
    r = (await f.call('seo')).data;
    assert.ok(r.config[1].lastRun.error.includes('odrzuca dostęp') && !JSON.stringify(r).includes('klucz-bing'));
    assert.equal((await db`SELECT count(*)::int AS n FROM search_stats WHERE source = 'bing'`)[0].n, 3, 'błąd nie kasuje danych');
    step('SEO: historia z Google i Bing, porównanie okresów, potencjał, błąd jednego źródła nie psuje drugiego');

    await db`UPDATE heatmap_clicks SET occurred_at = now() - interval '62 days' WHERE interactive`;
    await db`UPDATE advisor_questions SET created_at = now() - interval '182 days' WHERE topic = 'inne'`;
    const daily = (secret) => fetch(`${outer}/api/cron/codzienne/`, { headers: secret ? { authorization: `Bearer ${secret}` } : {} });
    assert.equal((await daily()).status, 401);
    assert.equal((await daily('zly')).status, 401);
    outside.bing = 200;
    r = await daily('sekret-cron');
    assert.deepEqual([r.status, (await r.json()).removed], [200, { clicks: 1, questions: 5 }]);
    step('codzienne porządki kasują kliknięcia po 60 dniach i pytania po 180 dniach');
  })();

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
  networkServer.close();
  outsideServer.close();
  await root.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await root.end();
}
