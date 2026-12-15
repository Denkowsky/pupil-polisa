import Image from 'next/image';
import { CardLink } from '@/components/ui/card';
import { maxTreatmentCost } from '@/lib/breeds';
import type { BreedEntry } from '@/lib/content';
import { RISK_LABELS, formatPLN, formatPLNRange } from '@/lib/format';
import { breedPath } from '@/lib/species';

export function RiskMeter({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-flex gap-1" aria-hidden>
        {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`size-2 rounded-full ${n <= score ? 'bg-szary' : 'bg-srebro'}`} />)}
      </span>
      {RISK_LABELS[score]} <span className="text-lupek">({score}/5)</span>
    </span>
  );
}

/** Rasa bez zdjęcia dostaje spokojne tło bez zastępczej ilustracji: brandbook nie przewiduje innych rysunków. */
export function BreedPhoto({ breed, sizes, priority = false }: { breed: BreedEntry; sizes: string; priority?: boolean }) {
  const { photo, slug } = breed.data;
  if (!photo) return null;
  return (
    <div className="relative aspect-[16/10] overflow-hidden rounded-pole bg-srebro">
      <Image src={`/images/rasy/${slug}.jpg`} alt={photo.alt} fill sizes={sizes} preload={priority} className="object-cover" style={{ objectPosition: photo.objectPosition }} />
    </div>
  );
}

/** `focus`: koszt konkretnej choroby u tej rasy zamiast najwyższego kosztu leczenia. */
export function BreedCard({ breed, focus, sizes = '(min-width: 768px) 310px, 92vw' }: { breed: BreedEntry; focus?: { label: string; value: string } | undefined; sizes?: string }) {
  const d = breed.data;
  const cost = focus ?? { label: 'Leczenie do', value: formatPLN(maxTreatmentCost(breed).value) };
  return (
    <CardLink href={breedPath(d.species, d.slug)} className="h-full p-3">
      <BreedPhoto breed={breed} sizes={sizes} />
      <div className="px-3 pt-4 pb-3">
        <h3>{d.name}</h3>
        <dl className="mt-3 grid gap-1.5 text-[14px] leading-5">
          <div className="flex justify-between gap-3"><dt className="text-lupek">Składka miesięcznie</dt><dd className="font-semibold">{formatPLNRange(d.estimatedMonthlyPremiumPLN)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-lupek">{cost.label}</dt><dd className="font-semibold">{cost.value}</dd></div>
          <div className="flex flex-wrap justify-between gap-x-3"><dt className="text-lupek">Ryzyko</dt><dd><RiskMeter score={d.riskScore} /></dd></div>
        </dl>
      </div>
    </CardLink>
  );
}

export const SIZE_LABELS = { small: 'mała', medium: 'średnia', large: 'duża', giant: 'olbrzymia' } as const;

export function PhotoCredit({ photo }: { photo: NonNullable<BreedEntry['data']['photo']> }) {
  return (
    <>
      {photo.credit}, <a className="link" href={photo.sourceUrl} target="_blank" rel="noopener">Wikimedia Commons<span className="sr-only"> (nowa karta)</span></a>,{' '}
      {photo.licenseUrl ? <a className="link" href={photo.licenseUrl} target="_blank" rel="license noopener">{photo.license}<span className="sr-only"> (nowa karta)</span></a> : photo.license}
    </>
  );
}

/** Podpisy wymagane przez licencje CC BY i CC BY-SA. */
export function PhotoCredits({ breeds }: { breeds: BreedEntry[] }) {
  return (
    <details className="drobny">
      <summary className="inline-flex min-h-11 items-center underline underline-offset-[3px]">Autorzy zdjęć</summary>
      <ul className="mt-1 grid gap-1">
        {breeds.map(({ data: { photo, name, slug } }) => photo && <li key={slug}>{name}: <PhotoCredit photo={photo} /></li>)}
      </ul>
    </details>
  );
}
