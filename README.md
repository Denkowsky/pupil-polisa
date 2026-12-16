# SpokojnyOgon

Porównywarka polis dla psów i kotów: Next.js (App Router), TypeScript, Tailwind CSS. Panel i oferty działają na PostgreSQL, rasy i choroby są w plikach.

```bash
npm install
npm run dev     # http://localhost:3000
npm run check   # typy, testy i build
```

## Konfiguracja

Zmienne opisuje `.env.example`. Serwis jest wyłączony z indeksowania, dopóki `SITE_INDEXING_ENABLED` nie ma wartości `true`.

## Start na spokojnyogon.pl

1. Uzupełnij dane administratora w `src/config/legal.ts`.
2. W Vercelu dodaj projekt z tego repozytorium i bazę PostgreSQL w regionie UE (np. Neon, Frankfurt). Gałąź produkcyjna: `spokojnyogon` albo `main` po scaleniu.
3. Ustaw zmienne dla środowiska Production: `DATABASE_URL`, `ADMIN_ENCRYPTION_KEY` (64 znaki szesnastkowe, np. `openssl rand -hex 32`), `APP_ORIGIN=https://spokojnyogon.pl`, `SITE_URL=https://spokojnyogon.pl`, `CRON_SECRET` (długi losowy ciąg). Opcjonalnie `ANTHROPIC_API_KEY`, `GSC_*`, `BING_*`. `SITE_INDEXING_ENABLED` zostaw na `false`. Podglądom daj osobną bazę.
4. Wdróż stronę. Bez wymaganych zmiennych budowanie zatrzyma się z listą braków.
5. Podłącz domenę w Settings > Domains i ustaw u rejestratora rekordy DNS, które pokaże Vercel. `spokojnyogon.pl` jako główna, `www` jako przekierowanie.
6. Na swoim komputerze wpisz w `.env.local` te same `DATABASE_URL` i `ADMIN_ENCRYPTION_KEY`, uruchom `npm run dev` i utwórz pierwsze konto. Na produkcji ta opcja jest zablokowana. Potem zaloguj się na stronie i włącz MFA.
7. `npm run check:live -- https://spokojnyogon.pl` sprawdza wszystkie strony, dawne adresy, metadane, nagłówki i blokadę panelu. Popraw to, co zgłosi.
8. Ustaw `SITE_INDEXING_ENABLED=true`, wdróż ponownie i powtórz kontrolę. Od tej chwili www i adres `*.vercel.app` przekierowują na domenę główną.
9. Przekieruj poprzednią stronę `pupil-polisa.pages.dev`: w pliku `public/_redirects` na gałęzi, którą buduje Cloudflare, dopisz `/* https://spokojnyogon.pl/:splat 301`. Ścieżki są te same, więc każda podstrona trafi na swój odpowiednik. Zrób to przed scaleniem nowej wersji do tej gałęzi.
10. W Google Search Console i Bing Webmaster Tools dodaj domenę i zgłoś `https://spokojnyogon.pl/sitemap.xml`.

Awaria bazy nie wyłącza strony publicznej: Vercel podaje ostatnio zbudowane strony. Nie działają wtedy panel, AI Doradca i liczenie przejść.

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

Produkcja: patrz „Start na spokojnyogon.pl”.

Zmiana schematu: edytuj `src/db/schema.ts`, uruchom `npm run db:generate`, a potem `npm run db:migrate`.

Test na prawdziwej bazie: `npm run test:admin`. Sam buduje aplikację, tworzy osobną bazę i usuwa ją po zakończeniu.

### Oferty

- Z ustawionym `DATABASE_URL` strona pokazuje oferty opublikowane w panelu. Bez niego czyta pliki `src/content/insurers`, więc projekt da się zbudować bez bazy.
- Pliki trafiają do bazy tylko raz, gdy katalog w bazie jest pusty. Późniejsze zmiany plików nie wpływają na stronę, która ma bazę.
- Na produkcji Vercel sam uruchamia `db:migrate` przed budowaniem (`scripts/vercel-build.mjs`). Podglądy bazy nie zmieniają.
- Publikacja i wycofanie odświeżają strony od razu. Utratę ważności strona sprawdza co 10 minut.

### Aktualizacje

- Import JSON: najpierw podgląd (ważny 30 minut), potem zapis szkiców. Format paczki opisuje `src/lib/offer-feed.ts`, a gotowy przykład daje przycisk „Wczytaj przykład”. Limity: 100 ofert, 256 KB, dane nie starsze niż 72 godziny.
- Każdy warunek trzeba podać wprost. `null` znaczy „nie podano”, a brak klucza to błąd rekordu. Aby zmienić istniejącą ofertę, wpisz w `externalId` jej adres (np. `barkibu`) albo identyfikator z poprzedniej paczki.
- Sieć partnerska działa po ustawieniu `PARTNER_FEED_NAME`, `PARTNER_FEED_URL` i `PARTNER_FEED_TOKEN`. Adres zwraca paczkę w tym samym formacie, ale może podać tylko część warunków. Inny format sieci dopisuje się w `fetchRecords` (`src/server/partner-sync.ts`).
- Codzienne sprawdzenie uruchamia Vercel o 5:00 UTC (`vercel.json`). Wymaga zmiennej `CRON_SECRET` i niczego nie zapisuje w ofertach.
- Zmiana warunku przez sieć cofa jego potwierdzenie w OWU. Oferta, która zniknęła z sieci, nie jest wycofywana automatycznie.

### Treści, Media i Wygląd

- Teksty strony z wartościami domyślnymi są w `src/config/texts.ts`, a widoki czytają je przez `t('sekcja.pole')`. Nowe pole z tego pliku samo pojawia się w panelu. Klucza używanego pola nie zmieniaj, bo straci zapisaną treść.
- Opisy ras i chorób zostają w `src/content`, a opisy ofert w zakładce Oferty.
- Obrazy są w bazie (`media_assets`) po zmniejszeniu do 2000 px i zamianie na WebP. Strona podaje je spod `/media/…`, z pamięcią podręczną na stałe. Miejsca na obrazy (rasy, logotypy ofert) tworzy `src/server/media-repository.ts`.
- Paleta z panelu zmienia tylko stronę publiczną. Panel, logo i obrazy do udostępniania zostają w kolorach brandbooka.
- Wszystkie trzy moduły zapisują kolejne wersje w tabeli `site_values`. Po zapisie strona odświeża się od razu.

### Poradnik (`/blog/`)

- Wpisy startowe są w `src/content/blog`. Widać je na stronie od razu, a po imporcie w panelu obowiązuje wersja z bazy.
- Redaktor pisze szkice, Administrator publikuje, planuje, archiwizuje i usuwa. Zmiana opublikowanego wpisu trafia na stronę od razu, a wcześniejsze wersje zostają w historii.
- Zaplanowany wpis pojawia się do kilku minut po wybranej godzinie (strona sprawdza czas co 5 minut).
- Zmiana adresu opublikowanego wpisu zostawia stałe przekierowanie. Archiwum prowadzi na listę, a trwale usunięty wpis daje 404.
- Karty w treści: `{{oferta slug="barkibu"}}` i `{{ranking gatunek="pies"}}`. Wycofana oferta znika także z wpisów.

### AI Doradca, Analityka, SEO i Heatmapa

- **AI Doradca** (`src/server/advisor.ts`) wymaga `DATABASE_URL` i `ANTHROPIC_API_KEY`. Bez nich przycisk nie pojawia się na stronie. Model dostaje wyłącznie opublikowane oferty oraz dane ras i chorób, których dotyczy pytanie. Odpowiedź z liczbą spoza tych danych nie trafia na stronę. Limity: 12 pytań na 15 minut od jednej osoby i `ADVISOR_DAILY_LIMIT` (300) dziennie.
- **Przejścia do ofert**: przyciski prowadzą przez `/go/<oferta>/`, które dolicza przejście i przekierowuje. Zapis obejmuje ofertę, miejsce, stronę i czas.
- **Heatmapa** zbiera dane dopiero po zgodzie (`src/components/privacy`). Wybór jest w pamięci przeglądarki przez 180 dni. Elementy z atrybutem `data-bez-pomiaru` są pomijane.
- **SEO**: utwórz konto usługi w Google Cloud, włącz Search Console API, dodaj adres konta jako użytkownika witryny w Search Console i wpisz `GSC_*`. Dla Binga wystarczy klucz API z Bing Webmaster Tools.
- Zadanie `/api/cron/codzienne/` (4:30 UTC, wymaga `CRON_SECRET`) kasuje kliknięcia po 60 dniach, pytania po 180 dniach i pobiera nowe dane z wyszukiwarek.
- Te funkcje działają tylko z bazą. Zmiana zakresu zbieranych danych wymaga zmiany polityki prywatności w `src/config/texts.ts`.

### Rasy

Dane 108 ras są w `src/content/breeds`. Nową rasę dodaje się plikiem JSON i wpisem w `scripts/breed-photos.manifest.json` (tylko CC0, domena publiczna, CC BY i CC BY-SA), a potem poleceniem `node scripts/fetch-breed-photos.mjs`.
