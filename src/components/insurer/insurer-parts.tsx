import { ArrowUpRight, Clock } from 'lucide-react';
import Link from 'next/link';
import { Notice } from '@/components/ui/notice';
import { OFFER_LINK_REL } from '@/config/affiliate';
import type { InsurerData } from '@/content/schema';
import { outboundPath } from '@/lib/click-tracking';
import { FIELD_LABELS } from '@/lib/offers';

export function OfferButton({ data, variant = 'akcja' }: { data: InsurerData; variant?: 'akcja' | 'drugi' }) {
  return (
    <a className={`btn btn-${variant}`} href={outboundPath(data.slug)} target="_blank" rel={OFFER_LINK_REL}>
      Zobacz ofertę<ArrowUpRight size={18} aria-hidden /><span className="sr-only">: {data.productName} (nowa karta)</span>
    </a>
  );
}

/** Znacznik przy parametrze, którego nie potwierdziliśmy jeszcze w dokumencie ubezpieczyciela. */
export function PendingMark() {
  return <span className="drobny mt-0.5 flex items-center gap-1 font-normal"><Clock size={14} aria-hidden />do potwierdzenia w OWU</span>;
}

export function PendingNotice({ insurers }: { insurers: InsurerData[] }) {
  const waiting = insurers.filter((d) => d.verification.pendingFields.length > 0);
  if (waiting.length === 0) return null;
  return (
    <Notice title="Część parametrów sprawdzamy jeszcze w OWU">
      {waiting.map((d) => <p key={d.slug}>{waiting.length > 1 ? d.productName : 'Do potwierdzenia'}: {d.verification.pendingFields.map((f) => FIELD_LABELS[f]).join(', ')}.</p>)}
      <p>Przed zakupem porównaj je z dokumentami ubezpieczyciela. <Link className="link" href="/metodologia/#polisy">Jak sprawdzamy dane</Link></p>
    </Notice>
  );
}
