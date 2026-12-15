# SpokojnyOgon

Porównywarka polis dla psów i kotów: Next.js (App Router), TypeScript, Tailwind CSS. Panel i oferty działają na PostgreSQL, rasy i choroby są w plikach.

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

## Panel administracyjny

Adres: `/admin/`. Kod: `src/components/admin` (interfejs), `src/app/api/admin` (API), `src/server` (logowanie, uprawnienia), `src/db` (schemat i migracje).

Uruchomienie na własnym komputerze (wymaga Dockera):

1. `npm run db:configure` tworzy `.env.local` z losowym hasłem bazy i kluczem MFA.
2. `npm run db:up` uruchamia PostgreSQL, a `npm run db:migrate` tworzy tabele i przenosi oferty startowe.
3. `npm run dev` i strona http://localhost:3000/admin/, gdzie powstaje pierwsze konto.

Produkcja (Vercel z bazą PostgreSQL, np. Neon):

1. Ustaw w Vercelu `DATABASE_URL`, `ADMIN_ENCRYPTION_KEY` i `APP_ORIGIN`.
2. Na swoim komputerze wpisz w `.env.local` te same `DATABASE_URL` i `ADMIN_ENCRYPTION_KEY`, uruchom `npm run db:migrate`, a potem `npm run dev` i utwórz pierwsze konto. Na produkcji ta opcja jest zablokowana.
3. Zaloguj się na stronie produkcyjnej i włącz MFA. Bez niego nie da się zarządzać zespołem ani publikować.

Zmiana schematu: edytuj `src/db/schema.ts`, uruchom `npm run db:generate`, a potem `npm run db:migrate`.

Test na prawdziwej bazie: `npm run test:admin`. Sam buduje aplikację, tworzy osobną bazę i usuwa ją po zakończeniu.

### Oferty

- Z ustawionym `DATABASE_URL` strona pokazuje oferty opublikowane w panelu. Bez niego czyta pliki `src/content/insurers`, więc projekt da się zbudować bez bazy.
- Pliki trafiają do bazy tylko raz, gdy katalog w bazie jest pusty. Późniejsze zmiany plików nie wpływają na stronę, która ma bazę.
- Kolejność przy wdrożeniu: najpierw `npm run db:migrate`, potem budowanie strony.
- Publikacja i wycofanie odświeżają strony od razu. Utratę ważności strona sprawdza co 10 minut.
