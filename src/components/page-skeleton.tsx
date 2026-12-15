import Link from 'next/link';
import { notFound } from 'next/navigation';
import { findPage } from '@/lib/pages';

interface Props {
  path: string;
  links?: { href: string; label: string }[];
  children?: React.ReactNode;
}

/** Surowy szablon etapu 0: prawdziwe dane bez warstwy wizualnej. Etapy 2 i 3 zastępują go docelowymi widokami. */
export function PageSkeleton({ path, links = [], children }: Props) {
  const page = findPage(path);
  if (!page) notFound();
  return (
    <article className="kontener sekcja grid gap-4">
      <h1>{page.h1}</h1>
      <p className="lead">{page.description}</p>
      {children}
      {links.length > 0 && (
        <ul className="grid gap-1">
          {links.map((link) => (
            <li key={link.href}>
              <Link className="link" href={link.href}>{link.label}</Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export function Facts({ rows }: { rows: [label: string, value: string][] }) {
  return (
    <dl className="grid gap-1">
      {rows.map(([label, value]) => (
        <div key={label} className="flex flex-wrap gap-x-2">
          <dt className="text-lupek">{label}:</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
