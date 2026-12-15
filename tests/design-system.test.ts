/** Tokeny, kontrast i logo zgodne z brandbookiem. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'vitest';
import { COLORS, TEXT_PAIRS, hexOf } from '@/config/colors';
import { contrastRatio } from '@/lib/contrast';

const read = (path: string) => readFileSync(join(import.meta.dirname, '..', path), 'utf8');

test('kolory w kodzie są równe tokenom CSS', () => {
  const css = read('src/app/globals.css');
  for (const [token, { hex }] of Object.entries(COLORS)) assert.match(css, new RegExp(`--color-${token}: ${hex};`), token);
});

test('kontrast zgadza się z tabelą w brandbooku', () => {
  const ratio = (a: string, b: string) => contrastRatio(a, b).toFixed(1);
  assert.equal(ratio(COLORS.szary.hex, COLORS.mleko.hex), '9.8');
  assert.equal(ratio(COLORS.atrament.hex, COLORS.mleko.hex), '14.5');
  assert.equal(ratio(COLORS.atrament.hex, COLORS.rudy.hex), '5.7');
  assert.equal(ratio('#ffffff', COLORS.czerwien.hex), '6.5');
});

test('każda para tekst/tło spełnia WCAG AA', () => {
  for (const { label, text, background, min } of TEXT_PAIRS) {
    const ratio = contrastRatio(hexOf(text), hexOf(background));
    assert.ok(ratio >= min, `${label}: ${ratio.toFixed(2)} < ${min}`);
  }
});

test('ramka pola odcina się od tła co najmniej 3:1', () => {
  for (const background of [COLORS.mleko.hex, COLORS.mgla.hex, '#ffffff']) assert.ok(contrastRatio(COLORS.ramka.hex, background) >= 3);
});

test('pliki logo używają wyłącznie kolorów z brandbooka i nie zależą od fontu', () => {
  const allowed = new Set(['#2F4356', '#E08A3C', '#FBFAF8', '#1D2731', '#FFFFFF']);
  for (const name of ['logo-poziome', 'logo-negatyw', 'logo-mono-czarne', 'logo-mono-biale', 'znak', 'znak-plakietka', 'napis', 'napis-negatyw']) {
    const svg = read(`public/brand/${name}.svg`);
    assert.ok(!svg.includes('<text'), name);
    for (const color of svg.match(/#[0-9A-F]{6}/gi) ?? []) assert.ok(allowed.has(color), `${name}: ${color}`);
  }
});
