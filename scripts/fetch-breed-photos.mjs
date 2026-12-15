#!/usr/bin/env node
/**
 * Pobiera zdjęcia ras z Wikimedia Commons do public/images/rasy/[slug].jpg
 * i zapisuje metadane licencji w polu `photo` plików src/content/breeds/[slug].json.
 *
 * Lista plików, licencji, podpisów i kadrowania: scripts/breed-photos.manifest.json
 * (wybrane ręcznie: licencje CC0 / domena publiczna / CC BY / CC BY-SA, szerokość źródła >= 800 px).
 *
 * Użycie:
 *   node scripts/fetch-breed-photos.mjs            # pobiera brakujące
 *   node scripts/fetch-breed-photos.mjs --force    # pobiera wszystkie od nowa
 *   node scripts/fetch-breed-photos.mjs beagle     # tylko wskazane rasy
 *   node scripts/fetch-breed-photos.mjs --normalize # przeskaluj lokalne pliki do 1600 px, bez pobierania
 *
 * Wymaga Node 18+ (wbudowany fetch) i sharp. Zgodnie z zasadami Wikimedia wysyła własny User-Agent,
 * pobiera pliki sekwencyjnie z przerwą i ponawia zapytania przy limicie 429.
 * Za proxy (np. w CI): NODE_USE_ENV_PROXY=1 node scripts/fetch-breed-photos.mjs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'public', 'images', 'rasy');
const BREEDS_DIR = join(ROOT, 'src', 'content', 'breeds');
const MANIFEST = JSON.parse(readFileSync(join(ROOT, 'scripts', 'breed-photos.manifest.json'), 'utf8'));

/** Szerokość zapisywanego pliku: wystarcza na Retina przy karcie 400 px i hero 640 px; Astro generuje z niego mniejsze warianty. */
const STORE_WIDTH = 1600;
/** Standardowy rozmiar miniatury Commons (niestandardowe szerokości są limitowane kodem 429). */
const COMMONS_BUCKET = 1920;
const MIN_WIDTH = 600;
const MIN_BYTES = 15 * 1024;
const USER_AGENT = 'UbezpieczalniaZwierzakowBot/1.0 (https://pupil-polisa.pages.dev; zdjecia ras z licencja CC)';

const args = process.argv.slice(2);
const force = args.includes('--force');
/** Tylko przeskalowanie i ponowna kompresja plików już obecnych lokalnie (bez sieci). */
const normalizeOnly = args.includes('--normalize');
const only = new Set(args.filter((a) => !a.startsWith('--')));

/** Odczytuje wymiary JPEG z nagłówka SOF bez zewnętrznych bibliotek. */
export function jpegSize(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  return null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchWithRetry(url, attempts = 5) {
  for (let i = 0; i < attempts; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, redirect: 'follow' });
    if (res.status !== 429 && res.status < 500) return res;
    const retryAfter = Number(res.headers.get('retry-after')) || 0;
    const wait = Math.max(retryAfter * 1000, 4000 * 2 ** i);
    console.log(`    ${res.status}, ponowienie za ${Math.round(wait / 1000)} s`);
    await sleep(wait);
  }
  throw new Error(`limit zapytań Wikimedia nie ustąpił po ${attempts} próbach`);
}

/** Obrót wg EXIF, maks. 1600 px szerokości, JPEG mozjpeg q84, bez metadanych EXIF/GPS. */
function normalize(input) {
  return sharp(input).rotate().resize({ width: STORE_WIDTH, withoutEnlargement: true }).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
}

async function download(entry) {
  // Pliki węższe niż standardowa miniatura pobieramy w oryginale, szersze w rozmiarze 1920 px.
  const widthParam = entry.width > COMMONS_BUCKET ? `&width=${COMMONS_BUCKET}` : '';
  const url = `https://commons.wikimedia.org/w/index.php?title=Special:FilePath/${encodeURIComponent(entry.commonsFile)}${widthParam}`;
  const res = await fetchWithRetry(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} dla ${entry.commonsFile}`);
  const raw = Buffer.from(await res.arrayBuffer());
  const buf = await normalize(raw);
  const size = jpegSize(buf);
  if (!size) throw new Error(`To nie jest poprawny plik JPEG: ${entry.commonsFile}`);
  if (size.width < MIN_WIDTH) throw new Error(`Za mała szerokość (${size.width}px): ${entry.commonsFile}`);
  if (buf.length < MIN_BYTES) throw new Error(`Podejrzanie mały plik (${buf.length} B): ${entry.commonsFile}`);
  writeFileSync(join(OUT_DIR, `${entry.slug}.jpg`), buf);
  return size;
}

function writePhotoMeta(entry) {
  const p = join(BREEDS_DIR, `${entry.slug}.json`);
  const data = JSON.parse(readFileSync(p, 'utf8'));
  data.photo = {
    alt: entry.alt,
    credit: entry.credit,
    license: entry.license,
    ...(entry.licenseUrl ? { licenseUrl: entry.licenseUrl } : {}),
    sourceUrl: entry.sourceUrl,
    objectPosition: entry.objectPosition,
  };
  // `photo` tuż przed `seo`, żeby pliki zostały czytelne.
  const ordered = {};
  for (const [k, v] of Object.entries(data)) {
    if (k === 'photo') continue;
    if (k === 'seo') ordered.photo = data.photo;
    ordered[k] = v;
  }
  if (!('photo' in ordered)) ordered.photo = data.photo;
  writeFileSync(p, JSON.stringify(ordered, null, 2) + '\n');
}

mkdirSync(OUT_DIR, { recursive: true });
let ok = 0;
const failed = [];
for (const entry of MANIFEST) {
  if (only.size && !only.has(entry.slug)) continue;
  const target = join(OUT_DIR, `${entry.slug}.jpg`);
  try {
    if (normalizeOnly) {
      if (!existsSync(target)) throw new Error('brak pliku lokalnie');
      const buf = await normalize(readFileSync(target));
      writeFileSync(target, buf);
      const size = jpegSize(buf);
      console.log(`OK  ${entry.slug} ${size.width}×${size.height} ${Math.round(buf.length / 1024)} KB`);
    } else if (force || !existsSync(target)) {
      const size = await download(entry);
      console.log(`OK  ${entry.slug} ${size.width}×${size.height}`);
      await sleep(1500);
    } else {
      console.log(`--  ${entry.slug} (już jest)`);
    }
    writePhotoMeta(entry);
    ok++;
  } catch (err) {
    failed.push(entry.slug);
    console.error(`ERR ${entry.slug}: ${err.message}`);
  }
}
console.log(`\nGotowe: ${ok}/${only.size || MANIFEST.length}.`);
if (failed.length) {
  console.error(`Nie udało się: ${failed.join(', ')}`);
  process.exit(1);
}
