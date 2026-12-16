'use client';
import { InsurerLogo } from '@/components/insurer/insurer-logo';
import { ArrowUpRight, Check, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useId } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Price, RankNumber, ScoreBar } from '@/components/ui/ranking';
import { OFFER_LINK_REL } from '@/config/affiliate';
import { outboundPath, type Placement } from '@/lib/click-tracking';
import { plural } from '@/lib/format';
import { offerPrice, offerPriceNote, type Offer } from '@/lib/offers';
import type { Species } from '@/lib/species';

/** Karta oferty wspólna dla rankingu, stron ras i chorób. */
export function OfferCard({ offer, position, species, heading: Heading = 'h3', placement }: { offer: Offer; position?: number | undefined; species?: Species | undefined; heading?: 'h3' | 'h4'; placement?: Placement }) {
  const score = offer.score[species ?? 'any'];
  const price = offerPrice(offer, species);
  const id = useId();
  return (
    <li>
      <Card className="p-5 md:p-6">
        <article aria-labelledby={id}>
          <div className="flex flex-wrap items-start gap-x-3.5 gap-y-3">
            {position !== undefined && <RankNumber>{position}</RankNumber>}
            {offer.logo && <InsurerLogo logo={offer.logo} />}
            <div className="min-w-0 flex-1 basis-[180px]">
              <Heading id={id} className="font-display text-[20px] leading-[26px] font-bold"><Link className="no-underline hover:underline" href={`/ubezpieczyciel/${offer.slug}/`}>{offer.name}</Link></Heading>
              <p className="drobny">{offer.insurer} · {offer.speciesLabel}</p>
            </div>
            <div className={`basis-full sm:basis-auto ${position === undefined ? '' : 'pl-[50px] sm:pl-0'}`}><Price className="sm:text-right" value={price} from period="miesięcznie" note={offerPriceNote(offer, species)} /></div>
          </div>
          {offer.type === 'insurance' && (
            <div className="mt-3">
              {score === undefined ? (
                <p className="drobny">Ocena zakresu: po sprawdzeniu całej oferty w OWU</p>
              ) : (
                <><p className="drobny mb-1.5">Ocena zakresu {score}/100</p><ScoreBar value={score} /></>
              )}
            </div>
          )}
          <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 border-t border-linia pt-4 md:grid-cols-6">
            {offer.facts.map(([label, value, note]) => <div key={label}><dt className="drobny">{label}</dt><dd className="text-[16px] leading-6 font-semibold">{value}{note && <span className="drobny block font-normal">{note}</span>}</dd></div>)}
          </dl>
          <div className="mt-4 grid gap-2 text-[16px] leading-6 md:grid-cols-2 md:gap-5">
            {offer.pro && <p className="flex gap-2"><Check size={18} className="mt-[3px] shrink-0 text-szary" aria-hidden /><span><span className="sr-only">Zaleta: </span>{offer.pro}</span></p>}
            {offer.con && <p className="flex gap-2"><TriangleAlert size={18} className="mt-[3px] shrink-0 text-czerwien" aria-hidden /><span><span className="sr-only">Ograniczenie: </span>{offer.con}</span></p>}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <a className="btn btn-akcja" href={outboundPath(offer.slug, placement)} target="_blank" rel={OFFER_LINK_REL}>Zobacz ofertę<ArrowUpRight size={18} aria-hidden /><span className="sr-only">: {offer.name} (nowa karta)</span></a>
            <ButtonLink variant="drugi" href={`/ubezpieczyciel/${offer.slug}/`}>Warunki i wyłączenia<span className="sr-only">: {offer.name}</span></ButtonLink>
          </div>
          {offer.pending.length > 0 && (
            <details className="drobny mt-3">
              <summary className="inline-flex min-h-11 items-center underline underline-offset-[3px]">Do potwierdzenia w OWU: {offer.pending.length} {plural(offer.pending.length, ['pozycja', 'pozycje', 'pozycji'])}</summary>
              <p>{offer.pending.join(', ')}. Przed zakupem porównaj je z dokumentami ubezpieczyciela.</p>
            </details>
          )}
        </article>
      </Card>
    </li>
  );
}
