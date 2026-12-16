/**
 * Mały podzbiór Markdownu dla treści z panelu: akapity, śródtytuły ### i ####, listy, cytaty, tabele, zdjęcia,
 * pogrubienie, kursywa, linki oraz karty ofert `{{oferta slug="…"}}` i `{{ranking gatunek="pies"}}`.
 * HTML zostaje zwykłym tekstem.
 */
export type Inline = { kind: 'text'; text: string } | { kind: 'strong'; children: Inline[] } | { kind: 'em'; children: Inline[] } | { kind: 'link'; href: string; children: Inline[] };
export interface Embed {
  name: 'oferta' | 'ranking';
  attrs: Record<string, string>;
}
export type Block =
  | { kind: 'p' | 'h3' | 'h4' | 'quote'; children: Inline[] }
  | { kind: 'ul' | 'ol'; items: Inline[][] }
  | { kind: 'table'; head: Inline[][]; rows: Inline[][][] }
  | { kind: 'image'; src: string; alt: string; caption: string }
  | { kind: 'embed'; embed: Embed };

/** Adres w serwisie, kotwica, https albo e-mail. Wszystko inne, np. javascript:, zostaje tekstem. */
const SAFE_LINK = /^(https:\/\/[^\s]+|\/(?![/\\])[^\s\\]*|#[^\s]*|mailto:[^\s]+)$/i;
/** Zdjęcia tylko z naszej biblioteki i z plików serwisu. */
export const LOCAL_IMAGE = /^\/(media|images)\/[a-z0-9/_.-]+\.(webp|jpg|png)$/i;
const TOKEN = /\\([\\*[\]|#>{}-])|\*\*(?!\s)(.+?)(?<!\s)\*\*|\*(?![\s*])(.+?)(?<![\s*])\*|\[([^\]]+)\]\(([^()\s]+)\)/;

export function parseInline(source: string): Inline[] {
  const out: Inline[] = [];
  const text = (value: string) => {
    const last = out.at(-1);
    if (last?.kind === 'text') last.text += value;
    else if (value) out.push({ kind: 'text', text: value });
  };
  let rest = source;
  while (rest) {
    const m = TOKEN.exec(rest);
    if (!m) break;
    text(rest.slice(0, m.index));
    if (m[1] !== undefined) text(m[1]);
    else if (m[2] !== undefined) out.push({ kind: 'strong', children: parseInline(m[2]) });
    else if (m[3] !== undefined) out.push({ kind: 'em', children: parseInline(m[3]) });
    else if (SAFE_LINK.test(m[5]!)) out.push({ kind: 'link', href: m[5]!, children: parseInline(m[4]!) });
    else text(m[0]);
    rest = rest.slice(m.index + m[0].length);
  }
  text(rest);
  return out;
}

export const plainText = (nodes: Inline[]): string => nodes.map((n) => (n.kind === 'text' ? n.text : plainText(n.children))).join('');

const cells = (line: string) => line.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((c) => parseInline(c.trim()));
const EMBED = /^\{\{\s*(oferta|ranking)((?:\s+[a-z]+="[^"{}]*")*)\s*\}\}$/;

function parseLine(line: string): Block | null {
  const heading = /^(#{3,4})\s+(.+)$/.exec(line);
  if (heading) return { kind: heading[1]!.length === 3 ? 'h3' : 'h4', children: parseInline(heading[2]!) };
  const embed = EMBED.exec(line);
  if (embed) return { kind: 'embed', embed: { name: embed[1] as Embed['name'], attrs: Object.fromEntries([...embed[2]!.matchAll(/([a-z]+)="([^"{}]*)"/g)].map((m) => [m[1]!, m[2]!])) } };
  const image = /^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/.exec(line);
  if (image && LOCAL_IMAGE.test(image[2]!)) return { kind: 'image', alt: image[1]!, src: image[2]!, caption: image[3] ?? '' };
  return null;
}

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim());
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length > 0) blocks.push({ kind: 'p', children: parseInline(paragraph.join(' ')) });
    paragraph = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!line) {
      flush();
      continue;
    }
    const single = parseLine(line);
    if (single) {
      flush();
      blocks.push(single);
      continue;
    }
    if (line.startsWith('|') && /^\|?\s*:?-{3,}/.test(lines[i + 1] ?? '')) {
      flush();
      const head = cells(line);
      const rows: Inline[][][] = [];
      for (i += 2; lines[i]?.startsWith('|'); i++) rows.push(cells(lines[i]!));
      i--;
      blocks.push({ kind: 'table', head, rows });
      continue;
    }
    const quote = /^>\s?(.*)$/.exec(line);
    if (quote) {
      flush();
      const last = blocks.at(-1);
      const children = parseInline(quote[1]!);
      if (last?.kind === 'quote' && lines[i - 1]?.startsWith('>')) last.children.push({ kind: 'text', text: ' ' }, ...children);
      else blocks.push({ kind: 'quote', children });
      continue;
    }
    const item = /^(?:([-*])|\d{1,3}[.)])\s+(.+)$/.exec(line);
    if (item) {
      flush();
      const kind = item[1] ? 'ul' : 'ol';
      const last = blocks.at(-1);
      if (last?.kind === kind && 'items' in last) last.items.push(parseInline(item[2]!));
      else blocks.push({ kind, items: [parseInline(item[2]!)] });
      continue;
    }
    paragraph.push(line);
  }
  flush();
  return blocks;
}
