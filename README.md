# Ubezpieczalnia Zwierzaków — platforma pSEO (Astro 7)

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # astro check + build do dist/
```

Domena produkcyjna: zmienna `SITE_URL` (patrz `.env.example`).

## Dodawanie rasy
Nowy plik `src/content/breeds/<slug>.json` (nazwa pliku = pole `slug`). Build zatrzyma się, jeśli dane nie przejdą walidacji Zod.

## Dodawanie polisy
Nowy plik `src/content/insurers/<slug>.json`. Ustaw `verification.status` na `verified` i `checkedAt` dopiero po sprawdzeniu parametrów w aktualnym OWU.

## Testy
```bash
npm test         # logika kalkulatora i wyszukiwarki (node:test)
```

## Obrazy OG
Generowane w buildzie przez `src/pages/og/[image].png.ts` (satori + resvg): `/og/default.png` oraz
`/og/ubezpieczenie-<psa|kota>-<slug>.png` dla każdej rasy, ok. 120 ms na obraz.

## Weryfikacja polis
Każda polisa ma `verification.pendingFields` — listę pól niepotwierdzonych w OWU. Build odrzuci
`status: "verified"` z niepustą listą lub bez `checkedAt`. Szybki podgląd listy kontrolnej:

```bash
node -e "for (const f of require('fs').readdirSync('src/content/insurers')) { const d = require('./src/content/insurers/' + f); console.log(d.slug, '→', d.verification.pendingFields.join(', ') || 'OK'); }"
```
