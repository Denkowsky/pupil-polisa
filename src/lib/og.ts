import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { SITE } from '@/config/site';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

/** Paleta zgodna z src/styles/global.css (system wspólny z JasnyPortfel). */
const C = {
  bg: '#FFFFFF',
  panel: '#F7F7ED',
  tint: '#EDF2E5',
  border: '#D5E0D2',
  text: '#142820',
  muted: '#42574E',
  accent: '#0B6746',
} as const;

/* -------------------------------------------------------------------------- */
/*  Fonty                                                                      */
/* -------------------------------------------------------------------------- */

type FontWeight = 700 | 900;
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
const SANS = 'Lato, Lato Ext';
const SERIF = 'Serif, Serif Ext';
const FONT_FILES: { name: string; pkg: string; file: string; weight: FontWeight }[] = [
  ...([700, 900] as const).flatMap((weight) =>
    (['latin', 'latin-ext'] as const).map((subset) => ({
      name: subset === 'latin' ? 'Lato' : 'Lato Ext',
      pkg: '@fontsource/lato',
      file: `lato-${subset}-${weight}-normal.woff`,
      weight,
    })),
  ),
  ...(['latin', 'latin-ext'] as const).map((subset) => ({
    name: subset === 'latin' ? 'Serif' : 'Serif Ext',
    pkg: '@fontsource/merriweather',
    file: `merriweather-${subset}-900-normal.woff`,
    weight: 900 as const,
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

export interface ConditionOgData {
  kind: 'condition';
  eyebrow: string;
  title: string;
  firstYearMaxPLN: number;
  oneOffRangePLN: { min: number; max: number };
  usuallyCovered: boolean;
}

export type OgData = BreedOgData | GenericOgData | ConditionOgData;

function header(): Node {
  return el(
    'div',
    { alignItems: 'center', justifyContent: 'space-between', width: '100%' },
    el(
      'div',
      { alignItems: 'center', gap: 14 },
      el('div', { width: 40, height: 40, borderRadius: 10, background: C.accent }),
      el('div', { fontSize: 30, fontWeight: 900, color: C.text, letterSpacing: -0.5 }, SITE.shortName),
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
    el('div', { fontSize: 20, color: C.muted, fontWeight: 700 }, label),
    typeof value === 'string'
      ? el('div', { marginTop: 14, fontSize: 44, color: C.text, fontFamily: SANS, fontWeight: 900 }, value)
      : value,
    el('div', { marginTop: 10, fontSize: 18, color: C.muted }, note),
  );
}

function riskValue(score: number): Node {
  return el(
    'div',
    { marginTop: 14, alignItems: 'center', gap: 18 },
    el('div', { fontSize: 44, color: C.text, fontFamily: SANS, fontWeight: 900 }, `${score}/5`),
    el(
      'div',
      { gap: 6 },
      ...[1, 2, 3, 4, 5].map((n) =>
        el('div', { width: 26, height: 12, borderRadius: 6, background: n <= score ? C.accent : C.border }),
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
      el('div', { fontSize: 28, color: C.muted, fontWeight: 700 }, d.eyebrow),
      el('div', { marginTop: 4, fontSize: 72, fontWeight: 900, fontFamily: SERIF, color: C.text, letterSpacing: -1, lineHeight: 1.1 }, d.title),
    ),
    el(
      'div',
      { marginTop: 'auto', border: `1px solid ${C.border}`, borderRadius: 18, overflow: 'hidden', width: inner, background: C.bg },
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
      el('div', { fontSize: 28, color: C.muted, fontWeight: 700 }, d.eyebrow),
      el('div', { marginTop: 8, fontSize: 62, fontWeight: 900, fontFamily: SERIF, color: C.text, letterSpacing: -1, lineHeight: 1.15, maxWidth: 1000 }, d.title),
      el('div', { marginTop: 20, fontSize: 28, color: C.muted, maxWidth: 900, lineHeight: 1.4 }, d.subtitle),
    ),
  );
}

function conditionCard(d: ConditionOgData): Node {
  const inner = OG_WIDTH - 2 * PAD_X;
  const col = Math.floor(inner / 3);
  // Długie nazwy chorób zmniejszamy, żeby zmieściły się w dwóch liniach.
  const titleSize = d.title.length > 34 ? 54 : 66;
  return frame(
    header(),
    el(
      'div',
      { flexDirection: 'column', marginTop: 36 },
      el('div', { fontSize: 28, color: C.muted, fontWeight: 700 }, d.eyebrow),
      el('div', { marginTop: 4, fontSize: titleSize, fontWeight: 900, fontFamily: SERIF, color: C.text, letterSpacing: -1, lineHeight: 1.12, maxWidth: inner }, d.title),
    ),
    el(
      'div',
      { marginTop: 'auto', border: `1px solid ${C.border}`, borderRadius: 18, overflow: 'hidden', width: inner, background: C.bg },
      metric('Pierwszy rok leczenia', `do ${formatPLN(d.firstYearMaxPLN)}`, 'diagnostyka, zabieg i leki', col),
      metric('Leczenie jednorazowe', `${pln.format(d.oneOffRangePLN.min)}–${pln.format(d.oneOffRangePLN.max)}`, 'zł, polskie kliniki', col),
      metric('Polisa zwykle', d.usuallyCovered ? 'pokrywa' : 'wyłącza', d.usuallyCovered ? 'po karencji dla chorób' : 'sprawdź zapisy OWU', inner - 2 * col),
    ),
  );
}

export async function renderOgPng(data: OgData): Promise<Uint8Array> {
  const tree = data.kind === 'breed' ? breedCard(data) : data.kind === 'condition' ? conditionCard(data) : genericCard(data);
  // satori typuje wejście jako ReactNode; nasze węzły mają identyczny kształt { type, props }.
  const svg = await satori(tree as unknown as Parameters<typeof satori>[0], {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: await loadFonts(),
  });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: OG_WIDTH } }).render().asPng();
  return new Uint8Array(png);
}
