import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { SITE } from '@/config/site';
import { CAT, DOG, markSvg, petSvg } from '@/components/icons/petPaths';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

/** Paleta zgodna z src/styles/global.css (Warm Editorial Insurtech). */
const C = {
  bg: '#FFFFFF',
  panel: '#FAF8F5',
  sand: '#F2EFE9',
  tint: '#F0FDF4',
  tintStrong: '#DCFCE7',
  border: '#E7E5E4',
  text: '#1C1917',
  muted: '#57534E',
  accent: '#166534',
  amber: '#B45309',
  amberSoft: '#FFFBEB',
  amberTint: '#FEF3C7',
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

const dataUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

function img(src: string, width: number, height: number): Node {
  return { type: 'img', props: { src, width, height, style: { width, height } } };
}

/** Portret gatunku: głowa psa lub kota w tonowanym kole (jak wariant „portrait” w PetArtwork). */
function portrait(species: 'dog' | 'cat', size: number): Node {
  const dog = species === 'dog';
  return el(
    'div',
    {
      width: size,
      height: size,
      borderRadius: size,
      alignItems: 'center',
      justifyContent: 'center',
      background: dog ? C.tint : C.amberSoft,
      border: `2px solid ${dog ? C.tintStrong : C.amberTint}`,
    },
    img(dataUri(petSvg(dog ? DOG : CAT, { size: Math.round(size * 0.66), stroke: C.text, strokeWidth: 1.2 })), Math.round(size * 0.66), Math.round(size * 0.66)),
  );
}

const pln = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 });
const formatPLN = (n: number) => `${pln.format(n)} zł`;

/* -------------------------------------------------------------------------- */
/*  Szablony                                                                   */
/* -------------------------------------------------------------------------- */

export interface BreedOgData {
  kind: 'breed';
  species: 'dog' | 'cat';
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
  species: 'dog' | 'cat' | 'both';
  eyebrow: string;
  title: string;
  firstYearMaxPLN: number;
  oneOffRangePLN: { min: number; max: number };
  usuallyCovered: boolean;
}

export interface InsurerOgData {
  kind: 'insurer';
  eyebrow: string;
  title: string;
  subtitle: string;
  premiumFromPLN?: number;
  sumMaxPLN: number;
  deductible: string;
}

export interface CompareOgData {
  kind: 'compare';
  eyebrow: string;
  a: { name: string; sub: string; wins: number };
  b: { name: string; sub: string; wins: number };
}

export type OgData = BreedOgData | GenericOgData | ConditionOgData | InsurerOgData | CompareOgData;

function header(): Node {
  return el(
    'div',
    { alignItems: 'center', justifyContent: 'space-between', width: '100%' },
    el(
      'div',
      { alignItems: 'center', gap: 14 },
      img(dataUri(markSvg({ size: 44, bg: C.accent, fg: '#FFFFFF' })), 44, 44),
      el('div', { fontSize: 30, fontWeight: 900, color: C.text, letterSpacing: -0.5 }, SITE.shortName),
    ),
  );
}

function metric(label: string, value: Node | string, note: string, width: number, valueColor: string = C.text): Node {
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
      ? el('div', { marginTop: 14, fontSize: 44, color: valueColor, fontFamily: SANS, fontWeight: 900 }, value)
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
        el('div', { width: 26, height: 12, borderRadius: 6, background: n <= score ? C.amber : C.border }),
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
      { marginTop: 36, alignItems: 'center', justifyContent: 'space-between', width: inner },
      el(
        'div',
        { flexDirection: 'column', maxWidth: inner - 190 },
        el('div', { fontSize: 28, color: C.muted, fontWeight: 700 }, d.eyebrow),
        el('div', { marginTop: 4, fontSize: d.title.length > 26 ? 58 : 72, fontWeight: 900, fontFamily: SERIF, color: C.text, letterSpacing: -1, lineHeight: 1.1 }, d.title),
      ),
      portrait(d.species, 150),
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
      { marginTop: 32, alignItems: 'center', justifyContent: 'space-between', width: inner },
      el(
        'div',
        { flexDirection: 'column', maxWidth: inner - (d.species === 'both' ? 250 : 160) },
        el('div', { fontSize: 28, color: C.muted, fontWeight: 700 }, d.eyebrow),
        el('div', { marginTop: 4, fontSize: titleSize, fontWeight: 900, fontFamily: SERIF, color: C.text, letterSpacing: -1, lineHeight: 1.12 }, d.title),
      ),
      d.species === 'both'
        ? el('div', { gap: 0 }, portrait('dog', 130), el('div', { marginLeft: -24, display: 'flex' }, portrait('cat', 130)))
        : portrait(d.species, 130),
    ),
    el(
      'div',
      { marginTop: 'auto', border: `1px solid ${C.border}`, borderRadius: 18, overflow: 'hidden', width: inner, background: C.bg },
      metric('Pierwszy rok leczenia', `do ${formatPLN(d.firstYearMaxPLN)}`, 'diagnostyka, zabieg i leki', col),
      metric('Leczenie jednorazowe', `${pln.format(d.oneOffRangePLN.min)}–${pln.format(d.oneOffRangePLN.max)}`, 'zł, polskie kliniki', col),
      metric('Polisa zwykle', d.usuallyCovered ? 'pokrywa' : 'wyłącza', d.usuallyCovered ? 'po karencji dla chorób' : 'sprawdź zapisy OWU', inner - 2 * col, d.usuallyCovered ? C.accent : C.amber),
    ),
  );
}

function insurerCard(d: InsurerOgData): Node {
  const inner = OG_WIDTH - 2 * PAD_X;
  const col = Math.floor(inner / 3);
  return frame(
    header(),
    el(
      'div',
      { flexDirection: 'column', marginTop: 40, maxWidth: inner },
      el('div', { fontSize: 28, color: C.muted, fontWeight: 700 }, d.eyebrow),
      el('div', { marginTop: 4, fontSize: d.title.length > 26 ? 58 : 72, fontWeight: 900, fontFamily: SERIF, color: C.text, letterSpacing: -1, lineHeight: 1.1 }, d.title),
      el('div', { marginTop: 10, fontSize: 24, color: C.muted }, d.subtitle),
    ),
    el(
      'div',
      { marginTop: 'auto', border: `1px solid ${C.border}`, borderRadius: 18, overflow: 'hidden', width: inner, background: C.bg },
      metric('Składka od', d.premiumFromPLN !== undefined ? formatPLN(d.premiumFromPLN) : 'brak danych', 'miesięcznie', col),
      metric('Suma ubezpieczenia', `do ${formatPLN(d.sumMaxPLN)}`, 'rocznie / na okres umowy', col),
      metric('Udział własny', d.deductible, 'przy każdej szkodzie', inner - 2 * col, C.accent),
    ),
  );
}

function compareCard(d: CompareOgData): Node {
  const inner = OG_WIDTH - 2 * PAD_X;
  const side = (s: CompareOgData['a']) =>
    el(
      'div',
      { flexDirection: 'column', width: (inner - 120) / 2, padding: '28px 30px', background: C.bg, border: `1px solid ${C.border}`, borderRadius: 18 },
      el('div', { fontSize: s.name.length > 20 ? 40 : 50, fontWeight: 900, fontFamily: SERIF, color: C.text, lineHeight: 1.1 }, s.name),
      el('div', { marginTop: 10, fontSize: 20, color: C.muted }, s.sub),
      el(
        'div',
        { marginTop: 22, alignItems: 'baseline', gap: 12 },
        el('div', { fontSize: 48, fontWeight: 900, color: C.accent }, String(s.wins)),
        el('div', { fontSize: 20, color: C.muted, fontWeight: 700 }, 'lepszych parametrów'),
      ),
    );
  return frame(
    header(),
    el('div', { marginTop: 36, fontSize: 28, color: C.muted, fontWeight: 700 }, d.eyebrow),
    el(
      'div',
      { marginTop: 'auto', alignItems: 'center', justifyContent: 'space-between', width: inner },
      side(d.a),
      el('div', { width: 120, justifyContent: 'center', fontSize: 40, fontWeight: 900, color: C.amber }, 'vs'),
      side(d.b),
    ),
  );
}

export async function renderOgPng(data: OgData): Promise<Uint8Array> {
  const tree =
    data.kind === 'breed'
      ? breedCard(data)
      : data.kind === 'condition'
        ? conditionCard(data)
        : data.kind === 'insurer'
          ? insurerCard(data)
          : data.kind === 'compare'
            ? compareCard(data)
            : genericCard(data);
  // satori typuje wejście jako ReactNode; nasze węzły mają identyczny kształt { type, props }.
  const svg = await satori(tree as unknown as Parameters<typeof satori>[0], {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: await loadFonts(),
  });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: OG_WIDTH } }).render().asPng();
  return new Uint8Array(png);
}
