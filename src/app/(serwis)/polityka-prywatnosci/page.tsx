import { JsonLd } from '@/components/json-ld';
import { Article } from '@/components/site/article';
import { PageHeader } from '@/components/site/page-header';
import { getTexts } from '@/server/site-values';
import { RichText } from '@/components/ui/rich-text';
import { AFFILIATE_ACTIVE } from '@/config/affiliate';
import { LEGAL, missingAdministratorFields } from '@/config/legal';
import { siteOrigin } from '@/config/site';
import { formatDate } from '@/lib/format';
import { findPage, pageMetadata } from '@/lib/pages';
import { breadcrumbNode } from '@/lib/schema';

const PATH = '/polityka-prywatnosci/';
export const generateMetadata = () => pageMetadata(PATH);

export default async function PrivacyPage() {
  const t = await getTexts();
  const missing = missingAdministratorFields();
  if (missing.length > 0) console.warn(`[polityka-prywatnosci] Brak danych administratora w src/config/legal.ts: ${missing.join(', ')}. Uzupełnij przed publikacją.`);
  const admin: Record<'name' | 'address' | 'taxId' | 'email', string> = LEGAL.administrator;
  const fill = (value: string) => value.trim() || 'do uzupełnienia';
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: 'Polityka prywatności', path: PATH }];
  return (
    <>
      <PageHeader crumbs={crumbs} title={(await findPage(PATH))!.h1} lead={t('prywatnosc.start.lead')}>
        <p className="mt-3 text-[16px] text-lupek">Obowiązuje od <time dateTime={LEGAL.privacyPolicyEffectiveFrom}>{formatDate(new Date(LEGAL.privacyPolicyEffectiveFrom))}</time></p>
      </PageHeader>
      <Article
        sections={[
          {
            id: 'administrator',
            title: 'Kto odpowiada za dane',
            content: (
              <>
                <p>Administratorem danych jest:</p>
                <dl className="mt-3 grid gap-1.5">
                  {([['Nazwa', admin.name], ['Adres', admin.address], ['NIP', admin.taxId]] as const).map(([label, value]) => <div key={label} className="flex flex-wrap gap-x-2"><dt className="text-lupek">{label}:</dt><dd>{fill(value)}</dd></div>)}
                  <div className="flex flex-wrap gap-x-2"><dt className="text-lupek">E-mail:</dt><dd>{admin.email ? <a className="link" href={`mailto:${admin.email}`}>{admin.email}</a> : fill(admin.email)}</dd></div>
                </dl>
                <p>W sprawach danych osobowych napisz na podany adres e-mail.</p>
              </>
            ),
          },
          {
            id: 'dane',
            title: 'Jakie dane przetwarzamy',
            content: <RichText text={t('prywatnosc.start.dane')} />,
          },
          { id: 'doradca', title: 'AI Doradca', content: <RichText text={t('prywatnosc.start.doradca')} /> },
          { id: 'pomiar', title: 'Pomiar kliknięć i przewijania', content: <RichText text={t('prywatnosc.start.pomiar')} /> },
          { id: 'cookies', title: 'Pliki cookie i pamięć przeglądarki', content: <RichText text={t('prywatnosc.start.cookies')} /> },
          {
            id: 'oferty',
            title: 'Linki do ofert',
            content: (
              <>
                <RichText text={t('prywatnosc.prawa.oferty')} />
                {AFFILIATE_ACTIVE && <p>Strona ubezpieczyciela może zapisać plik cookie, aby przypisać nam prowizję za zawartą umowę.</p>}
              </>
            ),
          },
          {
            id: 'odbiorcy',
            title: 'Komu powierzamy dane',
            content: <RichText text={t('prywatnosc.prawa.odbiorcy', { hosting: LEGAL.hosting.name, hosting_adres: LEGAL.hosting.privacyUrl })} />,
          },
          {
            id: 'prawa',
            title: 'Twoje prawa',
            content: <RichText text={t('prywatnosc.prawa.prawa')} />,
          },
          { id: 'zmiany', title: 'Zmiany tej strony', content: <RichText text={t('prywatnosc.prawa.zmiany')} /> },
        ]}
      />
      <JsonLd nodes={[breadcrumbNode(crumbs, siteOrigin)]} />
    </>
  );
}
