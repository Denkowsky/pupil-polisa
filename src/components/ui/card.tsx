import clsx from 'clsx';
import Link from 'next/link';
import type { ComponentProps } from 'react';

type Tone = 'biala' | 'wyrozniona' | 'srebro' | 'morela';
const look = (tone: Tone, className?: string) => clsx('karta', tone !== 'biala' && `karta-${tone}`, className);

export function Card({ tone = 'biala', className, ...rest }: ComponentProps<'div'> & { tone?: Tone }) {
  return <div className={look(tone, className)} {...rest} />;
}
export function CardLink({ tone = 'biala', className, ...rest }: ComponentProps<typeof Link> & { tone?: Tone }) {
  return <Link className={look(tone, clsx('karta-link', className))} {...rest} />;
}
