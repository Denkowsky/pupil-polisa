'use client';
import { ArrowDown, ArrowLeft, ArrowUp, Bold, Eye, Heading3, ImagePlus, Italic, Link2, List, Plus, RotateCcw, Scale, Table2, Trash2, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { PostCover } from '@/components/blog/cover';
import { SectionBody } from '@/components/blog/article-body';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, Switch } from '@/components/ui/choice';
import { Dialog } from '@/components/ui/dialog';
import { SelectField, TextAreaField, TextField } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { SITE } from '@/config/site';
import { AUTOSAVE_SECONDS, BLOG_STATUS, TOPICS, blogPath, blogSchema, emptySection, isScheduled, postSlug, publishProblems, type AdminPost, type BlogContent, type BlogSection, type EditablePost, type Topic } from '@/lib/blog';
import { toLocalInput } from '@/lib/offer-form';
import { formatMoment } from '@/lib/offer-review';
import { api } from '../api';
import { TaskMessages, usePanel, useTask } from '../panel-context';
import { UnsavedGuard } from '../unsaved-guard';
import { PostStatus } from './blog-view';
import { MediaPicker } from './media-picker';

export interface BreedChoice { slug: string; name: string }
interface Props {
  initial: EditablePost;
  posts: AdminPost[];
  breeds: BreedChoice[];
  onClose: (message?: string) => void;
}
type Saved = 'draft' | 'published' | 'archived';

const lines = (value: string) => value.split('\n').map((l) => l.trim()).filter(Boolean);
const clipTo = (value: string, max: number) => (value.length > max ? `${value.slice(0, max - 2)}…` : value);
const icon = 'pigulka size-11 shrink-0 px-0';

/** Lista wpisywana po jednym elemencie w wierszu. Trzyma surowy tekst, żeby nie kasować pustych wierszy w trakcie pisania. */
function LinesField({ label, hint, value, rows = 3, onChange }: { label: string; hint?: string; value: string[]; rows?: number; onChange: (value: string[]) => void }) {
  const [text, setText] = useState(value.join('\n'));
  // Po wczytaniu innej wersji albo zmianie kolejności sekcji liczy się nowa wartość, a nie wpisany wcześniej tekst.
  const shown = lines(text).join('\n') === value.join('\n') ? text : value.join('\n');
  return <TextAreaField label={label} {...(hint && { hint })} rows={rows} value={shown} onChange={(e) => { setText(e.target.value); onChange(lines(e.target.value)); }} />;
}
function Group({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) {
  return <Card className="p-5"><h2 className="text-[20px]! leading-[26px]!">{title}</h2>{lead && <p className="drobny mt-1">{lead}</p>}<div className="mt-4 grid grid-cols-1 gap-4">{children}</div></Card>;
}

export function PostEditor({ initial, posts, breeds, onClose }: Props) {
  const admin = usePanel().user?.role === 'admin';
  const { busy, error, success, run, announce } = useTask();
  const [post, setPost] = useState(initial);
  const [content, setContent] = useState<BlogContent>(initial.content);
  const [publishAt, setPublishAt] = useState(toLocalInput(initial.publishedAt));
  const [dirty, setDirty] = useState(false);
  const [slugLocked, setSlugLocked] = useState(initial.content.slug !== '');
  const [preview, setPreview] = useState(true);
  const [autosaved, setAutosaved] = useState('');
  const [picking, setPicking] = useState<'cover' | number | null>(null);
  const [asking, setAsking] = useState<'leave' | 'archive' | 'delete' | { section: number } | null>(null);
  const areas = useRef<Record<number, HTMLTextAreaElement | null>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const inCode = post.status === 'code';
  const editable = !inCode && (admin || post.status === 'draft');
  const scheduled = isScheduled(post);
  const futureDate = publishAt !== '' && new Date(publishAt).getTime() > Date.now();

  const change = (patch: Partial<BlogContent>) => {
    setContent((old) => ({ ...old, ...patch }));
    setDirty(true);
  };
  const changeSection = (index: number, patch: Partial<BlogSection>) => change({ sections: content.sections.map((s, i) => (i === index ? { ...s, ...patch } : s)) });
  const moveSection = (index: number, by: 1 | -1) => {
    const next = [...content.sections];
    next.splice(index + by, 0, ...next.splice(index, 1));
    change({ sections: next });
  };

  const save = useCallback(
    async (status: Saved, auto = false) => {
      const parsed = blogSchema.safeParse(content);
      const problem = !parsed.success ? [...new Set(parsed.error.issues.map((i) => i.message))].join(' ') : status === 'published' ? publishProblems(parsed.data).join(' ') : '';
      // Autozapis nie przerywa pisania komunikatem o niedokończonym polu.
      if (auto && problem) return;
      let saved: EditablePost | undefined;
      const snapshot = content;
      const ok = await run(async () => {
        if (problem) throw new Error(problem);
        saved = (await api<{ post: EditablePost }>('blog', { action: 'save', id: post.id, revision: post.revision, status, publishAt: status === 'published' && publishAt ? new Date(publishAt).toISOString() : null, content: parsed.data })).post;
      });
      if (!ok || !saved) return;
      setPost(saved);
      setSlugLocked(true);
      // Data wybrana w szkicu czeka na publikację: szkic jej nie zapisuje.
      if (status !== 'draft') setPublishAt(toLocalInput(saved.publishedAt));
      // Tekst dopisany w trakcie zapisu zostaje i czeka na kolejny zapis.
      setContent((now) => {
        setDirty(now !== snapshot);
        return now;
      });
      if (auto) setAutosaved(`Autozapis: ${new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}`);
      else announce(status === 'archived' ? 'Przeniesiono wpis do archiwum.' : status === 'draft' ? 'Zapisano szkic.' : isScheduled(saved) ? `Zaplanowano publikację: ${formatMoment(saved.publishedAt!)}.` : 'Opublikowano. Wpis jest już na stronie.');
    },
    [announce, content, post.id, post.revision, publishAt, run],
  );

  const autosave = dirty && editable && post.status === 'draft' && !busy;
  useEffect(() => {
    if (!autosave) return;
    const timer = setTimeout(() => void save('draft', true), AUTOSAVE_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [autosave, save]);

  /** Wstawia znaczniki wokół zaznaczenia i zostawia zaznaczony sam tekst. */
  const insert = (index: number, before: string, after = '', placeholder = '') => {
    const area = areas.current[index];
    const body = content.sections[index]!.body;
    const from = area?.selectionStart ?? body.length;
    const to = area?.selectionEnd ?? body.length;
    const chosen = body.slice(from, to) || placeholder;
    changeSection(index, { body: body.slice(0, from) + before + chosen + after + body.slice(to) });
    requestAnimationFrame(() => {
      area?.focus();
      area?.setSelectionRange(from + before.length, from + before.length + chosen.length);
    });
  };
  const loadRevision = (revision: number) =>
    run(async () => {
      const { content: old } = await api<{ content: BlogContent }>('blog', { action: 'revision', id: post.id!, revision });
      change(old);
      }, `Wczytano wersję ${revision}. Zapisz wpis, żeby ją przywrócić.`);
  const remove = async () => {
    if (await run(async () => void (await api('blog', { action: 'delete', id: post.id! })))) onClose('Usunięto wpis.');
    else setAsking(null);
  };
  const importOne = async () => {
    if (await run(async () => void (await api('blog', { action: 'import', slugs: [content.slug] })))) onClose('Zaimportowano wpis. Możesz go teraz edytować.');
  };

  const TOOLS: [label: string, icon: LucideIcon, action: (i: number) => void][] = [
    ['Pogrubienie', Bold, (i) => insert(i, '**', '**', 'pogrubiony tekst')],
    ['Kursywa', Italic, (i) => insert(i, '*', '*', 'kursywa')],
    ['Link', Link2, (i) => insert(i, '[', '](/ranking/)', 'tekst linku')],
    ['Śródtytuł', Heading3, (i) => insert(i, '\n\n### ', '\n\n', 'Śródtytuł')],
    ['Lista', List, (i) => insert(i, '\n\n- ', '\n- drugi punkt\n\n', 'pierwszy punkt')],
    ['Tabela', Table2, (i) => insert(i, '\n\n| Kolumna 1 | Kolumna 2 |\n| --- | --- |\n| ', ' | wartość |\n\n', 'wartość')],
    ['Zdjęcie z biblioteki', ImagePlus, (i) => setPicking(i)],
    ['Ranking trzech ofert', Scale, (i) => insert(i, '\n\n{{ranking gatunek="', '"}}\n\n', 'pies')],
  ];
  const googleTitle = `${content.seoTitle || content.title || 'Tytuł wpisu'} | ${SITE.name}`;
  const googleText = content.seoDescription || content.description || 'Opis pojawi się tutaj.';
  const others = posts.filter((p) => p.slug !== content.slug && p.status !== 'archived');

  return (
    <div className="grid grid-cols-1 gap-5">
      <UnsavedGuard dirty={dirty} />
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="drugi" size="maly" onClick={() => (dirty ? setAsking('leave') : onClose())}><ArrowLeft size={16} aria-hidden />Wróć do listy</Button>
        <PostStatus post={post} />
        {scheduled && <span className="drobny">{formatMoment(post.publishedAt!)}</span>}
        <span role="status" className="drobny">{dirty ? 'Niezapisane zmiany' : autosaved}</span>
        <div className="sm:ml-auto"><Switch checked={preview} onChange={(e) => setPreview(e.target.checked)}>Podgląd obok</Switch></div>
      </div>
      <h2 ref={heading} tabIndex={-1} className="text-[26px]! leading-[30px]! break-words outline-none">{content.title || 'Nowy wpis'}</h2>
      {inCode && (
        <Notice title="To wpis zapisany w kodzie">
          {admin ? 'Zaimportuj go, żeby edytować i publikować z panelu.' : 'Zaimportować może go Administrator.'}
          {admin && <span className="mt-3 block"><Button variant="drugi" size="maly" busy={busy} busyLabel="Importuję…" onClick={() => void importOne()}>Importuj ten wpis</Button></span>}
        </Notice>
      )}
      {!inCode && !editable && <Notice>Ten wpis ma status: {BLOG_STATUS[post.status].toLowerCase()}. Zmiany w nim zatwierdza Administrator.</Notice>}
      <TaskMessages error={error} success={success} />

      <fieldset disabled={!editable} className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-[1fr_310px] [&>*]:min-w-0">
        <legend className="sr-only">Treść wpisu</legend>
        <div className="grid grid-cols-1 gap-5">
          <Group title="Początek wpisu">
            <TextField label="Tytuł" name="tytul" autoComplete="off" maxLength={160} value={content.title} onChange={(e) => change({ title: e.target.value, ...(!slugLocked && { slug: postSlug(e.target.value) }) })} />
            <div>
              <TextField label="Adres wpisu" name="adres" autoComplete="off" spellCheck={false} maxLength={100} readOnly={slugLocked} value={content.slug} onChange={(e) => change({ slug: e.target.value.toLowerCase() })} hint={`${SITE.url.replace('https://', '')}${blogPath(content.slug || 'adres-wpisu')}`} />
              <div className="mt-2 flex flex-wrap gap-2">
                <Button variant="drugi" size="maly" onClick={() => setSlugLocked(!slugLocked)}>{slugLocked ? 'Edytuj adres' : 'Zablokuj adres'}</Button>
                {!slugLocked && <Button variant="drugi" size="maly" onClick={() => change({ slug: postSlug(content.title) })}>Utwórz z tytułu</Button>}
              </div>
              {!slugLocked && post.status === 'published' && <p className="mt-2 text-[16px] leading-6">Po zmianie adresu stary link będzie na stałe przekierowywał na nowy.</p>}
            </div>
            <TextAreaField label="Zajawka" name="zajawka" rows={2} maxLength={320} value={content.description} onChange={(e) => change({ description: e.target.value })} hint={`Widać ją na liście Poradnika i w Google. ${content.description.length}/320`} />
            <TextAreaField label="Wstęp pod tytułem" name="wstep" rows={3} maxLength={800} value={content.lead} onChange={(e) => change({ lead: e.target.value })} hint={`${content.lead.length}/800`} />
          </Group>

          {content.sections.map((s, i) => (
            <Card key={i} className="p-5">
              <section aria-label={`Sekcja ${i + 1}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-[20px]! leading-[26px]!">Sekcja {i + 1}</h2>
                  <div className="flex gap-2">
                    {i > 0 && <button type="button" className={icon} aria-label={`Przesuń sekcję ${i + 1} wyżej`} onClick={() => moveSection(i, -1)}><ArrowUp size={18} aria-hidden /></button>}
                    {i < content.sections.length - 1 && <button type="button" className={icon} aria-label={`Przesuń sekcję ${i + 1} niżej`} onClick={() => moveSection(i, 1)}><ArrowDown size={18} aria-hidden /></button>}
                    {content.sections.length > 1 && <button type="button" className={icon} aria-label={`Usuń sekcję ${i + 1}`} onClick={() => setAsking({ section: i })}><Trash2 size={18} aria-hidden /></button>}
                  </div>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-[1.6fr_1fr]">
                  <TextField label="Tytuł sekcji" autoComplete="off" maxLength={200} value={s.title} onChange={(e) => changeSection(i, { title: e.target.value, ...(post.id === null && { id: postSlug(e.target.value) || `sekcja-${i + 1}` }) })} />
                  <TextField label="Kotwica w adresie" autoComplete="off" spellCheck={false} maxLength={80} value={s.id} onChange={(e) => changeSection(i, { id: e.target.value.toLowerCase() })} />
                </div>
                <div role="group" aria-label={`Formatowanie sekcji ${i + 1}`} className="mt-4 mb-2 flex flex-wrap gap-1.5">
                  {TOOLS.map(([label, Icon, action]) => <button key={label} type="button" className={icon} aria-label={label} title={label} onClick={() => action(i)}><Icon size={18} aria-hidden /></button>)}
                </div>
                <div className={preview ? 'grid grid-cols-1 items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0' : ''}>
                  <div>
                    <label htmlFor={`tresc-${i}`} className="mb-1.5 block text-[14px] leading-5 text-lupek">Treść</label>
                    <textarea id={`tresc-${i}`} ref={(el) => void (areas.current[i] = el)} className="pole" rows={Math.min(22, Math.max(8, s.body.split('\n').length + Math.ceil(s.body.length / 60)))} maxLength={20_000} value={s.body} onChange={(e) => changeSection(i, { body: e.target.value })} />
                  </div>
                  {preview && <div><p className="mb-1.5 text-[14px] leading-5 text-lupek">Podgląd</p><div className="tresc rounded-pole border border-linia bg-mleko p-4 [&>*:first-child]:mt-0"><h3>{s.title || 'Tytuł sekcji'}</h3><SectionBody section={s} sources={content.sources} embed={(e) => <p className="rounded-pole bg-mgla px-4 py-3 text-[16px]">{e.name === 'oferta' ? `Karta oferty: ${e.attrs.slug ?? '?'}` : `Ranking trzech ofert: ${e.attrs.gatunek ?? 'wszystkie'}`}</p>} /></div></div>}
                </div>
                <details className="mt-3">
                  <summary className="inline-flex min-h-11 items-center text-[16px] text-szary underline underline-offset-[3px]">„Co warto zapamiętać”, źródła i link pod sekcją</summary>
                  <div className="grid gap-4 pt-2">
                    <LinesField label="Punkty, każdy w osobnym wierszu" value={s.bullets} onChange={(bullets) => changeSection(i, { bullets })} />
                    {content.sources.length > 0 && (
                      <fieldset><legend className="mb-1 text-[14px] leading-5 text-lupek">Źródła tej sekcji</legend>{content.sources.map((source, n) => <Checkbox key={n} checked={s.sources.includes(n)} onChange={(e) => changeSection(i, { sources: e.target.checked ? [...s.sources, n].sort((a, b) => a - b) : s.sources.filter((x) => x !== n) })}>{source.label || `Źródło ${n + 1}`}</Checkbox>)}</fieldset>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <TextField label="Link pod sekcją: adres" autoComplete="off" placeholder="/ranking/" value={s.link?.path ?? ''} onChange={(e) => changeSection(i, { link: e.target.value || s.link?.label ? { path: e.target.value, label: s.link?.label ?? '' } : null })} />
                      <TextField label="Link pod sekcją: tekst" autoComplete="off" value={s.link?.label ?? ''} onChange={(e) => changeSection(i, { link: e.target.value || s.link?.path ? { path: s.link?.path ?? '', label: e.target.value } : null })} />
                    </div>
                  </div>
                </details>
              </section>
            </Card>
          ))}
          <div className="grid justify-items-start gap-2">
            <Button variant="drugi" onClick={() => change({ sections: [...content.sections, emptySection(Math.max(0, ...content.sections.map((s) => Number(/^sekcja-(\d+)$/.exec(s.id)?.[1] ?? 0)), content.sections.length) + 1)] })}><Plus size={18} aria-hidden />Dodaj sekcję</Button>
            <p className="drobny">Formatowanie: **pogrubienie**, *kursywa*, [link](/ranking/), lista od „- ”, śródtytuł od „### ”, cytat od „&gt; ”. Kartę oferty wstawisz wpisem {'{{oferta slug="barkibu"}}'}. Kod HTML się nie wykona.</p>
          </div>

          <Group title="Przykład wyliczenia" lead="Opcjonalnie. Pokażemy go pod treścią.">
            {([['title', 'Tytuł przykładu', 200], ['formula', 'Rachunek', 500], ['result', 'Wynik', 300], ['note', 'Założenia', 500]] as const).map(([key, label, max]) => <TextField key={key} label={label} autoComplete="off" maxLength={max} value={content.example[key]} onChange={(e) => change({ example: { ...content.example, [key]: e.target.value } })} />)}
          </Group>

          <Group title="Pytania i odpowiedzi">
            {content.faq.map((f, i) => (
              <div key={i} className="grid gap-3 border-b border-linia pb-4">
                <TextField label={`Pytanie ${i + 1}`} autoComplete="off" maxLength={300} value={f.question} onChange={(e) => change({ faq: content.faq.map((x, n) => (n === i ? { ...x, question: e.target.value } : x)) })} />
                <TextAreaField label={`Odpowiedź ${i + 1}`} rows={3} maxLength={1500} value={f.answer} onChange={(e) => change({ faq: content.faq.map((x, n) => (n === i ? { ...x, answer: e.target.value } : x)) })} />
                <div><Button variant="drugi" size="maly" onClick={() => change({ faq: content.faq.filter((_, n) => n !== i) })}><Trash2 size={16} aria-hidden />Usuń pytanie {i + 1}</Button></div>
              </div>
            ))}
            {content.faq.length < 15 && <div><Button variant="drugi" onClick={() => change({ faq: [...content.faq, { question: '', answer: '' }] })}><Plus size={18} aria-hidden />Dodaj pytanie</Button></div>}
          </Group>

          <Group title="Źródła" lead="Nazwa i pełny adres. Przypiszesz je do sekcji w jej szczegółach.">
            {content.sources.map((s, i) => (
              <div key={i} className="grid gap-3 border-b border-linia pb-4">
                <TextField label={`Nazwa źródła ${i + 1}`} autoComplete="off" maxLength={200} value={s.label} onChange={(e) => change({ sources: content.sources.map((x, n) => (n === i ? { ...x, label: e.target.value } : x)) })} />
                <TextField label={`Adres źródła ${i + 1}`} type="url" autoComplete="off" placeholder="https://" maxLength={500} value={s.url} onChange={(e) => change({ sources: content.sources.map((x, n) => (n === i ? { ...x, url: e.target.value } : x)) })} />
                <div>
                  <Button
                    variant="drugi"
                    size="maly"
                    // Numery źródeł w sekcjach przesuwają się razem z listą.
                    onClick={() => change({ sources: content.sources.filter((_, n) => n !== i), sections: content.sections.map((x) => ({ ...x, sources: x.sources.filter((n) => n !== i).map((n) => (n > i ? n - 1 : n)) })) })}
                  >
                    <Trash2 size={16} aria-hidden />Usuń źródło {i + 1}
                  </Button>
                </div>
              </div>
            ))}
            {content.sources.length < 20 && <div><Button variant="drugi" onClick={() => change({ sources: [...content.sources, { label: '', url: '' }] })}><Plus size={18} aria-hidden />Dodaj źródło</Button></div>}
          </Group>
        </div>

        <div className="grid grid-cols-1 gap-5">
          <Group title="Publikacja">
            {admin && <TextField label="Data publikacji" type="datetime-local" value={publishAt} onChange={(e) => { setPublishAt(e.target.value); setDirty(true); }} hint="Puste pole oznacza publikację od razu. Data w przyszłości zaplanuje wpis: pojawi się do kilku minut po tej godzinie." />}
            <div className="flex flex-wrap gap-2">
              {admin && post.status !== 'archived' && <Button busy={busy} busyLabel="Zapisuję…" onClick={() => void save('published')}>{futureDate ? 'Zaplanuj' : post.status === 'published' ? 'Zapisz zmiany' : 'Opublikuj'}</Button>}
              {post.status === 'draft' && <Button variant={admin ? 'drugi' : 'akcja'} onClick={() => !busy && void save('draft')}>Zapisz szkic</Button>}
              {admin && post.status === 'published' && <Button variant="drugi" onClick={() => !busy && void save('draft')}>Cofnij publikację</Button>}
              {admin && post.status === 'archived' && <Button variant="drugi" onClick={() => !busy && void save('draft')}>Przywróć jako szkic</Button>}
              {admin && post.id && post.status !== 'archived' && <Button variant="drugi" onClick={() => setAsking('archive')}>Archiwizuj</Button>}
              {admin && post.id && post.status === 'archived' && <Button variant="drugi" onClick={() => setAsking('delete')}><Trash2 size={18} aria-hidden />Usuń trwale</Button>}
            </div>
            {(inCode || (post.status === 'published' && !scheduled)) && <a className="link inline-flex min-h-11 items-center gap-1.5 text-[16px]" href={blogPath(inCode ? content.slug : post.content.slug)} target="_blank"><Eye size={18} aria-hidden />Zobacz na stronie<span className="sr-only"> (nowa karta)</span></a>}
            {post.status === 'draft' && <p className="drobny">Szkic zapisuje się sam po {AUTOSAVE_SECONDS} sekundach bez pisania.</p>}
          </Group>

          <Group title="Okładka">
            <PostCover cover={content.cover} sizes="300px" decorative />
            <div className="flex flex-wrap gap-2">
              <Button variant="drugi" size="maly" onClick={() => setPicking('cover')}><ImagePlus size={16} aria-hidden />{content.cover ? 'Zmień' : 'Wybierz'}</Button>
              {content.cover && <Button variant="drugi" size="maly" onClick={() => change({ cover: null })}><RotateCcw size={16} aria-hidden />Domyślna</Button>}
            </div>
            {content.cover && (
              <>
                <TextField label="Tekst alternatywny (ALT)" autoComplete="off" maxLength={250} value={content.cover.alt} onChange={(e) => change({ cover: { ...content.cover!, alt: e.target.value } })} />
                <TextField label="Autor i licencja zdjęcia" autoComplete="off" maxLength={160} value={content.cover.credit} onChange={(e) => change({ cover: { ...content.cover!, credit: e.target.value } })} />
              </>
            )}
          </Group>

          <Group title="Kategoria i tagi">
            <SelectField label="Kategoria" value={content.topic} onChange={(e) => change({ topic: e.target.value as Topic })}>{Object.entries(TOPICS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
            <LinesField label="Tagi, każdy w osobnym wierszu" hint={`${content.tags.length}/12`} value={content.tags} onChange={(tags) => change({ tags })} />
            <TextField label="Nadtytuł" autoComplete="off" maxLength={60} value={content.kicker} onChange={(e) => change({ kicker: e.target.value })} hint="Mały napis nad tytułem." />
          </Group>

          <Group title="Wyszukiwarka Google">
            <TextField label="Tytuł" autoComplete="off" maxLength={90} placeholder={content.title} value={content.seoTitle} onChange={(e) => change({ seoTitle: e.target.value })} hint={`Puste pole: tytuł wpisu. ${content.seoTitle.length}/90`} />
            <TextAreaField label="Opis" rows={3} maxLength={320} value={content.seoDescription} onChange={(e) => change({ seoDescription: e.target.value })} hint={`Puste pole: zajawka. ${content.seoDescription.length}/320`} />
            <div role="group" aria-label="Podgląd w Google" className="rounded-pole bg-mgla p-4">
              <p className="drobny break-all">{SITE.url.replace('https://', '')} › blog › {content.slug || 'adres-wpisu'}</p>
              <p className="mt-1 text-[16px] leading-6 font-semibold break-words text-szary">{clipTo(googleTitle, 62)}</p>
              <p className="mt-1 text-[14px] leading-5 break-words">{clipTo(googleText, 158)}</p>
            </div>
          </Group>

          <Group title="W skrócie i narzędzia">
            <LinesField label="Wnioski, każdy w osobnym wierszu" hint="Najwyżej 6. Puste pole: wybierzemy pierwsze zdania sekcji." rows={4} value={content.takeaways} onChange={(takeaways) => change({ takeaways })} />
            <SelectField label="Kalkulator we wpisie" value={content.calculator ?? ''} onChange={(e) => change({ calculator: e.target.value || null })} hint="Policzy opłacalność polisy na przykładzie wybranej rasy."><option value="">Brak</option>{breeds.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}</SelectField>
            {others.length > 0 && (
              <fieldset>
                <legend className="mb-1 text-[14px] leading-5 text-lupek">Powiązane wpisy: {content.related.length}/6</legend>
                <div className="grid max-h-72 overflow-y-auto">{others.map((p) => <Checkbox key={p.slug} checked={content.related.includes(p.slug)} disabled={!content.related.includes(p.slug) && content.related.length >= 6} onChange={(e) => change({ related: e.target.checked ? [...content.related, p.slug] : content.related.filter((x) => x !== p.slug) })}>{p.title}</Checkbox>)}</div>
              </fieldset>
            )}
          </Group>

          {post.revisions.length > 0 && (
            <Card className="p-5">
              <details>
                <summary className="inline-flex min-h-11 items-center text-[16px] text-szary underline underline-offset-[3px]">Historia wersji: {post.revisions.length}</summary>
                <ol>{post.revisions.map((r) => <li key={r.revision} className="border-t border-linia py-3 text-[16px] leading-6"><p className="font-semibold">Wersja {r.revision}, {BLOG_STATUS[r.status].toLowerCase()}</p><p className="drobny">{formatMoment(r.createdAt)}, {r.author ?? 'System'}</p>{r.revision !== post.revision && <Button variant="drugi" size="maly" className="mt-2" onClick={() => !busy && void loadRevision(r.revision)}>Wczytaj<span className="sr-only"> wersję {r.revision}</span></Button>}</li>)}</ol>
              </details>
            </Card>
          )}
        </div>
      </fieldset>

      {picking !== null && (
        <MediaPicker
          title={picking === 'cover' ? 'Wybierz okładkę' : 'Wstaw zdjęcie do sekcji'}
          onClose={() => setPicking(null)}
          onPick={(a) => {
            if (picking === 'cover') change({ cover: { src: a.url, alt: '', width: a.width, height: a.height, credit: '' } });
            else insert(picking, '\n\n![', `](${a.url} "Podpis zdjęcia")\n\n`, 'Opis zdjęcia');
            setPicking(null);
          }}
        />
      )}
      {asking === 'leave' && <Dialog open title="Masz niezapisane zmiany" onClose={() => setAsking(null)} footer={<><Button variant="drugi" onClick={() => onClose()}>Odrzuć zmiany</Button><Button onClick={() => setAsking(null)}>Wróć do edycji</Button></>}><p>Jeśli wrócisz do listy, zmiany przepadną.</p></Dialog>}
      {asking === 'archive' && <Dialog open title="Przenieść wpis do archiwum?" onClose={() => setAsking(null)} footer={<><Button variant="drugi" onClick={() => setAsking(null)}>Anuluj</Button><Button onClick={() => { setAsking(null); void save('archived'); }}>Archiwizuj</Button></>}><p>Wpis zniknie ze strony, a jego adres będzie prowadzić na listę Poradnika.</p></Dialog>}
      {asking === 'delete' && <Dialog open title="Usunąć wpis na stałe?" onClose={() => setAsking(null)} canClose={() => !busy} footer={<><Button variant="drugi" onClick={() => !busy && setAsking(null)}>Anuluj</Button><Button busy={busy} busyLabel="Usuwam…" onClick={() => void remove()}>Usuń trwale</Button></>}><p>Usuniemy treść i historię wersji. Adres wpisu zacznie zwracać błąd 404. Nie da się tego cofnąć.</p></Dialog>}
      {asking !== null && typeof asking === 'object' && <Dialog open title={`Usunąć sekcję ${asking.section + 1}?`} onClose={() => setAsking(null)} footer={<><Button variant="drugi" onClick={() => setAsking(null)}>Anuluj</Button><Button onClick={() => { change({ sections: content.sections.filter((_, i) => i !== asking.section) }); setAsking(null); }}>Usuń sekcję</Button></>}><p>{content.sections[asking.section]?.title || 'Sekcja bez tytułu'} zniknie z wpisu. Do zapisania wpisu możesz to jeszcze odrzucić.</p></Dialog>}
    </div>
  );
}
