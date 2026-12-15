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
- `src/components/site/page-header.tsx` i `article.tsx` — wspólny początek podstron, sekcje i dłuższe teksty.
- `src/components/{breed,condition,insurer,ranking}` — wyszukiwarka ras, kalkulator, filtry chorób, porównanie ofert.
- `src/lib/og.tsx` i `src/app/og/[image]` — obrazy do udostępniania, generowane przy budowaniu.

## System wizualny

- `src/app/globals.css` — tokeny z brandbooka i klasy komponentów. Domyślna paleta Tailwinda jest wyłączona.
- `src/config/colors.ts` — te same kolory w TypeScript oraz pary tekst/tło. Test pilnuje zgodności i kontrastu WCAG AA.
- `src/components/ui` — komponenty. `/biblioteka/` pokazuje każdy w każdym stanie (strona poza indeksem i mapą strony).
- `src/components/brand/logo.tsx` i `public/brand` — logo z krzywych brandbooka. Odtwarza je `scripts/brand/build-logos.py`.

## Ranking i afiliacja

- `src/lib/score.ts` — wagi „Oceny zakresu”. Ocena pojawia się dopiero, gdy punktowane pola znikną z `verification.pendingFields`.
- `src/lib/offers.ts` — filtry (gatunek, wiek) i kolejność. Adres `/ranking/?gatunek=pies&rasa=…&wiek=4` otwiera gotowy wynik.
- `src/config/affiliate.ts` — przełącznik po podpisaniu pierwszej umowy partnerskiej: teksty o prowizji i `rel="sponsored"`.
- Zdjęcia ras: `public/images/rasy`, podpisy licencyjne w `photo` danej rasy.

## Dodawanie danych

- Rasa: `src/content/breeds/<slug>.json`. Nazwa pliku musi być równa polu `slug`.
- Polisa: `src/content/insurers/<slug>.json`. `verification.status` ustaw na `verified` i podaj `checkedAt` dopiero po sprawdzeniu parametrów w aktualnym OWU.

## Poprzednia wersja

Strona w Astro jest na gałęzi `main`. Szablony do przeniesienia podejrzysz poleceniem `git show main:<ścieżka>`.
`tests/fixtures/legacy-pages.json` zawiera jej adresy, tytuły, opisy i nagłówki.
