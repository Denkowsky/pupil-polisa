import { z } from 'zod';
import { LOCAL_IMAGE, parseMarkdown, plainText } from '@/lib/markdown';
import { slugify } from '@/lib/offer-input';

export const BLOG_PATH = '/blog/';
export const blogPath = (slug: string): string => `${BLOG_PATH}${slug}/`;
export const blogOgPath = (slug: string): string => `/og/poradnik-${slug}.png`;

export const TOPICS = { wybor: 'Wybór polisy', owu: 'OWU i szkody', koszty: 'Koszty leczenia', zdrowie: 'Zdrowie' } as const;
export type Topic = keyof typeof TOPICS;
/** `code`: wpis z repozytorium, jeszcze bez kopii w bazie. */
export type BlogStatus = 'draft' | 'published' | 'archived' | 'code';
export const BLOG_STATUS: Record<BlogStatus, string> = { draft: 'Szkic', published: 'Opublikowany', archived: 'Archiwum', code: 'W kodzie' };
export const AUTOSAVE_SECONDS = 20;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const text = (max: number) => z.string().trim().max(max, `Najwyżej ${max} znaków.`);
const innerPath = z.string().trim().regex(/^\/(?![/\\])[a-z0-9/#?=&_.-]*$/i, 'Adres musi zaczynać się od /, np. /ranking/.').max(200);

/** Reguły wspólne dla szkicu i publikacji. Puste pola w szkicu są dozwolone, a przed publikacją sprawdza je `publishProblems`. */
export const blogSchema = z
  .object({
    slug: z.string().trim().min(3, 'Adres wpisu musi mieć co najmniej 3 znaki.').max(100).regex(SLUG, 'Adres wpisu: małe litery, cyfry i myślniki.'),
    title: text(160).min(1, 'Podaj tytuł wpisu.'),
    description: text(320),
    lead: text(800),
    kicker: text(60),
    topic: z.enum(Object.keys(TOPICS) as [Topic, ...Topic[]]),
    tags: z.array(text(40).min(1)).max(12, 'Najwyżej 12 tagów.'),
    cover: z.object({ src: z.string().regex(LOCAL_IMAGE, 'Wybierz okładkę z biblioteki.'), alt: text(250), width: z.int().positive(), height: z.int().positive(), credit: text(160) }).strict().nullable(),
    takeaways: z.array(text(300).min(1)).max(6, 'Najwyżej 6 wniosków.'),
    sections: z
      .array(
        z
          .object({
            id: z.string().trim().min(1, 'Podaj kotwicę sekcji.').max(80).regex(SLUG, 'Kotwica: małe litery, cyfry i myślniki.'),
            title: text(200),
            body: z.string().max(20_000, 'Treść sekcji może mieć najwyżej 20 000 znaków.'),
            bullets: z.array(text(400).min(1)).max(12, 'Najwyżej 12 punktów.'),
            sources: z.array(z.int().min(0)).max(10),
            link: z.object({ path: innerPath, label: text(120).min(1, 'Podaj tekst linku.') }).strict().nullable(),
          })
          .strict(),
      )
      .min(1, 'Dodaj co najmniej jedną sekcję.')
      .max(30, 'Najwyżej 30 sekcji.'),
    example: z.object({ title: text(200), formula: text(500), result: text(300), note: text(500) }).strict(),
    /** Slug rasy, dla której pokazujemy kalkulator. */
    calculator: z.string().regex(SLUG).nullable(),
    faq: z.array(z.object({ question: text(300), answer: text(1500) }).strict()).max(15, 'Najwyżej 15 pytań.'),
    sources: z.array(z.object({ label: text(200), url: text(500) }).strict()).max(20, 'Najwyżej 20 źródeł.'),
    related: z.array(z.string().regex(SLUG)).max(6, 'Najwyżej 6 powiązanych wpisów.'),
    seoTitle: text(90),
    seoDescription: text(320),
  })
  .strict()
  .superRefine((post, ctx) => {
    const ids = post.sections.map((s) => s.id);
    post.sections.forEach((s, i) => {
      if (ids.indexOf(s.id) !== i) ctx.addIssue({ code: 'custom', path: ['sections', i, 'id'], message: `Kotwica „${s.id}” powtarza się.` });
      if (s.sources.some((n) => n >= post.sources.length)) ctx.addIssue({ code: 'custom', path: ['sections', i, 'sources'], message: 'Sekcja wskazuje źródło, którego nie ma na liście.' });
    });
  });
export type BlogContent = z.infer<typeof blogSchema>;
export type BlogSection = BlogContent['sections'][number];

export const emptySection = (n: number): BlogSection => ({ id: `sekcja-${n}`, title: '', body: '', bullets: [], sources: [], link: null });
export const EMPTY_POST: BlogContent = {
  slug: '', title: '', description: '', lead: '', kicker: '', topic: 'wybor', tags: [], cover: null, takeaways: [], sections: [emptySection(1)],
  example: { title: '', formula: '', result: '', note: '' }, calculator: null, faq: [], sources: [], related: [], seoTitle: '', seoDescription: '',
};

/** Czego brakuje, żeby wpis mógł trafić na stronę. Pusta lista oznacza gotowy wpis. */
export function publishProblems(post: BlogContent): string[] {
  const { title, formula, result } = post.example;
  return [
    !post.description && 'Uzupełnij zajawkę.',
    !post.lead && 'Uzupełnij wstęp.',
    ...post.sections.map((s, i) => (!s.title || !s.body.trim()) && `Uzupełnij tytuł i treść sekcji ${i + 1}.`),
    ...post.faq.map((f, i) => (!f.question || !f.answer) && `Uzupełnij pytanie i odpowiedź nr ${i + 1} albo usuń je.`),
    ...post.sources.map((s, i) => (!s.label || !/^https:\/\/\S+$/.test(s.url) || !URL.canParse(s.url)) && `Źródło ${i + 1}: podaj nazwę i pełny adres https://.`),
    [title, formula, result].some(Boolean) && ![title, formula, result].every(Boolean) && 'Przykład: uzupełnij tytuł, rachunek i wynik albo wyczyść wszystkie pola.',
  ].filter((v): v is string => typeof v === 'string');
}

const words = (post: BlogContent) => [post.lead, ...post.sections.flatMap((s) => [s.title, s.body, ...s.bullets]), ...post.faq.flatMap((f) => [f.question, f.answer])].join(' ').split(/\s+/).filter(Boolean).length;
export const readingMinutes = (post: BlogContent): number => Math.max(1, Math.round(words(post) / 200));

/** „W skrócie”: wnioski wpisane ręcznie, a bez nich pierwsze zdania kolejnych sekcji. */
export function takeaways(post: BlogContent): string[] {
  if (post.takeaways.length > 0) return post.takeaways;
  return post.sections
    .map((s) => {
      const first = parseMarkdown(s.body).find((b) => b.kind === 'p');
      return s.bullets[0] ?? (first?.kind === 'p' ? (/^.{20,220}?[.?!](?=\s|$)/.exec(plainText(first.children))?.[0] ?? '') : '');
    })
    .filter(Boolean)
    .slice(0, 4);
}

/** Dane wpisu na listę, bez treści sekcji. */
export interface PostSummary {
  slug: string;
  title: string;
  description: string;
  topic: Topic;
  kicker: string;
  tags: string[];
  cover: BlogContent['cover'];
  seoTitle: string;
  seoDescription: string;
  minutes: number;
  publishedAt: string;
  updatedAt: string;
}
export interface Post extends PostSummary { content: BlogContent }
export const summarize = (content: BlogContent, publishedAt: string, updatedAt: string): PostSummary => {
  const { slug, title, description, topic, kicker, tags, cover, seoTitle, seoDescription } = content;
  return { slug, title, description, topic, kicker, tags, cover, seoTitle, seoDescription, minutes: readingMinutes(content), publishedAt, updatedAt };
};

/* --------------------------------- panel --------------------------------- */

export interface AdminPost {
  /** Brak oznacza wpis z kodu. */
  id: string | null;
  slug: string;
  title: string;
  topic: Topic;
  status: BlogStatus;
  publishedAt: string | null;
  updatedAt: string | null;
}
export interface PostRevision { revision: number; status: BlogStatus; author: string | null; createdAt: string }
export interface EditablePost {
  id: string | null;
  revision: number;
  status: BlogStatus;
  publishedAt: string | null;
  content: BlogContent;
  revisions: PostRevision[];
}
export const isScheduled = (p: { status: BlogStatus; publishedAt: string | null }, now = Date.now()): boolean => p.status === 'published' && p.publishedAt !== null && new Date(p.publishedAt).getTime() > now;

export const BLOG_SORTS = { published: 'Data publikacji, od najnowszej', updated: 'Ostatnia zmiana, od najnowszej', title: 'Tytuł A–Z' } as const;
export type BlogSort = keyof typeof BLOG_SORTS;
const byTitle = (a: AdminPost, b: AdminPost) => a.title.localeCompare(b.title, 'pl');
export const sortPosts = (posts: AdminPost[], sort: BlogSort): AdminPost[] =>
  [...posts].sort((a, b) => (sort === 'title' ? 0 : sort === 'updated' ? (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '') : (b.publishedAt ?? '9').localeCompare(a.publishedAt ?? '9')) || byTitle(a, b));

export const postSlug = (title: string): string => (/[\p{L}\p{N}]/u.test(title) ? slugify(title) : '');
