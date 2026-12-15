import type { ReactNode } from 'react';
import { Breadcrumbs } from '@/components/ui/navigation';
import type { Crumb } from '@/lib/schema';

interface Props {
  crumbs: Crumb[];
  title: string;
  lead?: ReactNode;
  /** Odznaki nad tytułem. */
  badges?: ReactNode;
  /** Prawa kolumna od 768 px. */
  aside?: ReactNode;
  children?: ReactNode;
}

/** Wspólny początek podstron: okruszki, tytuł, jedno zdanie wstępu. */
export function PageHeader({ crumbs, title, lead, badges, aside, children }: Props) {
  return (
    <div className="kontener pt-6 pb-10 md:pb-14">
      <Breadcrumbs items={crumbs} />
      <div className={aside ? 'mt-6 grid items-start gap-8 md:grid-cols-[1.25fr_1fr] md:gap-10 [&>*]:min-w-0' : 'mt-6'}>
        <div>
          {badges && <div className="mb-3 flex flex-wrap items-center gap-2">{badges}</div>}
          <h1 className={aside ? 'md:text-[40px]! md:leading-[44px]!' : undefined}>{title}</h1>
          {lead && <p className="lead mt-4">{lead}</p>}
          {children}
        </div>
        {aside}
      </div>
    </div>
  );
}

/** Krótkie zestawienie liczb pod wstępem. */
export function Stats({ items }: { items: { label: string; value: ReactNode; note?: ReactNode }[] }) {
  return (
    <dl className="mt-6 grid gap-x-5 border-t border-linia sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="border-b border-linia py-4 sm:border-0 sm:pb-0">
          <dt className="text-[14px] leading-5 text-lupek">{item.label}</dt>
          <dd className="mt-0.5"><span className="cena whitespace-normal!">{item.value}</span>{item.note && <span className="drobny mt-0.5 block">{item.note}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Section({ id, title, lead, tone = 'mleko', children }: { id: string; title: string; lead?: ReactNode; tone?: 'mleko' | 'mgla'; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={tone === 'mgla' ? 'sekcja sekcja-mgla scroll-mt-0' : 'sekcja scroll-mt-0'}>
      <div className="kontener">
        <h2 id={`${id}-h`}>{title}</h2>
        {lead && <p className="lead mt-2">{lead}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </section>
  );
}
