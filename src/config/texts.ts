/**
 * Teksty strony, które można zmienić w panelu (zakładka Treści). Wartość domyślna obowiązuje, dopóki nikt jej nie zmieni.
 * Nowe pole: dopisz je tutaj i użyj w widoku przez `t('sekcja.pole')`. Klucza opublikowanego pola nie zmieniaj, bo straci zapisaną treść.
 */
export type TextKind = 'short' | 'long' | 'rich';
export const TEXT_LIMITS: Record<TextKind, number> = { short: 160, long: 1200, rich: 5000 };

export interface TextField {
  kind: TextKind;
  label: string;
  default: string;
  max: number;
  hint?: string;
  /** Znaczniki w klamrach, które strona zamienia na aktualne dane. */
  vars: readonly string[];
}
interface Extra { hint?: string; max?: number; vars?: readonly string[] }

const field = (kind: TextKind) => (label: string, value: string, { hint, max = TEXT_LIMITS[kind], vars = [] }: Extra = {}): TextField => ({ kind, label, default: value, max, vars, ...(hint && { hint }) });
const s = field('short');
const l = field('long');
const r = field('rich');
const section = <F extends Record<string, TextField>>(group: string, label: string, page: string | null, fields: F) => ({ group, label, page, fields });

/** Tytuł i opis w wynikach wyszukiwania oraz główny nagłówek strony. */
const seo = (title: string, description: string, h1: string, vars: { title?: readonly string[]; description?: readonly string[]; h1?: readonly string[] } = {}) => ({
  h1: s('Główny nagłówek strony', h1, { max: 110, vars: vars.h1 ?? [] }),
  tytul: s('Tytuł w wyszukiwarce', title, { max: 90, vars: vars.title ?? [], hint: 'Google pokazuje około 60 znaków. Gdy jest miejsce, strona dopisuje nazwę serwisu.' }),
  opis: l('Opis w wyszukiwarce', description, { max: 200, vars: vars.description ?? [], hint: 'Najlepiej do 160 znaków.' }),
});

export const TEXTS = {
  wspolne: section('Cała strona', 'Nagłówek i stopka', '/', {
    menuRanking: s('Menu: ranking', 'Ranking', { max: 24 }),
    menuPsy: s('Menu: psy', 'Psy', { max: 24 }),
    menuKoty: s('Menu: koty', 'Koty', { max: 24 }),
    menuChoroby: s('Menu: choroby', 'Choroby', { max: 24 }),
    menuPoradnik: s('Menu: poradnik', 'Poradnik', { max: 24 }),
    menuZasady: s('Menu: zasady', 'Jak liczymy ranking', { max: 24 }),
    stopkaOpis: l('Stopka: opis serwisu', 'Porównujemy polisy dla psów i kotów. Koszty, limity i wyłączenia podajemy wprost.', { max: 300 }),
    stopkaZastrzezenie: l('Stopka: zastrzeżenie', 'Nie jesteśmy ubezpieczycielem ani agentem. Koszty leczenia są orientacyjne, a wiążące są aktualne OWU i karta produktu ubezpieczyciela.', { max: 600 }),
  }),
  doradca: section('Cała strona', 'AI Doradca', '/', {
    przycisk: s('Przycisk na stronie', 'Zapytaj AI Doradcę', { max: 30 }),
    tytul: s('Nagłówek okna', 'AI Doradca', { max: 60 }),
    wstep: l('Wstęp', 'Opisz zwierzę i to, co jest dla Ciebie ważne. Sprawdzę warunki polis z naszego porównania i pokażę najwyżej 3 oferty.', { max: 400 }),
    przyklad: s('Podpowiedź w polu', 'Np. polisa dla 5-letniego mopsa', { max: 80 }),
    pytania: l('Przykładowe pytania', 'Która polisa przyjmie 9-letniego psa?\nKtóre oferty obejmują choroby przewlekłe?\nCzym różni się polisa od abonamentu weterynaryjnego?\nGdzie karencja na choroby jest najkrótsza?', { max: 400, hint: 'Każde pytanie w nowym wierszu, najwyżej 4.' }),
    pytaniaRasa: l('Przykładowe pytania na stronach ras', 'Która polisa obejmie choroby typowe dla tej rasy?\nNa jakie wyłączenia uważać przy tej rasie?\nKtóre oferty obejmują wady wrodzone?', { max: 400, hint: 'Każde pytanie w nowym wierszu, najwyżej 4.' }),
    pytaniaChoroba: l('Przykładowe pytania na stronach chorób', 'Która polisa zwróci koszty leczenia tej choroby?\nJaka jest karencja na tę chorobę?\nCo, jeśli choroba zaczęła się przed zakupem polisy?', { max: 400, hint: 'Każde pytanie w nowym wierszu, najwyżej 4.' }),
    zastrzezenie: l('Zastrzeżenie', 'Odpowiada model AI na podstawie warunków z naszego porównania. To informacja, a nie porada ubezpieczeniowa ani weterynaryjna. Warunki potwierdź w OWU.', { max: 400 }),
    dane: l('Informacja o danych', 'Pytania przetwarza firma Anthropic. Nie podawaj danych osobowych.', { max: 300 }),
  }),
  zgoda: section('Cała strona', 'Pytanie o zgodę na pomiar', '/', {
    tytul: s('Nagłówek', 'Czy możemy mierzyć, jak korzystasz ze strony?', { max: 80 }),
    opis: l('Opis', 'Za Twoją zgodą zapisujemy miejsca kliknięć i to, jak daleko przewijasz stronę. Bez adresu IP, bez treści pól i bez udostępniania innym firmom. Wybór zmienisz w stopce.', { max: 500 }),
    tak: s('Przycisk zgody', 'Zgadzam się', { max: 30 }),
    nie: s('Przycisk odmowy', 'Nie zgadzam się', { max: 30 }),
    stopka: s('Link w stopce', 'Ustawienia prywatności', { max: 40 }),
  }),
  brakStrony: section('Cała strona', 'Strona błędu 404', null, {
    tytul: s('Nagłówek', 'Nie ma takiej strony', { max: 80 }),
    opis: l('Opis', 'Adres mógł się zmienić albo zawiera literówkę. Wróć do wyszukiwarki albo wybierz jeden z działów.', { max: 300 }),
    przycisk: s('Przycisk', 'Porównaj oferty', { max: 40 }),
  }),

  'glowna.start': section('Strona główna', 'Początek strony', '/', {
    ...seo('Ubezpieczenie psa i kota: porównanie polis według rasy', 'Porównaj polisy dla psa i kota w 2 minuty: zakres, limity, karencje i cenę w jednym miejscu. Bezpłatnie i z jawną informacją o prowizji.', 'Znajdź polisę dla psa lub kota'),
    lead: l('Wstęp', 'Porównaj zakres, limity i cenę w jednym miejscu. Bezpłatnie.', { max: 300 }),
    przycisk: s('Przycisk wyszukiwarki', 'Porównaj oferty', { max: 40 }),
  }),
  'glowna.sekcje': section('Strona główna', 'Nagłówki sekcji', '/', {
    oferty: s('Oferty: nagłówek', 'Jakie oferty porównujemy?'),
    ofertyLead: l('Oferty: wstęp', 'Wszystkie w jednym zestawieniu, z sumą ubezpieczenia i wyłączeniami.', { max: 300 }),
    ofertyPrzycisk: s('Oferty: przycisk', 'Zobacz ranking', { max: 40 }),
    rasy: s('Rasy: nagłówek', 'Ile kosztuje polisa dla Twojej rasy?'),
    rasyLead: l('Rasy: wstęp', 'Zaczynamy od ras o najwyższym ryzyku kosztownego leczenia.', { max: 300 }),
    koszty: s('Koszty leczenia: nagłówek', 'Ile może kosztować leczenie?'),
    kosztyLead: l('Koszty leczenia: wstęp', 'Orientacyjny koszt pierwszego roku w polskich klinikach.', { max: 300 }),
    kosztyPrzycisk: s('Koszty leczenia: przycisk', 'Wszystkie choroby', { max: 40 }),
  }),
  'glowna.zasady': section('Strona główna', 'Jak porównujemy', '/', {
    tytul: s('Nagłówek', 'Jak porównujemy?'),
    tytul1: s('Karta 1: tytuł', 'Koszty leczenia w złotówkach', { max: 80 }),
    tekst1: l('Karta 1: opis', 'Przy każdej rasie widzisz, ile kosztuje leczenie jej typowych chorób, a nie tylko ile wynosi składka.', { max: 400 }),
    tytul2: s('Karta 2: tytuł', 'Wyłączenia podane wprost', { max: 80 }),
    tekst2: l('Karta 2: opis', 'Wypisujemy zapisy OWU, które najczęściej blokują wypłatę: wady wrodzone, karencje i limity na leki.', { max: 400 }),
    tytul3: s('Karta 3: tytuł', 'Jawna kolejność', { max: 80 }),
    tekst3: l('Karta 3: opis', 'Ranking układamy z parametrów OWU. {prowizja}', { max: 400, vars: ['prowizja'] }),
  }),
  'glowna.pytania': section('Strona główna', 'Częste pytania', '/', {
    tytul: s('Nagłówek', 'Częste pytania'),
    pytanie1: s('Pytanie 1', 'Czy SpokojnyOgon jest ubezpieczycielem albo agentem?'),
    odpowiedz1: l('Odpowiedź 1', 'Nie. Porównujemy parametry polis i koszty leczenia. Nie zawieramy umów i nie doradzamy indywidualnie. Polisę kupujesz bezpośrednio na stronie ubezpieczyciela lub pośrednika.'),
    pytanie2: s('Pytanie 2', 'Skąd pochodzą koszty leczenia podane przy rasach?'),
    odpowiedz2: l('Odpowiedź 2', 'To orientacyjne widełki dla polskich przychodni i klinik weterynaryjnych, obejmujące diagnostykę, zabieg i opiekę po zabiegu. Zasady opisujemy na stronie „Jak liczymy ranking”.'),
    pytanie3: s('Pytanie 3', 'Jak ustalacie kolejność ofert w rankingu?'),
    odpowiedz3: l('Odpowiedź 3', 'Z parametrów zapisanych w OWU: najpierw suma ubezpieczenia, potem ochrona chorób przewlekłych i wad wrodzonych oraz długość karencji. {prowizja}', { vars: ['prowizja'] }),
    pytanie4: s('Pytanie 4', 'Czy muszę podać swoje dane, żeby zobaczyć porównanie?'),
    odpowiedz4: l('Odpowiedź 4', 'Nie. Wystarczy gatunek i wiek zwierzęcia. Dane osobowe podajesz dopiero ubezpieczycielowi, jeśli zdecydujesz się na zakup polisy.'),
  }),

  'ranking.start': section('Ranking i oferty', 'Ranking: początek strony', '/ranking/', {
    ...seo('Ranking ubezpieczeń zdrowotnych dla psa i kota {rok}', '{oferty} ofert ubezpieczenia psa i kota w jednym zestawieniu: suma ubezpieczenia, udział własny, karencje, choroby przewlekłe. Polisy i abonamenty weterynaryjne osobno.', 'Ranking ubezpieczeń zdrowotnych dla psa i kota', { title: ['rok'], description: ['oferty', 'rok'], h1: ['rok'] }),
    lead: l('Wstęp', 'Wszystkie oferty z naszej bazy rozpisane na te same parametry. Podaj gatunek i wiek, a pokażemy te, które przyjmą Twoje zwierzę.', { max: 400 }),
  }),
  'ranking.wybor': section('Ranking i oferty', 'Ranking: jak wybrać', '/ranking/', {
    zasady: s('Zasady: nagłówek', 'Jak liczymy ranking?'),
    tytul: s('Jak wybrać: nagłówek', 'Jak wybrać ubezpieczenie w 3 krokach?'),
    lead: l('Jak wybrać: wstęp', 'Trzy zapisy OWU najczęściej decydują o tym, czy polisa zapłaci.', { max: 300 }),
    tytul1: s('Krok 1: tytuł', 'Limit sumy ubezpieczenia', { max: 80 }),
    tekst1: l('Krok 1: opis', 'Operacja kręgosłupa, endoproteza biodra czy leczenie skrętu żołądka kosztują w Polsce 7 000–18 000 zł. Sprawdź, czy suma odnawia się co roku i czy każda wypłata jej nie pomniejsza.', { max: 500 }),
    tytul2: s('Krok 2: tytuł', 'Karencja ortopedyczna', { max: 80 }),
    tekst2: l('Krok 2: opis', 'Poza karencją na choroby wiele OWU ma osobną, dłuższą karencję na stawy i więzadła, np. 60 dni. U dużych ras i ras z problemem rzepki to najważniejszy zapis w umowie.', { max: 500 }),
    tytul3: s('Krok 3: tytuł', 'Choroby przewlekłe i wady wrodzone', { max: 80 }),
    tekst3: l('Krok 3: opis', 'Atopia, choroby serca i nerek trwają latami, a wady wrodzone są często wyłączone. Szukaj zapisu o chorobach przewlekłych i limicie na leki, a nie tylko niskiej składki.', { max: 500 }),
    pary: s('Porównania: nagłówek', 'Wahasz się między dwiema ofertami?'),
    paryLead: l('Porównania: wstęp', 'Zobacz je obok siebie, parametr po parametrze.', { max: 300 }),
  }),
  ubezpieczyciele: section('Ranking i oferty', 'Lista ubezpieczycieli', '/ubezpieczyciele/', {
    ...seo('Ubezpieczyciele psów i kotów — analiza OWU ofert w Polsce', 'Profile {oferty} ofert ubezpieczenia psa i kota w Polsce: mocne strony, haczyki w OWU, karencje, limity i dla kogo każda oferta ma sens.', 'Ubezpieczyciele psów i kotów w Polsce', { description: ['oferty'] }),
    lead: l('Wstęp', 'Każdą ofertę rozpisujemy na parametry z karty produktu i OWU: co pokrywa, czego nie obejmuje i komu pasuje. Kolejność jest alfabetyczna.', { max: 400 }),
  }),
  oferta: section('Ranking i oferty', 'Strona oferty', '/ubezpieczyciel/barkibu/', {
    komu: s('Karta: komu pasuje', 'Komu pasuje', { max: 60 }),
    abonamentTytul: s('Abonament: tytuł informacji', 'To abonament, nie sama polisa', { max: 100 }),
    abonament: l('Abonament: informacja', 'Część świadczeń to usługi w placówkach partnerskich, opłacane co miesiąc. Porównując go z polisami, dodaj obie opłaty.', { max: 400 }),
    parametry: s('Parametry: nagłówek', 'Warunki i limity'),
    zakres: s('Zakres: nagłówek', 'Mocne strony i ograniczenia'),
    rasy: s('Rasy: nagłówek', 'Dla jakich ras warto ją sprawdzić?'),
    rasyPolisa: l('Rasy: wstęp dla polis', 'Rasy, których typowe choroby najczęściej mieszczą się w zakresie polis kosztów leczenia.', { max: 300 }),
    rasyAbonament: l('Rasy: wstęp dla abonamentów', 'Abonament najlepiej pasuje do ras o niskim ryzyku chorób, gdy liczy się głównie profilaktyka.', { max: 300 }),
    porownania: s('Porównania: nagłówek', 'Porównaj z inną ofertą'),
  }),
  porownania: section('Ranking i oferty', 'Lista porównań', '/porownanie/', {
    ...seo('Porównania ubezpieczeń psa i kota 1:1', '{porownania} porównań ofert ubezpieczenia psa i kota parami: składka, suma, udział własny, karencje, choroby przewlekłe i OC obok siebie.', 'Porównania ubezpieczeń psa i kota', { description: ['porownania'] }),
    lead: r('Wstęp', 'Wybierz dwie oferty i zobacz je obok siebie, parametr po parametrze. Opisy każdej z nich są w dziale [Ubezpieczyciele](/ubezpieczyciele/).', { max: 400 }),
    lista: s('Lista: nagłówek', 'Wszystkie porównania'),
    listaLead: l('Lista: wstęp', 'Przy każdej ofercie podajemy, ile parametrów ma korzystniejszych od drugiej.', { max: 300 }),
  }),
  porownanie: section('Ranking i oferty', 'Strona porównania', '/porownanie/', {
    lead: l('Wstęp', 'Przy każdym parametrze zaznaczamy korzystniejszą wartość. To, która oferta pasuje lepiej, zależy od wieku, rasy i zdrowia zwierzęcia.', { max: 400 }),
    roznice: s('Różnice: nagłówek', 'Czym się różnią?'),
    parametry: s('Parametry: nagłówek', 'Parametry obok siebie'),
    wybor: s('Wybór: nagłówek', 'Którą wybrać?'),
    inne: s('Inne: nagłówek', 'Inne porównania'),
  }),

  gatunek: section('Rasy', 'Listy ras psów i kotów', '/ubezpieczenie-psa/', {
    ...seo('Ubezpieczenie {gatunek} według rasy — koszty i ryzyko', 'Składki, ryzyko weterynaryjne i koszty leczenia dla {rasy} ras {gatunki}. Wybierz rasę i porównaj polisy kosztów leczenia.', 'Ubezpieczenie {gatunek} według rasy', { title: ['gatunek', 'gatunki'], description: ['rasy', 'gatunek', 'gatunki'], h1: ['gatunek', 'gatunki'] }),
    lead: l('Wstęp', 'Wybierz rasę, a zobaczysz koszty leczenia jej typowych chorób, zapisy OWU, na które warto uważać, i oferty dla {gatunek}.', { max: 400, vars: ['gatunek', 'gatunki'] }),
    lista: s('Lista: nagłówek', 'Znajdź rasę {gatunek}', { vars: ['gatunek', 'gatunki'] }),
    ryzyko: r('Lista: wyjaśnienie ryzyka', 'Ryzyko łączy częstość chorób rasy, koszt ich leczenia i to, jak często OWU je wyłączają. [Jak je oceniamy](/metodologia/#ryzyko)', { max: 400 }),
  }),
  rasa: section('Rasy', 'Strona rasy', '/ubezpieczenie-psa/labrador-retriever/', {
    lead: l('Wstęp', 'Sprawdź, ile kosztuje polisa i leczenie typowych chorób rasy {rasa}, i które zapisy OWU mogą zablokować wypłatę.', { max: 400, vars: ['rasa'] }),
    najdrozsze: s('Najdroższe leczenie: nagłówek', 'Które leczenie kosztuje najwięcej?'),
    najdrozszeLead: l('Najdroższe leczenie: wstęp', 'Trzy najdroższe choroby typowe dla tej rasy, ceny w polskich klinikach.', { max: 300 }),
    oferty: s('Oferty: nagłówek', 'Które oferty przyjmą {gatunek}?', { vars: ['gatunek'] }),
    kalkulator: s('Kalkulator: nagłówek', 'Czy polisa się opłaca?'),
    kalkulatorLead: l('Kalkulator: wstęp', 'Porównaj składkę z kosztem jednej choroby typowej dla rasy {rasa}.', { max: 300, vars: ['rasa'] }),
    choroby: s('Choroby: nagłówek', 'Najczęstsze choroby {rasy}', { vars: ['rasy'], hint: '{rasy} to nazwa rasy w dopełniaczu, np. „labradora”.' }),
    chorobyLead: l('Choroby: wstęp', 'Koszty są orientacyjne. O wypłacie decydują zapisy OWU konkretnej polisy.', { max: 300 }),
    owu: s('OWU: nagłówek', 'Na co uważać w OWU?'),
    owuLead: l('OWU: wstęp', 'Zapisy, które przy tej rasie najczęściej decydują o odmowie wypłaty.', { max: 300 }),
    podobne: s('Inne rasy: nagłówek', 'Sprawdź też inne rasy'),
  }),

  choroby: section('Choroby', 'Lista chorób', '/choroby/', {
    ...seo('Choroby psów i kotów — koszty leczenia i ubezpieczenie', 'Koszty leczenia {choroby} najdroższych chorób psów i kotów w Polsce: diagnostyka, operacje, leki. Kiedy polisa pokrywa leczenie, a kiedy OWU je wyłączają.', 'Choroby psów i kotów: koszty leczenia i ubezpieczenie', { description: ['choroby'] }),
    lead: l('Wstęp', 'Rozbijamy rachunek z polskiej kliniki na pozycje i pokazujemy, które zapisy OWU decydują o wypłacie.', { max: 400 }),
    lista: s('Lista: nagłówek', 'Choroby według specjalizacji'),
    wyjasnienie: r('Lista: skąd koszty', 'Pierwszy rok leczenia to diagnostyka, zabieg i roczny koszt leków. Gdy są dwie metody, liczymy droższą, a profilaktyki nie wliczamy. [Skąd mamy koszty](/metodologia/#koszty)', { max: 500 }),
  }),
  choroba: section('Choroby', 'Strona choroby', '/choroby/dysplazja-stawow-biodrowych/', {
    koszty: s('Koszty: nagłówek', 'Ile kosztuje leczenie?'),
    kosztyLead: l('Koszty: wstęp', 'Orientacyjne ceny w polskich klinikach.', { max: 300 }),
    kosztyUwaga: l('Koszty: uwaga pod tabelą', 'Górna granica pierwszego roku zakłada pełne leczenie: z dwóch metod liczymy droższą, a profilaktyki nie wliczamy.', { max: 400 }),
    odmowa: s('Polisa: nagłówek karty o odmowie', 'Kiedy ubezpieczyciel może odmówić'),
    oferty: s('Oferty: nagłówek', 'Które oferty przyjmą {gatunek}?', { vars: ['gatunek'] }),
    rasy: s('Rasy: nagłówek', 'Które rasy chorują częściej?'),
    inne: s('Inne choroby: nagłówek', 'Sprawdź też inne choroby'),
  }),

  poradnik: section('Poradnik', 'Lista i strona wpisu', '/blog/', {
    ...seo('Poradnik: ubezpieczenie i leczenie psa i kota', 'Jak czytać OWU, ile kosztuje leczenie i co zrobić po odmowie wypłaty. Praktyczne teksty dla opiekunów psów i kotów.', 'Poradnik dla opiekunów psów i kotów'),
    lead: l('Wstęp', 'Piszemy o polisach, kosztach leczenia i sytuacjach, w których liczy się czas. Przy danych prawnych i medycznych podajemy źródła.', { max: 400 }),
    pustyTytul: s('Brak wpisów: nagłówek', 'Nie ma jeszcze wpisów'),
    pusty: l('Brak wpisów: opis', 'Pierwsze teksty pojawią się wkrótce.', { max: 300 }),
    wSkrocie: s('Wpis: nagłówek podsumowania', 'W skrócie', { max: 60 }),
    kalkulator: s('Wpis: nagłówek kalkulatora', 'Czy polisa się opłaca?'),
    oferty: s('Wpis: nagłówek zachęty', 'Porównaj polisy'),
    ofertyPrzycisk: s('Wpis: przycisk zachęty', 'Zobacz ranking', { max: 40 }),
    inne: s('Wpis: nagłówek innych wpisów', 'Przeczytaj też'),
  }),

  'metodologia.start': section('Jak liczymy ranking', 'Początek strony i ocena', '/metodologia/', {
    ...seo('Metodologia — skąd pochodzą dane o polisach i kosztach', 'Jak zbieramy parametry polis z OWU, jak szacujemy koszty leczenia w PLN, co oznacza skala ryzyka 1–5 i na jakich założeniach działa kalkulator.', 'Metodologia'),
    lead: l('Wstęp', 'Piszemy, skąd mamy liczby, jak powstaje ranking i gdzie kończy się dokładność naszych danych.', { max: 400 }),
    ocenaTytul: s('Ocena: nagłówek', 'Jak liczymy ranking'),
    ocena: l('Ocena: wstęp', 'Ocena zakresu ma od 0 do 100 punktów. Liczymy ją z parametrów zapisanych w OWU. Nie wpływa na nią ani cena, którą widzisz osobno, ani prowizja.', { hint: 'Ten tekst widać także pod rankingiem. Opisuje sposób liczenia, więc zmieniaj go razem z zasadami.' }),
    ocenaUwaga: l('Ocena: polisy i abonamenty', 'Polisy i abonamenty weterynaryjne układamy w osobnych listach, bo to różne produkty.', { max: 400 }),
  }),
  'metodologia.dane': section('Jak liczymy ranking', 'Dane, koszty i ryzyko', '/metodologia/', {
    polisyTytul: s('Polisy: nagłówek', 'Dane o polisach'),
    polisy: r('Polisy: treść nad tabelą', 'Sumę ubezpieczenia, udział własny, karencje, limit wieku i zakres ochrony przepisujemy z ogólnych warunków ubezpieczenia (OWU), kart produktu i stron ubezpieczycieli.\n\nOfertę oznaczamy jako sprawdzoną dopiero wtedy, gdy każdy parametr potwierdzimy w aktualnym dokumencie. Do tego czasu przy ofercie piszemy, co jest jeszcze do potwierdzenia.'),
    kosztyTytul: s('Koszty: nagłówek', 'Koszty leczenia'),
    koszty: r('Koszty: treść', 'Podajemy przedział dla całego leczenia: diagnostyki, zabiegu lub terapii i opieki po zabiegu w polskich przychodniach i klinikach. Dolna granica to prostsze przypadki i mniejsze miejscowości, górna to kliniki specjalistyczne w dużych miastach i powikłania.\n\n- **Jednorazowo:** jeden zabieg albo zamknięte leczenie, np. operacja.\n- **Rocznie:** rok leczenia choroby przewlekłej, czyli leki, kontrole i dieta lecznicza.\n\nKwoty są orientacyjne. Rachunek w Twojej klinice może być inny. Datę ostatniej zmiany znajdziesz przy każdej rasie i chorobie.'),
    ryzykoTytul: s('Ryzyko: nagłówek', 'Skala ryzyka od 1 do 5'),
    ryzyko: r('Ryzyko: treść nad skalą', 'To nasza ocena redakcyjna. Łączy częstość chorób typowych dla rasy, koszt ich leczenia i to, jak często ubezpieczyciele wyłączają je z ochrony. Ubezpieczyciele nie używają jej do liczenia składek.'),
    ryzykoUwaga: r('Ryzyko: treść pod skalą', 'Składka przy rasie to orientacyjny przedział dla polisy kosztów leczenia, a nie oferta. Dokładną kwotę poda ubezpieczyciel.'),
  }),
  'metodologia.zasady': section('Jak liczymy ranking', 'Kalkulator, zarobki i błędy', '/metodologia/', {
    kalkulatorTytul: s('Kalkulator: nagłówek', 'Kalkulator na stronie rasy'),
    kalkulator: r(
      'Kalkulator: treść',
      'Kalkulator zestawia roczną składkę z kosztem leczenia jednej choroby typowej dla rasy. Liczy od środka przedziału kosztów i przyjmuje stałe założenia:\n\n- Składka w wariancie podstawowym to dolna granica przedziału dla rasy, w rozszerzonym górna. Mnożnik wieku: {mnoznik_mlody} do 1 roku, {mnoznik_dorosly} od 1 do 7 lat, {mnoznik_senior} od 8 lat.\n- Polisa zwraca {zwrot}% kosztów, a {udzial}% to udział własny.\n- Roczny limit zwrotu to {limit_podstawowy} w wariancie podstawowym i {limit_rozszerzony} w rozszerzonym.\n- Wariant podstawowy nie obejmuje chorób, które OWU często wyłączają.\n\nWynik dotyczy roku, w którym zwierzę zachoruje. Nie uwzględnia lat bez leczenia ani zmiany składki z wiekiem.',
      { vars: ['mnoznik_mlody', 'mnoznik_dorosly', 'mnoznik_senior', 'zwrot', 'udzial', 'limit_podstawowy', 'limit_rozszerzony'], hint: 'Liczby w klamrach pochodzą z ustawień kalkulatora.' },
    ),
    zarobkiTytul: s('Zarobki: nagłówek', 'Na czym zarabiamy'),
    zarobki: r(
      'Zarobki: treść',
      '{prowizja}\n\n- Nie przyjmujemy opłat za miejsce w zestawieniu ani za treść opisu oferty.\n- {zasada_prowizji}\n- Wyłączenia i ograniczenia opisujemy tak samo u wszystkich ubezpieczycieli.\n- Nie jesteśmy ubezpieczycielem ani agentem. Umowę zawierasz bezpośrednio z ubezpieczycielem albo pośrednikiem.',
      { vars: ['prowizja', 'zasada_prowizji'], hint: 'Teksty w klamrach zmienią się same po włączeniu linków partnerskich.' },
    ),
    bledyTytul: s('Błędy: nagłówek', 'Aktualizacje i błędy'),
    bledy: r('Błędy: treść', 'Ubezpieczyciele zmieniają OWU i składki. Gdy dowiadujemy się o zmianie dokumentu, sprawdzamy parametry oferty od nowa.'),
  }),

  'prywatnosc.start': section('Polityka prywatności', 'Początek i dane', '/polityka-prywatnosci/', {
    ...seo('Polityka prywatności', 'Jakie dane przetwarza serwis {serwis}, w jakim celu, komu je powierzamy i jakie prawa przysługują Ci na podstawie RODO.', 'Polityka prywatności', { description: ['serwis'] }),
    lead: l('Wstęp', 'Nie zakładasz u nas konta i nie prosimy o dane osobowe. Przetwarzamy tylko to, co jest potrzebne, żeby pokazać Ci stronę.', { max: 400 }),
    dane: r(
      'Jakie dane przetwarzamy',
      '- **Dane techniczne połączenia:** adres IP, typ przeglądarki, czas i adres odwiedzonej strony. Zapisuje je dostawca hostingu, aby wyświetlić stronę i chronić ją przed atakami. Podstawa: prawnie uzasadniony interes administratora (art. 6 ust. 1 lit. f RODO).\n- **Wyszukiwarka polis:** gatunek, rasa i wiek zwierzęcia trafiają do adresu strony z wynikami. Nie łączymy ich z Twoją osobą i nie prosimy o imię, telefon ani e-mail.\n- **Korespondencja:** jeśli do nas napiszesz, przetwarzamy Twój adres e-mail i treść wiadomości, aby odpowiedzieć. Podstawa: art. 6 ust. 1 lit. f RODO.\n- **Przejścia do ofert:** gdy otwierasz ofertę, zapisujemy jej nazwę, miejsce przycisku, adres naszej strony i czas. Bez adresu IP i bez identyfikatora, więc nie wiemy, kto to był.\n- **Ochrona przed nadużyciami:** adres IP zamieniamy na skrót z tajnym kluczem, który zmienia się codziennie. Służy tylko do ograniczania liczby żądań i znika najpóźniej po dwóch dniach. Podstawa: art. 6 ust. 1 lit. f RODO.\n\nNie profilujemy i nie podejmujemy wobec Ciebie zautomatyzowanych decyzji.',
      { hint: 'To tekst prawny. Zmieniaj go tylko wtedy, gdy zmienia się sposób przetwarzania danych.' },
    ),
    doradca: r('AI Doradca', 'Pytanie do AI Doradcy, wcześniejsze wiadomości z tej rozmowy i adres strony, na której ją prowadzisz, trafiają do modelu AI firmy Anthropic, PBC (USA), który przygotowuje odpowiedź. Przed wysłaniem automatycznie usuwamy adresy e-mail i długie numery, ale nie rozpoznamy każdej danej osobowej, dlatego nie podawaj ich w rozmowie.\n\nTreść pytania, jego temat i liczbę pokazanych ofert przechowujemy przez 180 dni, aby poprawiać porównanie. Nie zapisujemy przy nich adresu IP ani odpowiedzi. Rozmowa znika, gdy zamkniesz kartę. Podstawa: art. 6 ust. 1 lit. f RODO.\n\nOdpowiedzi tworzy automat i mogą zawierać błędy. Nie są poradą ubezpieczeniową ani decyzją wobec Ciebie. [Polityka prywatności Anthropic](https://www.anthropic.com/legal/privacy)'),
    pomiar: r('Pomiar kliknięć i przewijania', 'Działa tylko wtedy, gdy się zgodzisz. Zapisujemy miejsce kliknięcia na stronie, nazwę klikniętego elementu, rodzaj urządzenia (komputer albo telefon) i to, jak daleko ktoś przewinął stronę. Z pól formularza nie zapisujemy żadnej treści. Nie zapisujemy adresu IP i nie nadajemy Ci identyfikatora. Dane zostają w naszej bazie i kasujemy je po 60 dniach.\n\nZgodę możesz wycofać w każdej chwili przyciskiem „Ustawienia prywatności” w stopce. Podstawa: art. 6 ust. 1 lit. a RODO. Jeśli Twoja przeglądarka wysyła sygnał „Global Privacy Control”, nie pytamy o zgodę i nie mierzymy, dopóki nie włączysz pomiaru w ustawieniach.'),
    cookies: r('Pliki cookie i pamięć przeglądarki', 'Nie używamy plików cookie do analityki ani reklam. Twoją odpowiedź na pytanie o zgodę zapisujemy w pamięci przeglądarki na 180 dni, żeby nie pytać ponownie. Dostawca hostingu może zapisać techniczny plik cookie, który chroni stronę przed botami. Jest niezbędny do jej działania.'),
  }),
  'prywatnosc.prawa': section('Polityka prywatności', 'Linki, odbiorcy i prawa', '/polityka-prywatnosci/', {
    oferty: r('Linki do ofert', 'Przycisk „Zobacz ofertę” prowadzi na stronę ubezpieczyciela albo pośrednika. Od tego momentu Twoje dane przetwarza ta firma, według własnej polityki prywatności. Nie przekazujemy jej żadnych danych o Tobie.'),
    odbiorcy: r(
      'Komu powierzamy dane',
      'Stronę utrzymuje {hosting} ([polityka prywatności dostawcy]({hosting_adres})). Dostawca może przetwarzać dane poza Europejskim Obszarem Gospodarczym, w tym w USA, na podstawie mechanizmów przewidzianych w RODO: decyzji Komisji Europejskiej o odpowiednim stopniu ochrony albo standardowych klauzul umownych.\n\nPytania do AI Doradcy przetwarza Anthropic, PBC z siedzibą w USA, na tych samych zasadach.\n\nLogi serwera przechowuje przez okres, który sam określa. Korespondencję usuwamy po zakończeniu sprawy.',
      { vars: ['hosting', 'hosting_adres'] },
    ),
    prawa: r('Twoje prawa', 'Możesz:\n\n- uzyskać dostęp do swoich danych i ich kopię,\n- poprawić je albo usunąć,\n- ograniczyć ich przetwarzanie,\n- wnieść sprzeciw wobec przetwarzania opartego na prawnie uzasadnionym interesie,\n- złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych.'),
    zmiany: r('Zmiany tej strony', 'Gdy zmienimy sposób przetwarzania danych, np. dodamy formularz albo nowego dostawcę, zaktualizujemy ten tekst i datę na górze.'),
  }),
};

type Texts = typeof TEXTS;
export type TextKey = { [S in keyof Texts & string]: `${S}.${keyof Texts[S]['fields'] & string}` }[keyof Texts & string];

export interface TextEntry extends TextField {
  key: TextKey;
  section: string;
}
export const TEXT_ENTRIES: TextEntry[] = Object.entries(TEXTS).flatMap(([id, part]) => Object.entries(part.fields as Record<string, TextField>).map(([name, f]) => ({ ...f, key: `${id}.${name}` as TextKey, section: id })));
export const TEXT_SECTIONS = Object.entries(TEXTS).map(([id, { group, label, page }]) => ({ id, group, label, page: page as string | null }));
const byKey = new Map<string, TextEntry>(TEXT_ENTRIES.map((e) => [e.key, e]));
export const textEntry = (key: string): TextEntry | undefined => byKey.get(key);

export type Vars = Record<string, string | number>;
export type Translate = (key: TextKey, vars?: Vars) => string;
/** Zmienione wartości mają pierwszeństwo, a pole bez zmiany bierze tekst z rejestru. */
export const translator = (changed: Record<string, string>): Translate => (key, vars = {}) =>
  (changed[key] ?? byKey.get(key)!.default).replace(/\{([a-z_]+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));

/** Powód, dla którego tekstu nie można zapisać. */
export function textProblem(entry: TextEntry, value: string): string | null {
  if (!value.trim()) return 'Pole nie może być puste. Aby wrócić do pierwotnego tekstu, przywróć domyślny.';
  if (value.length > entry.max) return `Tekst jest za długi: ${value.length} z ${entry.max} znaków.`;
  if (entry.kind === 'short' && /[\r\n]/.test(value)) return 'To pole ma jeden wiersz.';
  const unknown = [...value.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]!).filter((v) => !entry.vars.includes(v));
  if (unknown.length > 0) return `Nieznany znacznik {${unknown[0]}}. ${entry.vars.length > 0 ? `Możesz użyć: ${entry.vars.map((v) => `{${v}}`).join(', ')}.` : 'To pole nie ma znaczników.'}`;
  return null;
}
