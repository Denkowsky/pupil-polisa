import { AdvisorLauncher } from '@/components/advisor/advisor-launcher';
import { JsonLd } from '@/components/json-ld';
import { themeVariables } from '@/lib/theme';
import { getTexts, siteSettings } from '@/server/site-values';
import { advisorConfigured } from '@/server/advisor';
import { SiteFooter } from '@/components/site/footer';
import { SiteHeader } from '@/components/site/header';
import { ConsentBanner } from '@/components/privacy/consent-banner';
import { Measurement } from '@/components/privacy/measurement';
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
      {process.env.DATABASE_URL && (
        <div className="przy-dole">
          {advisorConfigured() && (
            <AdvisorLauncher
              button={t('doradca.przycisk')}
              texts={{ title: t('doradca.tytul'), intro: t('doradca.wstep'), placeholder: t('doradca.przyklad'), questions: { general: t('doradca.pytania'), breed: t('doradca.pytaniaRasa'), condition: t('doradca.pytaniaChoroba') }, disclaimer: t('doradca.zastrzezenie'), data: t('doradca.dane') }}
            />
          )}
          <ConsentBanner texts={{ title: t('zgoda.tytul'), text: t('zgoda.opis'), yes: t('zgoda.tak'), no: t('zgoda.nie') }} />
          <Measurement />
        </div>
      )}
      <JsonLd nodes={[organizationNode(siteOrigin), websiteNode(siteOrigin)]} />
    </>
  );
}
