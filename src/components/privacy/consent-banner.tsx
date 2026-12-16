'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CONSENT_OPEN_EVENT, readConsent, refusesTracking, saveConsent } from '@/lib/consent';

export interface ConsentTexts { title: string; text: string; yes: string; no: string }

/** Pytanie o zgodę. Nie blokuje strony, a obie odpowiedzi są tak samo widoczne. */
export function ConsentBanner({ texts }: { texts: ConsentTexts }) {
  const [shown, setShown] = useState(false);
  /** Otwarte ze stopki: pokazujemy obecny wybór. */
  const [current, setCurrent] = useState<boolean | null>(null);
  const [problem, setProblem] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (window.self !== window.top) return;
    if (!readConsent() && !refusesTracking()) setShown(true);
    const open = () => {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setCurrent(readConsent()?.measurement ?? false);
      setShown(true);
      requestAnimationFrame(() => heading.current?.focus());
    };
    window.addEventListener(CONSENT_OPEN_EVENT, open);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, open);
  }, []);

  const choose = (measurement: boolean) => {
    if (!saveConsent(measurement) && measurement) return setProblem('Przeglądarka nie pozwala zapisać wyboru, więc nie będziemy mierzyć.');
    setProblem('');
    setShown(false);
    opener.current?.focus();
    opener.current = null;
  };
  if (!shown) return null;
  const end = texts.text.indexOf('. ') + 1;
  const [lead, rest] = end > 0 ? [texts.text.slice(0, end), texts.text.slice(end + 1)] : [texts.text, ''];
  return (
    <section aria-labelledby="zgoda-tytul" data-bez-pomiaru className="baner-zgody">
      <h2 id="zgoda-tytul" ref={heading} tabIndex={-1} className="text-[18px]! leading-6! outline-none">{texts.title}</h2>
      {/* Dwa akapity: jeden długi przeglądarka uznawała za główną treść strony i mierzyła szybkość po nim. */}
      <p className="mt-1.5 text-[14px] leading-5">{lead}</p>
      <p className="mt-1.5 text-[14px] leading-5">{rest} <Link className="link" href="/polityka-prywatnosci/#pomiar">Polityka prywatności</Link></p>
      {current !== null && <p className="mt-1.5 text-[14px] leading-5 font-semibold">Teraz: {current ? 'pomiar włączony' : 'pomiar wyłączony'}.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="drugi" onClick={() => choose(true)}>{texts.yes}</Button>
        <Button variant="drugi" onClick={() => choose(false)}>{texts.no}</Button>
      </div>
      <p role="status" className="mt-2 text-[14px] leading-5 empty:hidden">{problem}</p>
    </section>
  );
}

export function ConsentSettingsButton({ children, className }: { children: string; className?: string }) {
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}>{children}</button>;
}
