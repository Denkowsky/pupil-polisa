import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { RichText } from '@/components/ui/rich-text';
import type { BlogContent, BlogSection } from '@/lib/blog';
import type { Embed } from '@/lib/markdown';

/** Treść jednej sekcji: ta sama na stronie i w podglądzie panelu. */
export function SectionBody({ section, sources, embed }: { section: BlogSection; sources: BlogContent['sources']; embed: (embed: Embed) => ReactNode }) {
  return (
    <>
      <RichText text={section.body} label={section.title || 'Tabela'} embed={embed} />
      {section.bullets.length > 0 && (
        <div className="mt-6 rounded-karta bg-morela p-5">
          <p className="mt-0! font-semibold">Co warto zapamiętać</p>
          <ul className="mt-2!">{section.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
      )}
      {section.link && <p><Link className="link inline-flex min-h-8 items-center gap-1.5" href={section.link.path}>{section.link.label}<ArrowRight size={18} aria-hidden /></Link></p>}
      {section.sources.length > 0 && (
        <p className="drobny">Źródła: {section.sources.filter((n) => sources[n]).map((n, i) => <span key={n}>{i > 0 && ', '}<a className="link" href={`#zrodlo-${n + 1}`}>{sources[n]!.label}</a></span>)}</p>
      )}
    </>
  );
}

export function ExampleCard({ example }: { example: BlogContent['example'] }) {
  return (
    <div className="max-w-[800px] rounded-karta border border-linia bg-white p-5 md:p-6">
      <p className="drobny">Przykład wyliczenia</p>
      <h2 className="mt-1 text-[20px]! leading-[26px]!">{example.title}</h2>
      <p className="mt-3 text-[16px] leading-6">{example.formula}</p>
      <p className="mt-3 rounded-pole bg-mgla px-4 py-3 font-semibold">{example.result}</p>
      {example.note && <p className="drobny mt-3">{example.note}</p>}
    </div>
  );
}
