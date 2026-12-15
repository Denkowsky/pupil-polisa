import type { ReactNode } from 'react';

export interface ArticleSection { id: string; title: string; content: ReactNode }

/** Dłuższy tekst podzielony na sekcje ze spisem treści. */
export function Article({ sections }: { sections: ArticleSection[] }) {
  return (
    <div className="kontener pb-14">
      <nav aria-label="Na tej stronie" className="mb-10 border-y border-linia py-4">
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-[16px]">
          {sections.map((s) => <li key={s.id}><a className="link inline-flex min-h-8 items-center" href={`#${s.id}`}>{s.title}</a></li>)}
        </ul>
      </nav>
      <div className="tresc">
        {sections.map((s) => <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`}><h2 id={`${s.id}-h`}>{s.title}</h2>{s.content}</section>)}
      </div>
    </div>
  );
}
