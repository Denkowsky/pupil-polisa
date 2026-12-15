import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import { Accordion } from '@/components/ui/accordion';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card, CardLink } from '@/components/ui/card';
import { Checkbox, ChoicePills, Radio, Switch } from '@/components/ui/choice';
import { SelectField, TextAreaField, TextField } from '@/components/ui/field';
import { Breadcrumbs, Pagination } from '@/components/ui/navigation';
import { Notice } from '@/components/ui/notice';
import { RankingRow } from '@/components/ui/ranking';
import { EmptyState, LoadingRows } from '@/components/ui/states';
import { COLORS, TEXT_PAIRS, hexOf } from '@/config/colors';
import { contrastRatio } from '@/lib/contrast';
import { BusyDemo, DialogDemo, FormDemo } from './demos';

export const metadata: Metadata = { title: 'Biblioteka komponentów | SpokojnyOgon', robots: { index: false, follow: false } };

const SECTIONS = [
  ['logo', 'Logo'], ['kolory', 'Kolory'], ['typografia', 'Typografia'], ['przyciski', 'Przyciski'], ['pola', 'Pola formularza'], ['wybor', 'Wybór'],
  ['wyszukiwarka', 'Formularz na ciemnym tle'], ['karty', 'Karty i odznaki'], ['ranking', 'Ranking'], ['komunikaty', 'Komunikaty'],
  ['tresc', 'Pytania i tabela'], ['nawigacja', 'Nawigacja'], ['okna', 'Okno i stany list'],
] as const;

function Section({ id, lead, children }: { id: (typeof SECTIONS)[number][0]; lead?: string; children: ReactNode }) {
  const index = SECTIONS.findIndex(([key]) => key === id);
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={index % 2 ? 'sekcja sekcja-mgla' : 'sekcja'}>
      <div className="kontener">
        <h2 id={`${id}-h`}>{SECTIONS[index]![1]}</h2>
        {lead && <p className="lead mt-2">{lead}</p>}
        <div className="mt-6 grid gap-8">{children}</div>
      </div>
    </section>
  );
}

function Sample({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0"><p className="drobny mb-2">{label}</p>{children}</div>;
}

const BUTTON_STATES = [['Domyślny', undefined], ['Hover', 'hover'], ['Active', 'active'], ['Fokus', 'focus']] as const;
const FIELD = { defaultValue: '4' };

export default function Library() {
  return (
    <>
      <div className="na-ciemnym bg-szary text-white">
        <div className="kontener sekcja">
          <Logo tone="negatyw" width={260} />
          <h1 className="mt-8">Biblioteka komponentów</h1>
          <p className="mt-3 max-w-[800px] text-[19px] leading-[30px] text-jasny">Wszystkie elementy strony i panelu w każdym stanie, zgodnie z brandbookiem v1. Nazwy ubezpieczycieli i ceny to przykładowe dane.</p>
          <nav aria-label="Sekcje biblioteki" className="mt-6 flex flex-wrap gap-2">
            {SECTIONS.map(([id, name]) => <a key={id} className="skrot" href={`#${id}`}>{name}</a>)}
          </nav>
        </div>
      </div>

      <Section id="logo" lead="Krzywe pochodzą wprost z brandbooka. Logo poziome węższe niż 140 px samo zamienia się w znak na plakietce.">
        <div className="grid gap-5 md:grid-cols-3">
          {([
            ['Poziome, podstawowe', 'bg-mleko', <Logo key="a" width={230} />],
            ['Negatyw na szarym niebieskim', 'bg-szary', <Logo key="b" tone="negatyw" width={230} />],
            ['Podstawowe na srebrze', 'bg-srebro', <Logo key="c" width={230} />],
            ['Napis z S-ogonem', 'bg-mleko', <Logo key="d" form="napis" width={225} />],
            ['Monochromatyczne, czarne', 'bg-white', <Logo key="e" tone="czarne" width={230} />],
            ['Monochromatyczne, białe', 'bg-atrament', <Logo key="f" tone="biale" width={230} />],
            ['Znak na plakietce', 'bg-mleko', <Logo key="g" form="plakietka" width={96} />],
            ['Znak bez plakietki', 'bg-mleko', <Logo key="h" form="znak" width={88} />],
          ] as const).map(([name, bg, logo]) => (
            <Card key={name}>
              <div className={`grid h-40 place-content-center rounded-pole border border-linia ${bg}`}>{logo}</div>
              <h3 className="mt-4">{name}</h3>
            </Card>
          ))}
        </div>
        <Card className="flex flex-wrap items-end gap-6">
          {[96, 64, 32, 24, 16].map((size) => <div key={size} className="grid justify-items-center gap-2"><Logo form="plakietka" width={size} label="" /><span className="drobny">{size} px</span></div>)}
          <div className="grid justify-items-center gap-2"><Logo width={140} label="" /><span className="drobny">min. 140 px</span></div>
          <div className="grid justify-items-center gap-2"><Logo width={48} label="" /><span className="drobny">poniżej 140 px</span></div>
        </Card>
      </Section>

      <Section id="kolory" lead="Szary niebieski prowadzi, rudy podpowiada akcję. Czerwień służy tylko do ostrzeżeń.">
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {Object.entries(COLORS).map(([token, color]) => (
            <li key={token} className="overflow-hidden rounded-karta border border-linia bg-white">
              <div className="h-20 border-b border-linia" style={{ background: color.hex }} />
              <div className="p-4"><p className="font-display text-[16px] leading-6 font-bold">{color.name}</p><p className="drobny uppercase">{color.hex}</p><p className="mt-1 text-[14px] leading-5">{color.use}</p></div>
            </li>
          ))}
        </ul>
        <div className="overflow-x-auto" role="region" aria-label="Kontrast par kolorów" tabIndex={0}>
          <table className="tabela min-w-[560px]">
            <thead><tr><th scope="col">Przykład</th><th scope="col">Do czego</th><th scope="col">Kontrast</th></tr></thead>
            <tbody>
              {TEXT_PAIRS.map((pair) => (
                <tr key={pair.label}>
                  <td><span className={`inline-block rounded-etykieta border border-linia px-2.5 py-1 font-semibold ${pair.min === 3 ? 'text-[24px]' : ''}`} style={{ color: hexOf(pair.text), background: hexOf(pair.background) }}>129 zł</span></td>
                  <td>{pair.label}</td>
                  <td><strong>{contrastRatio(hexOf(pair.text), hexOf(pair.background)).toFixed(1).replace('.', ',')}:1</strong> · AA</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="typografia" lead="Plus Jakarta Sans w nagłówkach i cenach, Inter w treści. Na telefonie H1 ma 34/38, a H2 26/30.">
        <dl className="grid gap-5">
          {([
            ['H1 · 48/52 · 800', <p key="1" className="font-display text-[34px] leading-[38px] font-extrabold tracking-[-0.01em] md:text-[48px] md:leading-[52px]">Najlepsze ubezpieczenie dla psa</p>],
            ['H2 · 32/36 · 800', <p key="2" className="font-display text-[26px] leading-[30px] font-extrabold tracking-[-0.01em] md:text-[32px] md:leading-[36px]">Co pokrywa polisa dla kota?</p>],
            ['H3 · 20/26 · 700', <p key="3" className="font-display text-[20px] leading-[26px] font-bold tracking-[-0.01em]">Leczenie po wypadku</p>],
            ['Tekst · 17/27 · 400', <p key="4">Porównaj zakres, limity i wyłączenia w jednym miejscu, zanim cokolwiek podpiszesz. <Link className="link" href="/metodologia/">Jak liczymy ranking</Link></p>],
            ['Cena · 22 · 800', <p key="5" className="cena">29,90 zł / mies.</p>],
            ['Drobny druk · 13/19 · 400', <p key="6" className="text-[13px] leading-[19px]">Ceny orientacyjne, pobrane od ubezpieczycieli 1 grudnia.</p>],
          ] as const).map(([name, sample]) => <div key={name} className="border-b border-linia pb-5"><dt className="drobny mb-1">{name}</dt><dd>{sample}</dd></div>)}
        </dl>
      </Section>

      <Section id="przyciski" lead="Na jednym widoku jest jeden rudy przycisk. Pozostałe działania są drugorzędne albo tekstowe.">
        {([['Akcja', 'akcja', 'Porównaj oferty'], ['Drugorzędny', 'drugi', 'Zobacz warunki'], ['Tekstowy', 'tekst', 'Wyczyść wybór']] as const).map(([name, variant, label]) => (
          <div key={variant}>
            <h3 className="mb-3">{name}</h3>
            <div className="flex flex-wrap gap-x-5 gap-y-4">
              {BUTTON_STATES.map(([state, value]) => <Sample key={state} label={state}><Button variant={variant} data-state={value}>{label}</Button></Sample>)}
              <Sample label="Disabled"><Button variant={variant} disabled>{label}</Button></Sample>
              <Sample label="W trakcie"><Button variant={variant} busy busyLabel="Zapisuję…">{label}</Button></Sample>
              <Sample label="Mały"><Button variant={variant} size="maly">{label}</Button></Sample>
            </div>
          </div>
        ))}
        <Sample label="Kliknij, żeby zobaczyć zapis"><BusyDemo /></Sample>
      </Section>

      <Section id="pola" lead="Błąd podpowiada, co wpisać, i ma ikonę, więc nie opiera się na samym kolorze.">
        <div className="grid gap-5 md:grid-cols-3">
          <TextField label="Domyślne" hint="Pełne lata, bez miesięcy." {...FIELD} />
          <TextField label="Hover" data-state="hover" {...FIELD} />
          <TextField label="Fokus" data-state="focus" {...FIELD} />
          <TextField label="Z błędem" defaultValue="cztery" error="Podaj wiek psa w latach, np. 4." />
          <TextField label="Disabled" disabled {...FIELD} />
          <TextField label="Puste" placeholder="np. 4" required={false} />
          <SelectField label="Lista" defaultValue="labrador"><option value="labrador">Labrador</option><option value="beagle">Beagle</option></SelectField>
          <SelectField label="Lista z błędem" defaultValue="" error="Wybierz rasę z listy."><option value="">Wybierz rasę</option><option value="beagle">Beagle</option></SelectField>
          <TextAreaField label="Dłuższy tekst" defaultValue="Opis warunków polisy." />
        </div>
      </Section>

      <Section id="wybor">
        <div className="grid gap-6 md:grid-cols-2">
          <ChoicePills legend="Przełącznik Pies / Kot" name="gatunek-wzor" defaultValue="pies" options={[{ value: 'pies', label: 'Pies' }, { value: 'kot', label: 'Kot' }, { value: 'inne', label: 'Disabled', disabled: true }]} />
          <Sample label="Filtry (hover, fokus)"><div className="flex flex-wrap gap-2"><button type="button" className="pigulka" aria-pressed="true">Wszystkie</button><button type="button" className="pigulka" data-state="hover">Hover</button><button type="button" className="pigulka" data-state="focus">Fokus</button></div></Sample>
          <Sample label="Pola wyboru"><div className="grid"><Checkbox defaultChecked>Leczenie chorób przewlekłych</Checkbox><Checkbox>Wady wrodzone</Checkbox><Checkbox data-state="focus">Fokus</Checkbox><Checkbox disabled>Niedostępne dla kotów</Checkbox><Checkbox disabled defaultChecked>Zaznaczone i zablokowane</Checkbox></div></Sample>
          <div className="grid content-start gap-4">
            <Sample label="Jedna odpowiedź"><div className="grid"><Radio name="limit" defaultChecked>Limit do 10 000 zł</Radio><Radio name="limit">Limit do 20 000 zł</Radio><Radio name="limit" disabled>Niedostępny limit</Radio></div></Sample>
            <Sample label="Włącznik"><div className="grid"><Switch defaultChecked>Pokaż tylko polisy</Switch><Switch>Pokaż abonamenty</Switch><Switch disabled>Zablokowany</Switch></div></Sample>
          </div>
        </div>
      </Section>

      <Section id="wyszukiwarka" lead="Układ z makiety w brandbooku, z rudym przyciskiem. Wyślij pusty formularz, żeby zobaczyć błędy.">
        <div className="na-ciemnym rounded-panel bg-szary p-5 text-white md:p-12">
          <p className="font-display text-[34px] leading-[38px] font-extrabold tracking-[-0.01em] md:text-[48px] md:leading-[52px]">Znajdź polisę dla psa lub kota</p>
          <p className="my-5 text-jasny">Porównaj zakres, limity i cenę w jednym miejscu. Bezpłatnie.</p>
          <FormDemo />
          <div className="mt-4 flex flex-wrap gap-2">
            <Link className="skrot" href="/ubezpieczenie-psa/labrador-retriever/">Polisa dla labradora</Link>
            <Link className="skrot" data-state="hover" href="/ubezpieczenie-kota/">Hover</Link>
            <Link className="skrot" data-state="active" href="/choroby/">Active</Link>
            <Link className="skrot" data-state="focus" href="/ranking/">Fokus</Link>
          </div>
          <p className="mt-8 font-display text-[56px] leading-none font-extrabold text-rudy">5</p>
          <p className="mt-2 text-[14px] text-jasny">Duża liczba w Rudym: tylko od 24 px i tylko na szarym niebieskim.</p>
        </div>
      </Section>

      <Section id="karty">
        <div className="grid gap-5 md:grid-cols-3">
          <Card><h3>Biała</h3><p className="mt-1.5 text-[16px] leading-[26px]">Podstawowa karta z ramką, bez cienia.</p></Card>
          <Card tone="wyrozniona"><h3>Wyróżniona</h3><p className="mt-1.5 text-[16px] leading-[26px]">Ruda ramka 2 px. Najwyżej jedna w grupie.</p></Card>
          <Card tone="morela"><h3>Morela</h3><p className="mt-1.5 text-[16px] leading-[26px]">Porady weterynaryjne i wpisy z bloga.</p></Card>
          <Card tone="srebro"><h3>Srebro</h3><p className="mt-1.5 text-[16px] leading-[26px]">Tło wspierające, np. podsumowania.</p></Card>
          <CardLink href="/choroby/"><h3>Karta jako link</h3><p className="mt-1.5 text-[16px] leading-[26px]">Cała powierzchnia jest klikalna.</p></CardLink>
          <CardLink href="/choroby/" data-state="hover"><h3>Karta, hover</h3><p className="mt-1.5 text-[16px] leading-[26px]">Ramka zmienia kolor na szary niebieski.</p></CardLink>
        </div>
        <div className="flex flex-wrap gap-2"><Badge tone="rudy">Najwyższy limit</Badge><Badge>Polisa</Badge><Badge tone="morela">Porada</Badge><StatusBadge status="opublikowane" /><StatusBadge status="szkic" /><StatusBadge status="zaplanowane" /><StatusBadge status="wycofane" /></div>
      </Section>

      <Section id="ranking" lead="Gdy ubezpieczyciel nie podaje ceny, mówimy to wprost.">
        <div className="grid gap-5 md:grid-cols-2">
          <Card className="p-5">
            <h3>Ranking polis dla psa</h3>
            <p className="drobny mt-1">Pies, 4 lata, 25 kg · leczenie do 10 000 zł</p>
            <ol className="mt-2">
              <RankingRow position={1} name="Ubezpieczyciel A · Pakiet Komfort" score={92} price={29.9} />
              <RankingRow position={2} name="Ubezpieczyciel B · Opieka Plus" score={86} price={34.5} />
              <RankingRow position={3} name="Ubezpieczyciel C · Pies Start" score={74} price={undefined} />
            </ol>
            <p className="drobny mt-4">Zarabiamy prowizję od części ofert. Nie wpływa ona na kolejność w rankingu. <Link className="link" href="/metodologia/">Jak liczymy ranking</Link></p>
          </Card>
          <Card tone="wyrozniona" className="self-start">
            <Badge tone="rudy">Najwyższy limit</Badge>
            <ol className="mt-1"><RankingRow position={1} name="Ubezpieczyciel A · Pakiet Komfort" score={92} price={29.9} action={<div className="flex flex-wrap gap-2"><ButtonLink href="/ranking/">Zobacz ofertę</ButtonLink><ButtonLink variant="drugi" href="/porownanie/">Porównaj</ButtonLink></div>} /></ol>
          </Card>
        </div>
      </Section>

      <Section id="komunikaty">
        <div className="grid gap-4">
          <Notice tone="ostrzezenie" title="Ta polisa nie pokrywa leczenia zębów.">Jeśli to dla Ciebie ważne, zobacz oferty B i D.</Notice>
          <Notice tone="informacja">Zarabiamy prowizję od części ofert. Kolejność w rankingu od niej nie zależy.</Notice>
          <Notice tone="sukces">Zapisano szkic. Na stronie nadal jest poprzednia wersja.</Notice>
          <Notice tone="porada" title="Porada">Karencja to czas od podpisania umowy, w którym ochrona jeszcze nie działa.</Notice>
        </div>
      </Section>

      <Section id="tresc">
        <Accordion label="Przykładowe pytania" items={[{ question: 'Ile kosztuje sterylizacja kotki?', answer: 'Cena zależy od miasta i kliniki. Na blogu podajemy widełki razem ze źródłem i datą sprawdzenia.' }, { question: 'Kiedy zaczyna działać polisa?', answer: 'Po karencji. Dla wypadków jest zwykle krótsza niż dla chorób, a jej długość w dniach podajemy przy każdej ofercie.' }]} />
        <div className="overflow-x-auto" role="region" aria-label="Przykładowa tabela" tabIndex={0}>
          <table className="tabela min-w-[480px]">
            <thead><tr><th scope="col">Parametr</th><th scope="col">Oferta A</th><th scope="col">Oferta B</th></tr></thead>
            <tbody><tr><th scope="row">Suma ubezpieczenia</th><td>10 000 zł</td><td>20 000 zł</td></tr><tr><th scope="row">Karencja na choroby</th><td>14 dni</td><td>30 dni</td></tr><tr><th scope="row">Udział własny</th><td>20%</td><td>nie podano</td></tr></tbody>
          </table>
        </div>
      </Section>

      <Section id="nawigacja">
        <Breadcrumbs items={[{ name: 'Strona główna', path: '/' }, { name: 'Ubezpieczenie psa', path: '/ubezpieczenie-psa/' }, { name: 'Labrador', path: '/ubezpieczenie-psa/labrador-retriever/' }]} />
        <Pagination page={2} pages={4} hrefFor={() => '/biblioteka/'} />
      </Section>

      <Section id="okna">
        <div><DialogDemo /></div>
        <div className="grid gap-5 md:grid-cols-2">
          <Sample label="Ładowanie listy"><LoadingRows label="Wczytuję oferty…" /></Sample>
          <EmptyState title="Brak ofert w tym widoku" action={<Button variant="drugi">Wyczyść filtry</Button>}>Zmień filtr albo dodaj nową ofertę.</EmptyState>
        </div>
      </Section>
    </>
  );
}
