/** Zdjęcia ras: manifest źródeł i pliki w src/assets/breeds/. */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '..');
const breedsDir = join(root, 'src', 'content', 'breeds');
const assetsDir = join(root, 'src', 'assets', 'breeds');
const breeds = readdirSync(breedsDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(breedsDir, f), 'utf8')) as { slug: string; photo?: { license: string; credit: string } });
const manifest = JSON.parse(readFileSync(join(root, 'scripts', 'breed-photos.manifest.json'), 'utf8')) as {
  slug: string;
  license: string;
  width: number;
  credit: string;
  alt: string;
}[];

/** Wymiary JPEG z nagłówka SOF (bez zależności). */
function jpegSize(buf: Buffer): { width: number; height: number } | null {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) {
      i++;
      continue;
    }
    const marker = buf[i + 1]!;
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  return null;
}

const COMMERCIAL_OK = /^(CC0|Public domain|CC BY(-SA)? [0-9.]+)$/;

test('manifest zdjęć obejmuje wszystkie rasy, z licencją komercyjną i źródłem >= 800 px', () => {
  const slugs = new Set(manifest.map((m) => m.slug));
  for (const b of breeds) assert.ok(slugs.has(b.slug), `Brak zdjęcia w manifeście dla "${b.slug}"`);
  for (const m of manifest) {
    assert.match(m.license, COMMERCIAL_OK, `${m.slug}: licencja "${m.license}" nie jest na liście dozwolonych`);
    assert.ok(m.width >= 800, `${m.slug}: źródło ma tylko ${m.width}px`);
    assert.ok(m.alt.length >= 10 && m.credit.length >= 2, `${m.slug}: brak alt lub autora`);
  }
});

test('każda rasa z metadanymi zdjęcia ma poprawny plik JPEG (> 15 KB, szerokość >= 600 px)', () => {
  for (const b of breeds.filter((b) => b.photo)) {
    const file = join(assetsDir, `${b.slug}.jpg`);
    assert.ok(existsSync(file), `Brak pliku src/assets/breeds/${b.slug}.jpg`);
    const buf = readFileSync(file);
    assert.ok(statSync(file).size > 15 * 1024, `${b.slug}.jpg ma tylko ${statSync(file).size} B`);
    const size = jpegSize(buf);
    assert.ok(size, `${b.slug}.jpg nie jest poprawnym plikiem JPEG`);
    assert.ok(size.width >= 600, `${b.slug}.jpg ma szerokość ${size.width}px`);
  }
});

test('każdy plik zdjęcia należy do istniejącej rasy i ma metadane licencji', () => {
  if (!existsSync(assetsDir)) return;
  const bySlug = new Map(breeds.map((b) => [b.slug, b]));
  for (const f of readdirSync(assetsDir).filter((f) => f.endsWith('.jpg'))) {
    const slug = f.replace(/\.jpg$/, '');
    assert.ok(bySlug.has(slug), `Zdjęcie ${f} nie odpowiada żadnej rasie`);
    assert.ok(bySlug.get(slug)!.photo, `Zdjęcie ${f} nie ma metadanych licencji w pliku rasy (uruchom scripts/fetch-breed-photos.mjs)`);
  }
});
