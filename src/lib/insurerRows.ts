import type { CollectionEntry } from 'astro:content';
import type { InsurerRow } from '@/components/islands/InsurerComparison';
import { formatDate } from '@/lib/format';
import { insurerPath } from '@/lib/insurers';
import type { Species } from '@/lib/species';

/** Mapuje polisę z kolekcji na wiersz porównywarki dla wskazanego gatunku. */
export function toInsurerRow(i: CollectionEntry<'insurers'>, species: Species): InsurerRow {
  return {
    slug: i.data.slug,
    insurerName: i.data.insurerName,
    productName: i.data.productName,
    distributor: i.data.distributor,
    premiumFromPLN: i.data.monthlyPremiumFromPLN[species],
    sumInsuredPLN: i.data.sumInsuredPLN,
    deductible: i.data.deductible,
    waitingPeriodDays: i.data.waitingPeriodDays,
    maxEntryAgeYears: i.data.maxEntryAgeYears[species],
    coversChronicConditions: i.data.coversChronicConditions,
    coversCongenitalConditions: i.data.coversCongenitalConditions,
    medicationLimitPLN: i.data.medicationLimitPLN,
    affiliateUrl: i.data.affiliateUrl,
    profileUrl: insurerPath(i.data.slug),
    owuUrl: i.data.owuUrl,
    verified: i.data.verification.status === 'verified',
    checkedAtLabel: i.data.verification.checkedAt ? formatDate(i.data.verification.checkedAt) : undefined,
  };
}
