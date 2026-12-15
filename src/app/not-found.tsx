import Link from 'next/link';

export default function NotFound() {
  return (
    <article>
      <h1>Nie znaleziono strony</h1>
      <p>
        Wróć na <Link href="/">stronę główną</Link> i wybierz psa albo kota oraz rasę.
      </p>
    </article>
  );
}
