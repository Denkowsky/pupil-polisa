/** Kolory marki z brandbooka. Wartości muszą być równe tokenom w globals.css (pilnuje tego test). */
export const COLORS = {
  szary: { name: 'Szary niebieski', hex: '#2f4356', use: 'Nawigacja, nagłówki sekcji, linki, stopka' },
  rudy: { name: 'Rudy', hex: '#e08a3c', use: 'Przyciski akcji i wyróżnienia w rankingu' },
  srebro: { name: 'Srebro', hex: '#c9d3db', use: 'Tła kart, odznaki, numery w rankingu' },
  morela: { name: 'Morela', hex: '#f6e7d6', use: 'Blog i porady' },
  mleko: { name: 'Mleko', hex: '#fbfaf8', use: 'Tło stron' },
  atrament: { name: 'Atrament', hex: '#1d2731', use: 'Tekst główny' },
  czerwien: { name: 'Czerwień', hex: '#b3261e', use: 'Tylko ostrzeżenia' },
  mgla: { name: 'Tło sekcji', hex: '#eef2f5', use: 'Co druga sekcja, wybrany przełącznik' },
  lupek: { name: 'Tekst drugorzędny', hex: '#4f5d69', use: 'Leady, podpisy, etykiety pól' },
  linia: { name: 'Linie', hex: '#dfe3e7', use: 'Ramki kart i separatory' },
  ramka: { name: 'Ramka pola', hex: '#7d8b98', use: 'Ramki pól formularza, kontrast 3,3:1' },
  jasny: { name: 'Tekst na ciemnym', hex: '#dce3e9', use: 'Leady na szarym niebieskim' },
  'rudy-hover': { name: 'Rudy, hover', hex: '#e79b57', use: 'Przycisk akcji po najechaniu' },
  'rudy-active': { name: 'Rudy, active', hex: '#d17c2f', use: 'Przycisk akcji w trakcie kliknięcia' },
} as const;

export type ColorToken = keyof typeof COLORS | 'white';
export const hexOf = (token: ColorToken) => (token === 'white' ? '#ffffff' : COLORS[token].hex);

/** Każda para tekst/tło użyta w komponentach; `min` to próg WCAG AA. */
export const TEXT_PAIRS: { label: string; text: ColorToken; background: ColorToken; min: 4.5 | 3 }[] = [
  { label: 'Tekst na stronie', text: 'atrament', background: 'mleko', min: 4.5 },
  { label: 'Link na stronie', text: 'szary', background: 'mleko', min: 4.5 },
  { label: 'Tekst drugorzędny na stronie', text: 'lupek', background: 'mleko', min: 4.5 },
  { label: 'Tekst drugorzędny i disabled na tle sekcji', text: 'lupek', background: 'mgla', min: 4.5 },
  { label: 'Disabled na sekcji w kolorze mgły', text: 'lupek', background: 'linia', min: 4.5 },
  { label: 'Przycisk akcji', text: 'atrament', background: 'rudy', min: 4.5 },
  { label: 'Przycisk akcji, hover', text: 'atrament', background: 'rudy-hover', min: 4.5 },
  { label: 'Przycisk akcji, active', text: 'atrament', background: 'rudy-active', min: 4.5 },
  { label: 'Odznaka i numer w rankingu', text: 'szary', background: 'srebro', min: 4.5 },
  { label: 'Porada', text: 'atrament', background: 'morela', min: 4.5 },
  { label: 'Nawigacja i stopka', text: 'white', background: 'szary', min: 4.5 },
  { label: 'Lead na ciemnym tle', text: 'jasny', background: 'szary', min: 4.5 },
  { label: 'Duża liczba na ciemnym tle (od 24 px)', text: 'rudy', background: 'szary', min: 3 },
  { label: 'Ostrzeżenie', text: 'white', background: 'czerwien', min: 4.5 },
  { label: 'Błąd pola', text: 'czerwien', background: 'mleko', min: 4.5 },
];
