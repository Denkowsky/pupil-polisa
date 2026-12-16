/**
 * Kontrola opublikowanej strony: npm run check:live -- https://spokojnyogon.pl
 * Niczego nie zapisuje. Sprawdza dawne adresy, metadane, nagłówki bezpieczeństwa, mapę strony i blokadę panelu.
 */
import { readFileSync } from 'node:fs';

const origin = new URL(process.argv[2] ?? 'https://spokojnyogon.pl').origin;
const expected = (process.argv[3] ?? 'https://spokojnyogon.pl').replace(/\/+$/, '');
const legacy = JSON.parse(readFileSync(new URL('../tests/fixtures/legacy-pages.json', import.meta.url), 'utf8')).map((p) => p.path);
const problems = [];
const warnings = [];
const check = (ok, message, list = problems) => ok || list.push(message);
const get = async (url, options = {}) => {
  try {
    return await fetch(new URL(url, origin), { redirect: 'manual', signal: AbortSignal.timeout(30_000), headers: { 'user-agent': 'SpokojnyOgon-kontrola/1.0 (bot)' }, ...options });
  } catch (cause) {
    return { ok: false, status: 0, headers: new Headers(), text: async () => '', json: async () => ({}), cause };
  }
};
/** Po kilka żądań naraz, żeby nie obciążać strony. */
async function each(items, work, size = 6) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => { for (let item; (item = queue.shift()) !== undefined; ) await work(item); }));
}

const home = await get('/');
if (home.status === 0) {
  console.error(`Strona ${origin} nie odpowiada.`);
  process.exit(1);
}
check(home.status === 200, `Strona główna odpowiada kodem ${home.status}.`);
for (const name of ['content-security-policy', 'x-content-type-options', 'referrer-policy', 'strict-transport-security', 'x-frame-options']) check(home.headers.has(name), `Brak nagłówka ${name}.`);

const robots = await (await get('/robots.txt')).text();
check(/Allow: \//.test(robots), 'robots.txt blokuje roboty. Ustaw SITE_INDEXING_ENABLED=true, gdy strona ma trafić do wyszukiwarek.', warnings);
check(/Disallow: \/admin\//.test(robots) || /Disallow: \/$/m.test(robots), 'robots.txt nie blokuje panelu.');

const map = await (await get('/sitemap.xml')).text();
const urls = [...map.matchAll(/<loc>([^<]+)/g)].map((m) => m[1]);
check(urls.length >= legacy.length, `Mapa strony ma tylko ${urls.length} adresów.`);
check(urls.every((u) => u.startsWith(`${expected}/`)), `Mapa strony wskazuje inną domenę niż ${expected}. Sprawdź SITE_URL.`);
const paths = [...new Set([...urls.map((u) => new URL(u).pathname), ...legacy])];
check(legacy.every((p) => urls.includes(expected + p)), 'W mapie strony brakuje dawnych adresów.');

const titles = new Map();
await each(paths, async (path) => {
  const response = await get(path);
  if (response.status !== 200) return void problems.push(`${path}: kod ${response.status}.`);
  const html = await response.text();
  check(html.includes(`rel="canonical" href="${expected}${path === '/' ? '' : path}`), `${path}: błędny adres kanoniczny.`);
  check((html.match(/<h1[ >]/g) ?? []).length === 1, `${path}: strona powinna mieć jeden nagłówek H1.`);
  check(/Allow: \//.test(robots) ? !/<meta name="robots" content="[^"]*noindex/.test(html) : true, `${path}: strona ma noindex.`);
  const title = html.match(/<title>([^<]*)/)?.[1] ?? '';
  check(title && !titles.has(title), `${path}: brak tytułu albo taki sam jak ${titles.get(title)}.`);
  titles.set(title, path);
  for (const block of html.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)) {
    try { JSON.parse(block[1]); } catch { problems.push(`${path}: błędne dane strukturalne.`); }
  }
});

const admin = await get('/admin/');
check(admin.headers.get('x-robots-tag')?.includes('noindex') && /no-store/.test(admin.headers.get('cache-control') ?? ''), 'Panel nie jest wyłączony z wyszukiwarek albo z pamięci podręcznej.');
const auth = await get('/api/admin/auth/');
check(auth.status === 200, `Panel nie ma połączenia z bazą (kod ${auth.status}).`);
if (auth.status === 200) check((await auth.json()).needsSetup === false, 'W bazie nie ma jeszcze żadnego konta administratora.', warnings);
for (const path of ['offers', 'analytics', 'users']) check((await get(`/api/admin/${path}/`)).status === 401, `/api/admin/${path}/ odpowiada bez logowania.`);
check((await get('/api/cron/codzienne/')).status === 401, 'Zadanie codzienne działa bez sekretu.');
check((await get('/nie-ma-takiej-strony/')).status === 404, 'Nieistniejący adres nie zwraca kodu 404.');
check((await get('/sitemap-index.xml')).status === 308, 'Dawna mapa strony nie przekierowuje.');
check(!(await (await get('/polityka-prywatnosci/')).text()).includes('do uzupełnienia'), 'Polityka prywatności nie ma danych administratora (src/config/legal.ts).', warnings);
const host = new URL(expected).host;
if (new URL(origin).host === host && !host.startsWith('www.')) {
  const www = await get(`https://www.${host}/ranking/`);
  check([301, 308].includes(www.status) && www.headers.get('location') === `${expected}/ranking/`, `www.${host} nie przekierowuje na stałe na ${host}.`, warnings);
}

console.log(`Sprawdzono stron: ${paths.length}, w tym dawnych adresów: ${legacy.length}.`);
for (const w of warnings) console.log(`  ! ${w}`);
for (const p of problems) console.log(`  ✗ ${p}`);
console.log(problems.length === 0 ? `Błędów: 0, do uzupełnienia: ${warnings.length}.` : `Błędów: ${problems.length}.`);
process.exit(problems.length === 0 ? 0 : 1);
