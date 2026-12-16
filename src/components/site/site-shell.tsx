import { JsonLd } from '@/components/json-ld';
import { themeVariables } from '@/lib/theme';
import { getTexts, siteSettings } from '@/server/site-values';
import { SiteFooter } from '@/components/site/footer';
import { SiteHeader } from '@/components/site/header';
import { siteOrigin } from '@/config/site';
import { organizationNode, websiteNode } from '@/lib/schema';

/** Rama strony publicznej. Panel ma własną, dlatego nagłówek i stopka nie są w głównym układzie. */
export async function SiteShell({ children }: { children: React.ReactNode }) {
  const t = await getTexts();
  const theme = Object.entries(themeVariables((await siteSettings()).theme));
  return (
    <>
      {/* Kolory zmienione w panelu. Wartości przeszły walidację #RRGGBB przy zapisie. */}
      {theme.length > 0 && <style href="kolory-strony" precedence="high">{`:root{${theme.map(([name, value]) => `${name}:${value}`).join(';')}}`}</style>}
      <SiteHeader labels={{ ranking: t('wspolne.menuRanking'), psy: t('wspolne.menuPsy'), koty: t('wspolne.menuKoty'), choroby: t('wspolne.menuChoroby'), poradnik: t('wspolne.menuPoradnik'), zasady: t('wspolne.menuZasady') }} />
      <main id="tresc" tabIndex={-1} className="outline-none">{children}</main>
      <SiteFooter />
      <JsonLd nodes={[organizationNode(siteOrigin), websiteNode(siteOrigin)]} />
    </>
  );
}
