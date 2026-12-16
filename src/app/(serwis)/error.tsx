'use client';
import { useEffect, useRef } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';

/** Strona publiczna nie mogła się wczytać, np. baza nie odpowiada. Nagłówek i stopka zostają na miejscu. */
export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="kontener py-14 md:py-20">
      <h1 ref={heading} tabIndex={-1} className="outline-none">Nie udało się wczytać strony</h1>
      <p className="lead mt-4">To problem po naszej stronie. Spróbuj ponownie za chwilę.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button onClick={reset}>Spróbuj ponownie</Button>
        <ButtonLink variant="drugi" href="/">Wróć na stronę główną</ButtonLink>
      </div>
    </div>
  );
}
