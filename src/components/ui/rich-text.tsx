import Link from 'next/link';
import { parseInline, parseMarkdown, type Inline } from '@/lib/markdown';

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

export function RichText({ text }: { text: string }) {
  return (
    <>
      {parseMarkdown(text).map((b, i) => {
        if (b.kind === 'p') return <p key={i}>{render(b.children)}</p>;
        if (b.kind === 'h3') return <h3 key={i}>{render(b.children)}</h3>;
        const List = b.kind;
        return <List key={i}>{'items' in b && b.items.map((item, j) => <li key={j}>{render(item)}</li>)}</List>;
      })}
    </>
  );
}
