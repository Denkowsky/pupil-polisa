import { COLORS } from '@/config/colors';
import { contrastRatio } from '@/lib/contrast';

/** Kolory strony, które Administrator może zmienić w panelu. Domyślne pochodzą z brandbooka. */
export const THEME_COLORS = [
  { id: 'rudy', group: 'Akcenty', label: 'Kolor akcji' },
  { id: 'szary', group: 'Akcenty', label: 'Kolor marki' },
  { id: 'srebro', group: 'Akcenty', label: 'Odznaki' },
  { id: 'mleko', group: 'Tła', label: 'Tło strony' },
  { id: 'mgla', group: 'Tła', label: 'Tło co drugiej sekcji' },
  { id: 'morela', group: 'Tła', label: 'Tło porad' },
  { id: 'atrament', group: 'Tekst i linie', label: 'Tekst główny' },
  { id: 'lupek', group: 'Tekst i linie', label: 'Tekst drugorzędny' },
  { id: 'linia', group: 'Tekst i linie', label: 'Linie i ramki' },
] as const satisfies readonly { id: keyof typeof COLORS; group: string; label: string }[];
export type ThemeColor = (typeof THEME_COLORS)[number]['id'];
/** Tylko kolory inne niż domyślne. */
export type Theme = Partial<Record<ThemeColor, string>>;
export type Palette = Record<ThemeColor, string>;

export const HEX = /^#[0-9a-f]{6}$/;
/** „#ABC” i „aabbcc” zamienia na „#aabbcc”; zły zapis zwraca `null`. */
export function parseHex(input: string): string | null {
  const raw = input.trim().toLowerCase().replace(/^#?/, '#');
  const hex = /^#[0-9a-f]{3}$/.test(raw) ? `#${[...raw.slice(1)].map((c) => c + c).join('')}` : raw;
  return HEX.test(hex) ? hex : null;
}
export const defaultColor = (id: ThemeColor): string => COLORS[id].hex;
export const palette = (theme: Theme): Palette => Object.fromEntries(THEME_COLORS.map(({ id }) => [id, theme[id] ?? defaultColor(id)])) as Palette;
export const onlyChanged = (p: Palette): Theme => Object.fromEntries(Object.entries(p).filter(([id, hex]) => hex !== defaultColor(id as ThemeColor)));

const CHECKS: { label: string; text: ThemeColor | 'white'; background: ThemeColor | 'white' }[] = [
  { label: 'Tekst główny na tle strony', text: 'atrament', background: 'mleko' },
  { label: 'Tekst drugorzędny na tle sekcji', text: 'lupek', background: 'mgla' },
  { label: 'Tekst na przycisku akcji', text: 'atrament', background: 'rudy' },
  { label: 'Linki na kartach', text: 'szary', background: 'white' },
  { label: 'Tekst na odznakach', text: 'szary', background: 'srebro' },
  { label: 'Tekst na tle porad', text: 'atrament', background: 'morela' },
  { label: 'Biały tekst w nagłówku i stopce', text: 'white', background: 'szary' },
];
export const MIN_CONTRAST = 4.5;
export function checkContrast(p: Palette): { label: string; ratio: number; ok: boolean }[] {
  const hex = (id: ThemeColor | 'white') => (id === 'white' ? '#ffffff' : p[id]);
  return CHECKS.map(({ label, text, background }) => {
    const ratio = contrastRatio(hex(text), hex(background));
    return { label, ratio, ok: ratio >= MIN_CONTRAST };
  });
}

/** Zmienne CSS dla zmienionych kolorów. Odcienie przycisku akcji liczymy od nowego koloru, żeby nie wróciły do rudego. */
export function themeVariables(theme: Theme): Record<string, string> {
  const vars = Object.fromEntries(Object.entries(theme).map(([id, hex]) => [`--color-${id}`, hex]));
  if (theme.rudy) Object.assign(vars, { '--color-rudy-hover': `color-mix(in oklab, ${theme.rudy}, white 16%)`, '--color-rudy-active': `color-mix(in oklab, ${theme.rudy}, black 8%)` });
  return vars;
}
