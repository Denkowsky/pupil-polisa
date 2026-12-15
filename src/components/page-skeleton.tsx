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
    <article>
      <h1>{page.h1}</h1>
      <p>{page.description}</p>
      {children}
      {links.length > 0 && (
        <ul>
          {links.map((link) => (
            <li key={link.href}>
              <Link href={link.href}>{link.label}</Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export function Facts({ rows }: { rows: [label: string, value: string][] }) {
  return (
    <dl>
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
