import Link from 'next/link';

export default function NotFound() {
  return (
    <article className="kontener sekcja grid gap-4">
      <h1>Nie znaleziono strony</h1>
      <p>
        Wróć na <Link className="link" href="/">stronę główną</Link> i wybierz psa albo kota oraz rasę.
      </p>
    </article>
  );
}
