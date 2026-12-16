'use client';
import './globals.css';

/** Ostatnia deska ratunku, gdy nie wczytał się nawet wspólny układ. Zwykły link, bo router może nie działać. */
export default function GlobalError() {
  return (
    <html lang="pl">
      <head><title>Nie udało się wczytać strony | SpokojnyOgon</title><meta name="robots" content="noindex" /></head>
      <body>
        <main className="kontener py-14 md:py-20">
          <h1>Nie udało się wczytać strony</h1>
          <p className="lead mt-4">To problem po naszej stronie. Spróbuj ponownie za chwilę.</p>
          <div className="mt-6"><a className="btn btn-akcja" href="/">Wróć na stronę główną</a></div>
        </main>
      </body>
    </html>
  );
}
