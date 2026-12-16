'use client';
import { Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { Logo } from '@/components/brand/logo';

const LINKS = [
  { href: '/ranking/', key: 'ranking' },
  { href: '/ubezpieczenie-psa/', key: 'psy' },
  { href: '/ubezpieczenie-kota/', key: 'koty' },
  { href: '/choroby/', key: 'choroby' },
  { href: '/blog/', key: 'poradnik' },
  { href: '/metodologia/', key: 'zasady' },
] as const;

export type MenuLabels = Record<(typeof LINKS)[number]['key'], string>;

export function SiteHeader({ labels }: { labels: MenuLabels }) {
  const pathname = usePathname();
  const menu = useRef<HTMLUListElement>(null);
  return (
    <header className="na-ciemnym border-b border-white/15 bg-szary text-white">
      <div className="kontener flex min-h-16 items-center justify-between gap-2 md:justify-start md:gap-8">
        <Link href="/" className="rounded-etykieta py-2"><Logo tone="negatyw" width={176} label="SpokojnyOgon, strona główna" /></Link>
        <nav aria-label="Główna nawigacja">
          <button type="button" popoverTarget="menu-strony" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/40 px-4 text-[16px] font-semibold md:hidden">
            <Menu size={20} aria-hidden />Menu
          </button>
          <ul ref={menu} id="menu-strony" popover="auto" className="menu-strony">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={pathname === link.href ? 'page' : pathname.startsWith(link.href) ? 'true' : undefined}
                  onClick={() => menu.current?.matches(':popover-open') && menu.current.hidePopover()}
                >
                  {labels[link.key]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
