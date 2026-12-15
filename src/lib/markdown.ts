/** Mały podzbiór Markdownu: akapity, śródtytuły ###, listy, pogrubienie, kursywa i linki. HTML zostaje zwykłym tekstem. */
export type Inline = { kind: 'text'; text: string } | { kind: 'strong'; children: Inline[] } | { kind: 'em'; children: Inline[] } | { kind: 'link'; href: string; children: Inline[] };
export type Block = { kind: 'p' | 'h3'; children: Inline[] } | { kind: 'ul' | 'ol'; items: Inline[][] };

/** Adres w serwisie, kotwica, https albo e-mail. Wszystko inne, np. javascript:, zostaje tekstem. */
const SAFE_LINK = /^(https:\/\/[^\s]+|\/(?![/\\])[^\s\\]*|#[^\s]*|mailto:[^\s]+)$/i;
const TOKEN = /\*\*(?!\s)(.+?)(?<!\s)\*\*|\*(?![\s*])(.+?)(?<![\s*])\*|\[([^\]]+)\]\(([^()\s]+)\)/;

export function parseInline(source: string): Inline[] {
  const out: Inline[] = [];
  let rest = source;
  while (rest) {
    const m = TOKEN.exec(rest);
    if (!m) break;
    if (m.index > 0) out.push({ kind: 'text', text: rest.slice(0, m.index) });
    if (m[1] !== undefined) out.push({ kind: 'strong', children: parseInline(m[1]) });
    else if (m[2] !== undefined) out.push({ kind: 'em', children: parseInline(m[2]) });
    else if (SAFE_LINK.test(m[4]!)) out.push({ kind: 'link', href: m[4]!, children: parseInline(m[3]!) });
    else out.push({ kind: 'text', text: m[0] });
    rest = rest.slice(m.index + m[0].length);
  }
  if (rest) out.push({ kind: 'text', text: rest });
  return out;
}

export function parseMarkdown(source: string): Block[] {
  const blocks: Block[] = [];
  for (const part of source.replace(/\r\n?/g, '\n').split(/\n{2,}/)) {
    let text: string[] = [];
    const flush = () => {
      if (text.length > 0) blocks.push({ kind: 'p', children: parseInline(text.join(' ')) });
      text = [];
    };
    for (const line of part.split('\n').map((v) => v.trim()).filter(Boolean)) {
      const heading = /^###\s+(.+)$/.exec(line);
      const item = /^(?:([-*])|\d{1,3}\.)\s+(.+)$/.exec(line);
      if (heading) {
        flush();
        blocks.push({ kind: 'h3', children: parseInline(heading[1]!) });
      } else if (item) {
        flush();
        const kind = item[1] ? 'ul' : 'ol';
        const last = blocks.at(-1);
        if (last?.kind === kind && 'items' in last) last.items.push(parseInline(item[2]!));
        else blocks.push({ kind, items: [parseInline(item[2]!)] });
      } else text.push(line);
    }
    flush();
  }
  return blocks;
}
