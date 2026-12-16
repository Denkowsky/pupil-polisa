import { describe, expect, it } from 'vitest';
import { questionList, redact, unknownNumbers } from '@/lib/advisor';
import { fillDays, metric, periods, rank, warsawDay } from '@/lib/analytics';
import { isBot, outboundPath, placementOf, publicPath } from '@/lib/click-tracking';
import { CONSENT_DAYS, parseConsent } from '@/lib/consent';
import { heatmapInput } from '@/lib/heatmap-input';
import { elementLabel, isRage, newThresholds } from '@/lib/heatmap';
import { quickWins, weightedPosition } from '@/lib/seo-report';
import { contextFor, offerFacts } from '@/server/advisor';
import { getInsurers, getBreeds } from '@/lib/content';

describe('analityka', () => {
  it('dzieli czas na dwa równe okresy i uzupełnia puste dni', () => {
    expect(periods('2026-03-02', 7)).toEqual({ from: '2026-02-24', to: '2026-03-02', previousFrom: '2026-02-17', previousTo: '2026-02-23' });
    expect(fillDays('2026-02-27', 3, new Map([['2026-02-28', 4]]))).toEqual([{ day: '2026-02-27', value: 0 }, { day: '2026-02-28', value: 4 }, { day: '2026-03-01', value: 0 }]);
    expect(warsawDay(new Date('2026-06-30T22:30:00Z'))).toBe('2026-07-01');
  });
  it('nie podaje procentu, gdy wcześniej nie było danych', () => {
    expect(metric(5, 0).change).toBeNull();
    expect(metric(0, 0).change).toBe(0);
    expect(metric(3, 4).change).toBe(-25);
  });
  it('sumuje wiersze i układa od największego', () => {
    const rows = [{ current: true, count: 2, k: 'a' }, { current: true, count: 5, k: 'b' }, { current: false, count: 9, k: 'a' }, { current: true, count: 1, k: '' }];
    expect(rank(rows, (r) => (r.k ? { key: r.k, label: r.k } : null)).map((r) => [r.key, r.current, r.previous])).toEqual([['b', 5, 0], ['a', 2, 9]]);
  });
});

describe('przejścia do ofert', () => {
  it('rozpoznaje miejsce po adresie i odrzuca strony spoza serwisu', () => {
    expect(['/', '/ranking/', '/ubezpieczenie-psa/', '/ubezpieczenie-kota/ragdoll/', '/choroby/boas/', '/ubezpieczyciel/barkibu/', '/porownanie/a-vs-b/', '/blog/wpis/', '/metodologia/'].map(placementOf)).toEqual(['home', 'ranking', 'hub', 'breed', 'condition', 'insurer', 'comparison', 'article', 'other']);
    expect(publicPath('/Ranking?wiek=4#x')).toBe('/ranking/');
    expect(['/admin/', '/api/x', '/go/barkibu/', '/a b', 'https://x.pl'].map(publicPath)).toEqual([null, null, null, null, null]);
    expect(outboundPath('barkibu', 'advisor')).toBe('/go/barkibu/?z=advisor');
  });
  it('pomija roboty', () => {
    expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile/15E148 Safari/604.1')).toBe(false);
  });
});

describe('AI Doradca', () => {
  it('usuwa z pytania dane, które mogłyby wskazać osobę', () => {
    expect(redact('Mój mail jan.k@wp.pl, tel. +48 600 700 800, mops 5 lat')).toBe('Mój mail [e-mail] tel. [numer], mops 5 lat');
    expect(redact('mikroczip 616093900123456')).toBe('mikroczip [numer]');
    expect(redact('suma 20 000 zł i 10 000 zł')).toBe('suma 20 000 zł i 10 000 zł');
  });
  it('wykrywa liczby spoza danych', () => {
    expect(unknownNumbers('Suma do 10 000 zł, karencja 30 dni.', 'suma 10 000 zł, 30 dni')).toEqual([]);
    expect(unknownNumbers('Składka 49,50 zł', 'od 49 zł')).toEqual([49.5]);
    expect(unknownNumbers('Mam 2 oferty.', 'nic')).toEqual([]);
    expect(unknownNumbers('Karencja 7 dni.', 'nic')).toEqual([7]);
  });
  it('daje modelowi fakty o każdej ofercie i o rasie z pytania', async () => {
    for (const insurer of await getInsurers()) expect(offerFacts(insurer)).toContain(`identyfikator: ${insurer.id}`);
    expect(contextFor('Polisa dla 5-letniego mopsa', '/')).toContain('Rasa: Mops');
    const breed = getBreeds().find((b) => b.id === 'ragdoll')!;
    expect(contextFor('Jakie choroby?', '/ubezpieczenie-kota/ragdoll/')).toContain(`Rasa: ${breed.data.name}`);
    expect(contextFor('Cokolwiek', '/')).toBe('Brak dodatkowych danych.');
  });
  it('czyta najwyżej 4 podpowiedzi', () => expect(questionList('a\n\n b \nc\nd\ne')).toEqual(['a', 'b', 'c', 'd']));
});

describe('zgoda i heatmapa', () => {
  const now = Date.parse('2026-12-16T12:00:00Z');
  const value = (change: object) => JSON.stringify({ version: 1, measurement: true, expires: now + 1000, ...change });
  it('przyjmuje tylko ważny i kompletny wybór', () => {
    expect(parseConsent(value({}), now)?.measurement).toBe(true);
    for (const bad of [null, 'x', '{}', value({ expires: now - 1 }), value({ expires: now + (CONSENT_DAYS + 1) * 86_400_000 }), value({ measurement: 'tak' }), value({ version: 2 })]) expect(parseConsent(bad, now)).toBeNull();
  });
  it('nie zapisuje treści pól ani długich numerów', () => {
    expect(elementLabel('input', 'sekret')).toBe('pole');
    expect(elementLabel('select', 'Mops')).toBe('lista');
    expect(elementLabel('label', 'Wiek')).toBe('etykieta');
    expect(elementLabel('a', ' Zobacz  ofertę: PZU <b> ')).toBe('link: "Zobacz ofertę PZU b"');
    expect(elementLabel('button', 'Zadzwoń 600700800')).toBe('przycisk: "Zadzwoń …"');
    for (const label of [elementLabel('a', 'ą'.repeat(90)), elementLabel('h2', 'Co obejmuje?', true), elementLabel('div', 'x')]) expect(heatmapInput.shape.clicks.safeParse([{ x: 1, y: 1, element: label, interactive: true, rage: false }]).success).toBe(true);
  });
  it('liczy wściekłe kliknięcia i progi przewinięcia', () => {
    const at = (time: number, x = 10) => ({ time, x, y: 10 });
    expect(isRage([at(0), at(300)], at(600))).toBe(true);
    expect(isRage([at(0), at(300)], at(1200))).toBe(false);
    expect(isRage([at(0), at(300, 90)], at(600))).toBe(false);
    expect(newThresholds(76, new Set([25]))).toEqual([50, 75]);
  });
});

describe('SEO', () => {
  it('waży pozycję liczbą wyświetleń', () => {
    expect(weightedPosition([{ impressions: 90, position: 2 }, { impressions: 10, position: 12 }, { impressions: 50, position: null }])).toBe(3);
    expect(weightedPosition([])).toBeNull();
  });
  it('wybiera pozycje 5–15 z potencjałem', () => {
    const row = (key: string, position: number, impressions = 1000, clicks = 10) => ({ key, position, impressions, clicks, ctr: clicks / impressions });
    expect(quickWins([row('a', 4), row('b', 6), row('c', 15, 2000), row('d', 16), row('e', 8, 10, 0), row('f', 8, 100, 30)]).map((r) => [r.key, r.potential])).toEqual([['c', 190], ['b', 90]]);
  });
});
