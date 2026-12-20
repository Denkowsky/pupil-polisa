/** Układ ma zmieścić się na 320 px także przy powiększonych odstępach liter (WCAG 1.4.12). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'vitest';

const read = (path: string) => readFileSync(join(import.meta.dirname, '..', path), 'utf8');

test('długie słowa mogą zmniejszyć minimalną szerokość układu', () => {
  const css = read('src/app/globals.css');
  assert.match(css, /overflow-wrap:\s*anywhere/);
});

test('cena nie wymusza jednego wiersza, który wychodzi poza kartę', () => {
  const css = read('src/app/globals.css');
  const cena = css.match(/\.cena\s*\{[^}]+\}/)?.[0] ?? '';
  assert.ok(cena.length > 0, 'brak reguły .cena');
  assert.doesNotMatch(cena, /whitespace-nowrap/);
});

test('tabela oceny zakresu składa się na wąskim ekranie', () => {
  const source = read('src/components/ranking/scoring-method.tsx');
  assert.match(source, /StackTable/);
});

test('tabela kosztów choroby składa się na wąskim ekranie', () => {
  const source = read('src/app/(serwis)/choroby/[slug]/page.tsx');
  assert.match(source, /StackTable/);
  assert.doesNotMatch(source, /whitespace-nowrap/);
});

test('karta porównania nie blokuje zwężenia kolumny z wynikiem', () => {
  const source = read('src/app/(serwis)/porownanie/[pair]/page.tsx');
  assert.match(source, /min-w-0/);
  assert.doesNotMatch(source, /shrink-0 text-right/);
});
