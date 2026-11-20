import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { SITE } from '@/config/site';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const C = {
  bg: '#FFFFFF',
  panel: '#F8FAFC',
  border: '#E2E8F0',
  text: '#0F172A',
  muted: '#64748B',
  faint: '#CBD5E1',
  accent: '#0F766E',
} as const;

/* -------------------------------------------------------------------------- */
/*  Fonty                                                                      */
/* -------------------------------------------------------------------------- */

type FontWeight = 500 | 600 | 700;
interface SatoriFont {
  name: string;
  data: Buffer;
  weight: FontWeight;
  style: 'normal';
}

/**
 * Satori nie obsługuje WOFF2 — używamy statycznych plików WOFF z @fontsource.
 * Podzbiory latin i latin-ext (ą, ę, ł, ś, ż…) muszą mieć RÓŻNE nazwy rodzin i być podane
 * jako lista fallbacków w font-family; przy tej samej nazwie satori bierze tylko pierwszy plik.
 */
const SANS = 'Jakarta, Jakarta Ext';
const MONO = 'Mono, Mono Ext';
const FONT_FILES: { name: string; pkg: string; file: string; weight: FontWeight }[] = [
  ...([600, 700] as const).flatMap((weight) =>
    (['latin', 'latin-ext'] as const).map((subset) => ({
      name: subset === 'latin' ? 'Jakarta' : 'Jakarta Ext',
      pkg: '@fontsource/plus-jakarta-sans',
      file: `plus-jakarta-sans-${subset}-${weight}-normal.woff`,
      weight,
    })),
  ),
  ...(['latin', 'latin-ext'] as const).map((subset) => ({
    name: subset === 'latin' ? 'Mono' : 'Mono Ext',
    pkg: '@fontsource/jetbrains-mono',
    file: `jetbrains-mono-${subset}-500-normal.woff`,
    weight: 500 as const,
  })),
];

let fontsPromise: Promise<SatoriFont[]> | undefined;

/** Ładowane raz na build i współdzielone przez wszystkie obrazy. */
function loadFonts(): Promise<SatoriFont[]> {
  fontsPromise ??= Promise.all(
    FONT_FILES.map(async (f) => ({
      name: f.name,
      weight: f.weight,
      style: 'normal' as const,
      data: await readFile(join(process.cwd(), 'node_modules', f.pkg, 'files', f.file)),
    })),
  );
  return fontsPromise;
}

/* -------------------------------------------------------------------------- */
/*  Mini-JSX bez Reacta: satori przyjmuje obiekty { type, props }              */
/* -------------------------------------------------------------------------- */

type Style = Record<string, string | number>;
interface Node {
  type: string;
  props: { style?: Style; children?: Child | Child[]; [key: string]: unknown };
}
type Child = Node | string | null | false;

function el(type: string, style: Style, ...children: Child[]): Node {
  return { type, props: { style: { display: 'flex', ...style }, children: children.filter(Boolean) } };
}

const pln = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 });
const formatPLN = (n: number) => `${pln.format(n)} zł`;

/* -------------------------------------------------------------------------- */
/*  Szablony                                                                   */
/* -------------------------------------------------------------------------- */

export interface BreedOgData {
  kind: 'breed';
  eyebrow: string;
  title: string;
  riskScore: number;
  riskLabel: string;
  maxTreatmentCostPLN: number;
  maxTreatmentCondition: string;
  premiumRangePLN: { min: number; max: number };
}

export interface GenericOgData {
  kind: 'generic';
  eyebrow: string;
  title: string;
  subtitle: string;
}

export type OgData = BreedOgData | GenericOgData;

function header(): Node {
  return el(
    'div',
    { alignItems: 'center', justifyContent: 'space-between', width: '100%' },
    el(
      'div',
      { alignItems: 'center', gap: 14 },
      el('div', { width: 36, height: 36, borderRadius: 8, background: C.accent }),
      el('div', { fontSize: 26, fontWeight: 600, color: C.text }, SITE.name),
    ),
  );
}

function metric(label: string, value: Node | string, note: string, width: number): Node {
  return el(
    'div',
    {
      flexDirection: 'column',
      width,
      padding: '24px 28px',
      background: C.bg,
      borderRight: `1px solid ${C.border}`,
    },
    el('div', { fontSize: 20, color: C.muted, fontWeight: 600 }, label),
    typeof value === 'string'
      ? el('div', { marginTop: 14, fontSize: 44, color: C.text, fontFamily: MONO }, value)
      : value,
    el('div', { marginTop: 10, fontSize: 18, color: C.muted }, note),
  );
}

function riskValue(score: number): Node {
  return el(
    'div',
    { marginTop: 14, alignItems: 'center', gap: 18 },
    el('div', { fontSize: 44, color: C.text, fontFamily: MONO }, `${score}/5`),
    el(
      'div',
      { gap: 6 },
      ...[1, 2, 3, 4, 5].map((n) =>
        el('div', { width: 26, height: 12, borderRadius: 2, background: n <= score ? C.text : C.border }),
      ),
    ),
  );
}

const PAD_X = 72;

/** Kontener: treść w kolumnie flex:1 + pasek akcentu jako zwykły (nie absolutny) element na dole. */
function frame(...content: Child[]): Node {
  return el(
    'div',
    { flexDirection: 'column', width: OG_WIDTH, height: OG_HEIGHT, background: C.panel, fontFamily: SANS },
    el('div', { flexDirection: 'column', flexGrow: 1, padding: `52px ${PAD_X}px 48px` }, ...content),
    el('div', { width: OG_WIDTH, height: 10, background: C.accent }),
  );
}

function breedCard(d: BreedOgData): Node {
  const inner = OG_WIDTH - 2 * PAD_X;
  const col = Math.floor(inner / 3);
  return frame(
    header(),
    el(
      'div',
      { flexDirection: 'column', marginTop: 44 },
      el('div', { fontSize: 28, color: C.muted, fontWeight: 600 }, d.eyebrow),
      el('div', { marginTop: 4, fontSize: 76, fontWeight: 700, color: C.text, letterSpacing: -2, lineHeight: 1.05 }, d.title),
    ),
    el(
      'div',
      { marginTop: 'auto', border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden', width: inner },
      metric('Ryzyko weterynaryjne', riskValue(d.riskScore), d.riskLabel, col),
      metric('Max koszt leczenia', formatPLN(d.maxTreatmentCostPLN), d.maxTreatmentCondition, col),
      metric(
        'Koszt polisy',
        `${pln.format(d.premiumRangePLN.min)}–${pln.format(d.premiumRangePLN.max)}`,
        'zł miesięcznie, orientacyjnie',
        inner - 2 * col,
      ),
    ),
  );
}

function genericCard(d: GenericOgData): Node {
  return frame(
    header(),
    el(
      'div',
      { flexDirection: 'column', marginTop: 'auto' },
      el('div', { fontSize: 28, color: C.muted, fontWeight: 600 }, d.eyebrow),
      el('div', { marginTop: 8, fontSize: 68, fontWeight: 700, color: C.text, letterSpacing: -2, lineHeight: 1.08, maxWidth: 1000 }, d.title),
      el('div', { marginTop: 20, fontSize: 28, color: C.muted, maxWidth: 900, lineHeight: 1.4 }, d.subtitle),
    ),
  );
}

export async function renderOgPng(data: OgData): Promise<Uint8Array> {
  const tree = data.kind === 'breed' ? breedCard(data) : genericCard(data);
  // satori typuje wejście jako ReactNode; nasze węzły mają identyczny kształt { type, props }.
  const svg = await satori(tree as unknown as Parameters<typeof satori>[0], {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: await loadFonts(),
  });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: OG_WIDTH } }).render().asPng();
  return new Uint8Array(png);
}
