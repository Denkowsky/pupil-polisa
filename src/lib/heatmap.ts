import { z } from 'zod';
import { publicPath } from '@/lib/click-tracking';

export const HEATMAP_RANGES = [7, 30, 60] as const;
export type HeatmapRange = (typeof HEATMAP_RANGES)[number];
export type Viewport = 'desktop' | 'mobile';
/** Szerokość podglądu strony w panelu. */
export const VIEWPORT_WIDTH: Record<Viewport, number> = { desktop: 1280, mobile: 390 };
export const VIEWPORT_LABEL: Record<Viewport, string> = { desktop: 'Komputer', mobile: 'Telefon' };
export const viewportOf = (width: number): Viewport => (width < 768 ? 'mobile' : 'desktop');

export const THRESHOLDS = [25, 50, 75, 100] as const;
export type Threshold = (typeof THRESHOLDS)[number];
export const CLICKS_MAX = 60;

export const heatmapInput = z.object({
  path: z.string().max(170).transform((value, context) => publicPath(value) ?? (context.addIssue({ code: 'custom', message: 'path' }), z.NEVER)),
  viewport: z.enum(['desktop', 'mobile']),
  clicks: z.array(z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100), element: z.string().min(1).max(80).regex(/^[\p{L}\d ".:…-]+$/u), interactive: z.boolean(), rage: z.boolean() })).max(CLICKS_MAX),
  /** Nowa odsłona, a nie dalszy ciąg poprzedniej wysyłki. */
  view: z.boolean(),
  reached: z.array(z.union([z.literal(25), z.literal(50), z.literal(75), z.literal(100)])).max(4).transform((values) => [...new Set(values)]),
});
export type HeatmapInput = z.input<typeof heatmapInput>;

export interface HeatmapPage {
  path: string;
  title: string;
  clicks: number;
  views: number;
}
export interface ElementRow {
  element: string;
  clicks: number;
  interactive: boolean;
  rage: number;
}
export interface HeatmapReport {
  path: string;
  clicks: number;
  views: number;
  points: { x: number; y: number; count: number }[];
  top: ElementRow[];
  /** Kliknięcia w miejsca, które nic nie robią, oraz szybkie serie kliknięć. */
  problems: ElementRow[];
  reached: { threshold: Threshold; count: number; percent: number }[];
}

const ROLE: Record<string, string> = { a: 'link', button: 'przycisk', summary: 'rozwijany', label: 'etykieta', input: 'pole', select: 'lista', textarea: 'pole', img: 'obraz' };
/**
 * Nazwa klikniętego elementu. Podajemy tylko tekst linków i przycisków, które są częścią strony.
 * Z pól formularza zapisujemy sam rodzaj, nigdy treść ani wybraną wartość.
 */
export function elementLabel(tag: string, text: string, heading = false): string {
  const name = ROLE[tag] ?? (heading ? 'nagłówek' : /^(p|li|dd|dt|td|th|span|strong)$/.test(tag) ? 'tekst' : 'tło');
  if (!['link', 'przycisk', 'rozwijany', 'nagłówek'].includes(name)) return name;
  const clean = text.replace(/[^\p{L}\d .…-]/gu, ' ').replace(/\d{5,}/g, '…').replace(/\s+/g, ' ').trim();
  return clean ? `${name}: "${clean.length > 50 ? `${clean.slice(0, 49).trimEnd()}…` : clean}"` : name;
}

interface Press { time: number; x: number; y: number }
/** Trzecie kliknięcie w tym samym miejscu w ciągu sekundy oznacza, że ktoś się zdenerwował. */
export const isRage = (previous: readonly Press[], press: Press): boolean => previous.filter((p) => press.time - p.time <= 1000 && Math.hypot(p.x - press.x, p.y - press.y) <= 30).length >= 2;

/** Progi, które odsłonięta część strony właśnie przekroczyła. Pół procenta zapasu na zaokrąglenia wysokości. */
export const newThresholds = (seenPercent: number, reached: ReadonlySet<number>): Threshold[] => THRESHOLDS.filter((t) => seenPercent >= t - 0.5 && !reached.has(t));
