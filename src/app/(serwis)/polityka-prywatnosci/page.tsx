import { JsonLd } from '@/components/json-ld';
import { Article } from '@/components/site/article';
import { PageHeader } from '@/components/site/page-header';
import { AFFILIATE_ACTIVE } from '@/config/affiliate';
import { LEGAL, missingAdministratorFields } from '@/config/legal';
import { siteOrigin } from '@/config/site';
import { formatDate } from '@/lib/format';
import { findPage, pageMetadata } from '@/lib/pages';
import { breadcrumbNode } from '@/lib/schema';

const PATH = '/polityka-prywatnosci/';
export const generateMetadata = () => pageMetadata(PATH);

export default async function PrivacyPage() {
  const missing = missingAdministratorFields();
  if (missing.length > 0) console.warn(`[polityka-prywatnosci] Brak danych administratora w src/config/legal.ts: ${missing.join(', ')}. Uzupełnij przed publikacją.`);
  const admin: Record<'name' | 'address' | 'taxId' | 'email', string> = LEGAL.administrator;
  const fill = (value: string) => value.trim() || 'do uzupełnienia';
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: 'Polityka prywatności', path: PATH }];
  return (
    <>
      <PageHeader crumbs={crumbs} title={(await findPage(PATH))!.h1} lead="Nie zakładasz u nas konta i nie podajesz danych osobowych. Przetwarzamy tylko to, co jest potrzebne, żeby pokazać Ci stronę.">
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
            content: (
              <>
                <ul>
                  <li><strong className="font-semibold">Dane techniczne połączenia:</strong> adres IP, typ przeglądarki, czas i adres odwiedzonej strony. Zapisuje je dostawca hostingu, aby wyświetlić stronę i chronić ją przed atakami. Podstawa: prawnie uzasadniony interes administratora (art. 6 ust. 1 lit. f RODO).</li>
                  <li><strong className="font-semibold">Wyszukiwarka polis:</strong> gatunek, rasa i wiek zwierzęcia trafiają do adresu strony z wynikami. Nie łączymy ich z Twoją osobą i nie prosimy o imię, telefon ani e-mail.</li>
                  <li><strong className="font-semibold">Korespondencja:</strong> jeśli do nas napiszesz, przetwarzamy Twój adres e-mail i treść wiadomości, aby odpowiedzieć. Podstawa: art. 6 ust. 1 lit. f RODO.</li>
                </ul>
                <p>Nie profilujemy i nie podejmujemy wobec Ciebie zautomatyzowanych decyzji.</p>
              </>
            ),
          },
          { id: 'cookies', title: 'Pliki cookie', content: <p>Nie używamy plików cookie do analityki ani reklam, dlatego nie pytamy o zgodę. Dostawca hostingu może zapisać techniczny plik cookie, który chroni stronę przed botami. Jest niezbędny do jej działania.</p> },
          {
            id: 'oferty',
            title: 'Linki do ofert',
            content: (
              <p>
                Przycisk „Zobacz ofertę” prowadzi na stronę ubezpieczyciela albo pośrednika. Od tego momentu Twoje dane przetwarza ta firma, według własnej polityki prywatności. Nie przekazujemy jej żadnych danych o Tobie.
                {AFFILIATE_ACTIVE && ' Może ona zapisać plik cookie, aby przypisać nam prowizję za zawartą umowę.'}
              </p>
            ),
          },
          {
            id: 'odbiorcy',
            title: 'Komu powierzamy dane',
            content: (
              <>
                <p>Stronę utrzymuje {LEGAL.hosting.name} (<a className="link" href={LEGAL.hosting.privacyUrl} target="_blank" rel="noopener">polityka prywatności dostawcy<span className="sr-only"> (nowa karta)</span></a>). Dostawca może przetwarzać dane poza Europejskim Obszarem Gospodarczym, w tym w USA, na podstawie mechanizmów przewidzianych w RODO: decyzji Komisji Europejskiej o odpowiednim stopniu ochrony albo standardowych klauzul umownych.</p>
                <p>Logi serwera przechowuje przez okres, który sam określa. Korespondencję usuwamy po zakończeniu sprawy.</p>
              </>
            ),
          },
          {
            id: 'prawa',
            title: 'Twoje prawa',
            content: (
              <>
                <p>Możesz:</p>
                <ul>
                  <li>uzyskać dostęp do swoich danych i ich kopię,</li>
                  <li>poprawić je albo usunąć,</li>
                  <li>ograniczyć ich przetwarzanie,</li>
                  <li>wnieść sprzeciw wobec przetwarzania opartego na prawnie uzasadnionym interesie,</li>
                  <li>złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych.</li>
                </ul>
              </>
            ),
          },
          { id: 'zmiany', title: 'Zmiany tej strony', content: <p>Gdy zmienimy sposób przetwarzania danych, np. dodamy statystyki odwiedzin albo formularz, zaktualizujemy ten tekst i datę na górze.</p> },
        ]}
      />
      <JsonLd nodes={[breadcrumbNode(crumbs, siteOrigin)]} />
    </>
  );
}
