'use client';
import clsx from 'clsx';
import { LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import type { ComponentProps } from 'react';

interface Look {
  /** `akcja`: jedna główna akcja na widok (rudy). `drugi`: pozostałe przyciski. `tekst`: działania poboczne. */
  variant?: 'akcja' | 'drugi' | 'tekst';
  size?: 'normalny' | 'maly';
}
const look = ({ variant = 'akcja', size = 'normalny' }: Look, className?: string) =>
  clsx('btn', `btn-${variant}`, size === 'maly' && 'btn-maly', className);

type ButtonProps = Look & ComponentProps<'button'> & { busy?: boolean; busyLabel?: string };

export function Button({ variant, size, busy = false, busyLabel = 'Proszę czekać…', className, children, type = 'button', onClick, ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={look({ variant, size }, className)}
      aria-busy={busy || undefined}
      // aria-disabled zamiast disabled: fokus zostaje na przycisku w trakcie zapisu.
      aria-disabled={busy || undefined}
      onClick={busy ? (event) => event.preventDefault() : onClick}
      {...rest}
    >
      {busy && <LoaderCircle size={18} className="animate-spin" aria-hidden />}
      {busy ? busyLabel : children}
    </button>
  );
}

export function ButtonLink({ variant, size, className, ...rest }: Look & ComponentProps<typeof Link>) {
  return <Link className={look({ variant, size }, className)} {...rest} />;
}
