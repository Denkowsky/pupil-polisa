import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { COMMISSION_NOTE } from '@/config/affiliate';
import { SITE } from '@/config/site';
import { getSearchIndex } from '@/lib/searchIndex';
import { SPECIES, SPECIES_LIST, speciesHubPath } from '@/lib/species';

const SERVICE = [
  ['/ranking/', 'Ranking polis'],
  ['/ubezpieczyciele/', 'Ubezpieczyciele'],
  ['/porownanie/', 'Porównania 1:1'],
  ['/choroby/', 'Choroby i koszty leczenia'],
  ['/metodologia/', 'Jak liczymy ranking'],
  ['/polityka-prywatnosci/', 'Polityka prywatności'],
] as const;

const item = 'inline-block py-1 text-jasny no-underline hover:text-white hover:underline underline-offset-[3px]';

export function SiteFooter() {
  return (
    <footer className="na-ciemnym bg-szary text-[14px] leading-5 text-jasny">
      <div className="kontener grid gap-10 pt-12 pb-8 md:grid-cols-[1.1fr_1.6fr_0.9fr_1fr]">
        <div>
          <Logo form="napis" tone="negatyw" width={170} />
          <p className="mt-4 max-w-[300px]">Porównujemy polisy dla psów i kotów. Koszty, limity i wyłączenia podajemy wprost.</p>
        </div>
        {SPECIES_LIST.map((species) => (
          <nav key={species} aria-label={SPECIES[species].breedsLabel}>
            <p className="mb-1 font-semibold text-white"><Link className="link" href={speciesHubPath(species)}>{SPECIES[species].breedsLabel}</Link></p>
            <ul className={species === 'dog' ? 'columns-2 gap-x-5 [&>li]:break-inside-avoid' : undefined}>
              {getSearchIndex(species).map((b) => <li key={b.path}><Link className={item} href={b.path} prefetch={false}>{b.name}</Link></li>)}
            </ul>
          </nav>
        ))}
        <nav aria-label="Serwis">
          <p className="mb-1 font-semibold text-white">Serwis</p>
          <ul>{SERVICE.map(([href, label]) => <li key={href}><Link className={item} href={href}>{label}</Link></li>)}</ul>
        </nav>
      </div>
      <div className="kontener pb-8">
        <div className="border-t border-white/15 pt-6 text-[13px] leading-[19px]">
          <p className="max-w-[800px]">{COMMISSION_NOTE}</p>
          <p className="mt-2 max-w-[800px]">Nie jesteśmy ubezpieczycielem ani agentem. Koszty leczenia są orientacyjne, a wiążące są aktualne OWU i karta produktu ubezpieczyciela.</p>
          <p className="mt-4">© {new Date().getFullYear()} {SITE.name}</p>
        </div>
      </div>
    </footer>
  );
}
