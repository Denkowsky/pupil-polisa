# SpokojnyOgon

Porównywarka polis dla psów i kotów: Next.js (App Router), TypeScript, Tailwind CSS. Panel i dane przejdą do PostgreSQL w etapach 4 i 5.

```bash
npm install
npm run dev     # http://localhost:3000
npm run check   # typy, testy i build
```

## Konfiguracja

Zmienne opisuje `.env.example`. Serwis jest wyłączony z indeksowania, dopóki `SITE_INDEXING_ENABLED` nie ma wartości `true`.

## Układ kodu

- `src/app` — trasy. Adresy są takie same jak przed przebudową, z ukośnikiem na końcu.
- `src/content` — dane ras, chorób i polis (JSON) oraz ich schemat Zod (`schema.ts`).
- `src/lib/content.ts` — odczyt i walidacja danych. Błędny plik zatrzymuje build.
- `src/lib/pages.ts` — spis wszystkich stron: metadane, mapa strony i test zgodności adresów.
- `src/components/page-skeleton.tsx` — surowy szablon etapu 0, zastępowany w etapach 2 i 3.

## Dodawanie danych

- Rasa: `src/content/breeds/<slug>.json`. Nazwa pliku musi być równa polu `slug`.
- Polisa: `src/content/insurers/<slug>.json`. `verification.status` ustaw na `verified` i podaj `checkedAt` dopiero po sprawdzeniu parametrów w aktualnym OWU.

## Poprzednia wersja

Strona w Astro jest na gałęzi `main`. Szablony do przeniesienia podejrzysz poleceniem `git show main:<ścieżka>`.
`tests/fixtures/legacy-pages.json` zawiera jej adresy, tytuły, opisy i nagłówki.
