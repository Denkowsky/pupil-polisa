import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';

export function Breadcrumbs({ items }: { items: { name: string; path: string }[] }) {
  return (
    <nav aria-label="Okruszki">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[14px] leading-5 text-lupek">
        {items.map((item, i) => (
          <li key={item.path} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight size={14} aria-hidden />}
            {i === items.length - 1 ? <span aria-current="page">{item.name}</span> : <Link href={item.path} className="link">{item.name}</Link>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Pagination({ page, pages, hrefFor }: { page: number; pages: number; hrefFor: (page: number) => string }) {
  return (
    <nav aria-label="Strony listy" className="flex flex-wrap items-center gap-2">
      {page > 1 && <Link className="pigulka" href={hrefFor(page - 1)}><ChevronLeft size={18} aria-hidden /><span className="sr-only">Poprzednia strona</span></Link>}
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
        <Link key={n} className="pigulka" href={hrefFor(n)} aria-current={n === page ? 'page' : undefined}><span className="sr-only">Strona </span>{n}</Link>
      ))}
      {page < pages && <Link className="pigulka" href={hrefFor(page + 1)}><span className="sr-only">Następna strona</span><ChevronRight size={18} aria-hidden /></Link>}
    </nav>
  );
}
