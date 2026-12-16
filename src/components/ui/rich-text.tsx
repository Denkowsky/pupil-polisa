import Image from 'next/image';
import Link from 'next/link';
import { StackTable } from '@/components/ui/stack-table';
import { parseInline, parseMarkdown, plainText, type Embed, type Inline } from '@/lib/markdown';

function render(nodes: Inline[]): React.ReactNode[] {
  return nodes.map((n, i) => {
    if (n.kind === 'text') return n.text;
    if (n.kind !== 'link') return n.kind === 'em' ? <em key={i}>{render(n.children)}</em> : <strong key={i} className="font-semibold">{render(n.children)}</strong>;
    if (n.href.startsWith('/')) return <Link key={i} className="link" href={n.href}>{render(n.children)}</Link>;
    if (!n.href.startsWith('https:')) return <a key={i} className="link" href={n.href}>{render(n.children)}</a>;
    return <a key={i} className="link" href={n.href} target="_blank" rel="noopener">{render(n.children)}<span className="sr-only"> (nowa karta)</span></a>;
  });
}

/** Sam wiersz, bez akapitów: do wstępów i krótkich dopisków. */
export const InlineText = ({ text }: { text: string }) => <>{render(parseInline(text.replace(/\s*\n\s*/g, ' ')))}</>;

/** `embed` rysuje karty ofert. Bez niego, np. w zwykłych tekstach strony, karta jest pomijana. */
export function RichText({ text, label = 'Tabela', embed }: { text: string; label?: string; embed?: (embed: Embed) => React.ReactNode }) {
  return (
    <>
      {parseMarkdown(text).map((b, i) => {
        switch (b.kind) {
          case 'p': return <p key={i}>{render(b.children)}</p>;
          case 'h3': return <h3 key={i}>{render(b.children)}</h3>;
          case 'h4': return <h4 key={i}>{render(b.children)}</h4>;
          case 'quote': return <blockquote key={i}><p>{render(b.children)}</p></blockquote>;
          case 'image':
            return (
              <figure key={i}>
                <Image src={b.src} alt={b.alt} width={1600} height={1000} sizes="(min-width: 832px) 800px, 92vw" className="h-auto w-full rounded-karta" />
                {b.caption && <figcaption className="drobny mt-2">{b.caption}</figcaption>}
              </figure>
            );
          case 'table': {
            const columns = b.head.map((h, n) => plainText(h) || `Kolumna ${n + 1}`);
            return <StackTable key={i} caption={label} columns={columns} rows={b.rows.map((r, n) => ({ key: String(n), header: render(r[0] ?? []), cells: columns.slice(1).map((_, c) => render(r[c + 1] ?? [])) }))} />;
          }
          case 'embed': return embed ? <div key={i}>{embed(b.embed)}</div> : null;
          default: {
            const List = b.kind;
            return <List key={i}>{b.items.map((item, j) => <li key={j}>{render(item)}</li>)}</List>;
          }
        }
      })}
    </>
  );
}
