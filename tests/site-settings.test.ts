/** Teksty, formatowanie i kolory, które można zmienić w panelu. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'vitest';
import { COLORS } from '@/config/colors';
import { TEXT_ENTRIES, textEntry, textProblem, translator } from '@/config/texts';
import { parseInline, parseMarkdown } from '@/lib/markdown';
import { checkContrast, onlyChanged, palette, parseHex, themeVariables } from '@/lib/theme';

const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [readFileSync(join(dir, e.name), 'utf8')] : []));

test('każdy tekst domyślny przechodzi własną walidację', () => {
  for (const e of TEXT_ENTRIES) assert.equal(textProblem(e, e.default), null, e.key);
});

test('każde pole z panelu jest naprawdę użyte na stronie', () => {
  const code = sources(join(import.meta.dirname, '..', 'src')).join('\n');
  const unused = TEXT_ENTRIES.filter((e) => !code.includes(`t('${e.key}'`) && !code.includes(`t(\`${e.key.replace(/\d$/, '')}\${n}\``));
  assert.deepEqual(unused.map((e) => e.key), []);
});

test('strona podaje wartość każdego znacznika z pola', () => {
  const code = sources(join(import.meta.dirname, '..', 'src')).join('\n');
  for (const e of TEXT_ENTRIES) {
    for (const name of e.vars) assert.ok(new RegExp(`\\b${name}:`).test(code) || /gatun(ek|ki)/.test(name), `${e.key}: ${name}`);
    if (e.vars.length > 0) assert.ok(code.includes(`t('${e.key}', `) || code.includes(`t(\`${e.key.replace(/\d$/, '')}\${n}\`, `) , e.key);
  }
});

test('zmieniony tekst ma pierwszeństwo, a znaczniki dostają wartości', () => {
  const t = translator({ 'gatunek.h1': 'Polisy {gatunki}' });
  assert.equal(t('gatunek.h1', { gatunek: 'kota', gatunki: 'kotów' }), 'Polisy kotów');
  assert.equal(t('gatunek.lista', { gatunek: 'kota' }), 'Znajdź rasę kota');
});

test('walidacja: puste, za długie, wielowierszowe i z obcym znacznikiem', () => {
  const lead = textEntry('glowna.start.lead')!;
  for (const bad of ['  ', 'x'.repeat(lead.max + 1), 'a {obcy} b', 'a {} b']) assert.ok(textProblem(lead, bad), bad.slice(0, 20));
  assert.ok(textProblem(textEntry('glowna.start.h1')!, 'a\nb'));
  assert.match(textProblem(textEntry('gatunek.h1')!, '{rasa}')!, /\{gatunek\}/);
});

test('Markdown: akapity, listy i zagnieżdżone wyróżnienia', () => {
  assert.deepEqual(parseMarkdown('Pierwszy\nwiersz\n\n### Tytuł\n- a\n- **b**\n\n1. c').map((b) => b.kind), ['p', 'h3', 'ul', 'ol']);
  assert.deepEqual(parseInline('a **b [c](/d/)** 2 * 3 * 4'), [
    { kind: 'text', text: 'a ' },
    { kind: 'strong', children: [{ kind: 'text', text: 'b ' }, { kind: 'link', href: '/d/', children: [{ kind: 'text', text: 'c' }] }] },
    { kind: 'text', text: ' 2 * 3 * 4' },
  ]);
});

test('Markdown: niebezpieczne adresy zostają zwykłym tekstem', () => {
  for (const href of ['javascript:alert(1)', 'data:text/html,x', '//zla.test', '/\\zla.test', 'http://example.test']) assert.ok(parseInline(`[x](${href})`).every((n) => n.kind === 'text'), href);
});

test('kolory: zapis HEX, tylko różnice i odcienie przycisku', () => {
  assert.equal(parseHex(' ABC '), '#aabbcc');
  for (const bad of ['', '#12', 'red', '#1234567', '#ggg']) assert.equal(parseHex(bad), null, bad);
  assert.deepEqual(onlyChanged(palette({ rudy: '#ffcc00', szary: COLORS.szary.hex })), { rudy: '#ffcc00' });
  assert.deepEqual(Object.keys(themeVariables({ rudy: '#ffcc00' })), ['--color-rudy', '--color-rudy-hover', '--color-rudy-active']);
  assert.deepEqual(themeVariables({}), {});
});

test('paleta z brandbooka przechodzi wszystkie testy kontrastu, a zła nie', () => {
  assert.ok(checkContrast(palette({})).every((c) => c.ok));
  assert.equal(checkContrast(palette({ atrament: '#cccccc' })).filter((c) => !c.ok).length, 3);
});
