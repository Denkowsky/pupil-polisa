'use client';
import { FileDown, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { SelectField, TextField } from '@/components/ui/field';
import { EmptyState, LoadingRows } from '@/components/ui/states';
import { BLOG_SORTS, BLOG_STATUS, EMPTY_POST, TOPICS, blogPath, isScheduled, sortPosts, type AdminPost, type BlogSort, type BlogStatus, type EditablePost, type Topic } from '@/lib/blog';
import { plural } from '@/lib/format';
import { formatMoment } from '@/lib/offer-review';
import { normalizeForSearch } from '@/lib/search';
import { api } from '../api';
import { TaskMessages, useLoaded, usePanel, useTask } from '../panel-context';
import { PostEditor, type BreedChoice } from './post-editor';

const SORT_KEY = 'panel-poradnik-kolejnosc';
const NEW_POST: EditablePost = { id: null, revision: 0, status: 'draft', publishedAt: null, content: EMPTY_POST, revisions: [] };

export function PostStatus({ post }: { post: { status: BlogStatus; publishedAt: string | null } }) {
  if (post.status === 'code') return <Badge tone="jasna">W kodzie</Badge>;
  return <StatusBadge status={post.status === 'archived' ? 'archiwum' : post.status === 'draft' ? 'szkic' : isScheduled(post) ? 'zaplanowane' : 'opublikowane'} />;
}

export function BlogView() {
  const admin = usePanel().user?.role === 'admin';
  const { data, busy: loading, error: loadError, reload } = useLoaded(() => api<{ posts: AdminPost[]; breeds: BreedChoice[] }>('blog'));
  const { busy, error, success, run, announce } = useTask();
  const [editing, setEditing] = useState<EditablePost | null>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<BlogStatus | ''>('');
  const [topic, setTopic] = useState<Topic | ''>('');
  const [sort, setSort] = useState<BlogSort>('published');
  const [archiving, setArchiving] = useState<AdminPost | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SORT_KEY);
      if (saved && saved in BLOG_SORTS) setSort(saved as BlogSort);
    } catch { /* brak dostępu do pamięci: zostaje domyślna kolejność */ }
  }, []);
  const changeSort = (value: BlogSort) => {
    setSort(value);
    try {
      localStorage.setItem(SORT_KEY, value);
    } catch { /* kolejność zadziała do zamknięcia karty */ }
  };

  if (!data) return loading ? <LoadingRows rows={4} label="Wczytuję wpisy" /> : <div className="grid justify-items-start gap-4"><TaskMessages error={loadError} /><Button variant="drugi" onClick={() => void reload()}>Spróbuj ponownie</Button></div>;

  const { posts, breeds } = data;
  if (editing) {
    return (
      <PostEditor
        initial={editing}
        posts={posts}
        breeds={breeds}
        onClose={(message) => {
          setEditing(null);
          void reload();
          if (message) announce(message);
        }}
      />
    );
  }

  const fetchPost = async (p: AdminPost) => (await api<{ post: EditablePost }>('blog', undefined, p.id ? `?id=${p.id}` : `?kod=${p.slug}`)).post;
  const open = (p: AdminPost) => !busy && void run(async () => setEditing(await fetchPost(p)));
  /** Zmiana statusu z listy używa świeżo pobranej wersji, więc nie nadpisze cudzej treści. */
  const move = async (p: AdminPost, next: 'draft' | 'published' | 'archived', message: string) => {
    const ok = await run(async () => {
      const post = await fetchPost(p);
      await api('blog', { action: 'save', id: p.id, revision: post.revision, status: next, publishAt: next === 'published' ? post.publishedAt : null, content: post.content });
    });
    setArchiving(null);
    await reload();
    if (ok) announce(message);
  };
  const importAll = async () => {
    let imported = 0;
    const ok = await run(async () => void (imported = (await api<{ imported: number }>('blog', { action: 'import', slugs: null })).imported));
    await reload();
    if (ok) announce(`Zaimportowano ${imported} ${plural(imported, ['wpis', 'wpisy', 'wpisów'])}. Adresy i wygląd stron się nie zmieniły.`);
  };

  const inCode = posts.filter((p) => p.status === 'code').length;
  const wanted = normalizeForSearch(query);
  const visible = sortPosts(posts.filter((p) => (!status || p.status === status) && (!topic || p.topic === topic) && (!wanted || normalizeForSearch(`${p.title} ${p.slug}`).includes(wanted))), sort);

  return (
    <div className="grid grid-cols-1 gap-5">
      <Card className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr]">
        <TextField label="Szukaj po tytule lub adresie" type="search" name="szukaj" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
        <SelectField label="Status" name="status" value={status} onChange={(e) => setStatus(e.target.value as BlogStatus | '')}><option value="">Wszystkie</option>{Object.entries(BLOG_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
        <SelectField label="Kategoria" name="kategoria" value={topic} onChange={(e) => setTopic(e.target.value as Topic | '')}><option value="">Wszystkie</option>{Object.entries(TOPICS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
        <SelectField label="Kolejność" name="kolejnosc" value={sort} onChange={(e) => changeSort(e.target.value as BlogSort)}>{Object.entries(BLOG_SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-[16px] leading-6">{visible.length} {plural(visible.length, ['wpis', 'wpisy', 'wpisów'])}</p>
        <Button onClick={() => setEditing(NEW_POST)}><Plus size={18} aria-hidden />Nowy wpis</Button>
      </div>
      {admin && inCode > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
          <p className="max-w-[560px] text-[16px] leading-6"><strong className="font-semibold">Wpisy zapisane w kodzie: {inCode}.</strong> Zaimportuj je, żeby edytować je w panelu. Adresy, daty i okładki zostaną bez zmian.</p>
          <Button variant="drugi" busy={busy} busyLabel="Importuję…" onClick={() => void importAll()}><FileDown size={18} aria-hidden />Importuj wszystkie</Button>
        </Card>
      )}
      <TaskMessages error={error || loadError} success={success} />
      {visible.length === 0 ? (
        <EmptyState heading="h2" title={posts.length === 0 ? 'Nie ma jeszcze wpisów' : 'Żaden wpis nie pasuje do filtrów'}>{posts.length === 0 ? 'Zacznij od przycisku „Nowy wpis”.' : 'Zmień status, kategorię albo szukany tekst.'}</EmptyState>
      ) : (
        <ul className="grid gap-4">
          {visible.map((p) => {
            const name = <span className="sr-only">: {p.title}</span>;
            return (
              <li key={p.id ?? p.slug}>
                <Card className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0"><h2 className="text-[18px]! leading-6! font-bold! break-words">{p.title}</h2><p className="drobny break-all">{blogPath(p.slug)}</p></div>
                    <PostStatus post={p} />
                  </div>
                  <p className="drobny mt-2">{TOPICS[p.topic]}. {p.publishedAt ? `${isScheduled(p) ? 'Publikacja zaplanowana' : 'Publikacja'}: ${formatMoment(p.publishedAt)}. ` : 'Jeszcze niepublikowany. '}{p.updatedAt && `Ostatnia zmiana: ${formatMoment(p.updatedAt)}.`}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button variant="drugi" size="maly" onClick={() => open(p)}>{p.status === 'code' ? 'Podgląd i import' : 'Edytuj'}{name}</Button>
                    {(p.status === 'code' || (p.status === 'published' && !isScheduled(p))) && <a className="btn btn-drugi btn-maly" href={blogPath(p.slug)} target="_blank">Zobacz na stronie<span className="sr-only">: {p.title} (nowa karta)</span></a>}
                    {admin && p.status === 'draft' && <Button variant="drugi" size="maly" onClick={() => !busy && void move(p, 'published', 'Opublikowano wpis.')}>Opublikuj{name}</Button>}
                    {admin && p.status === 'published' && <Button variant="drugi" size="maly" onClick={() => !busy && void move(p, 'draft', 'Cofnięto publikację. Wpis jest teraz szkicem.')}>Cofnij publikację{name}</Button>}
                    {admin && (p.status === 'draft' || p.status === 'published') && <Button variant="drugi" size="maly" onClick={() => setArchiving(p)}>Archiwizuj{name}</Button>}
                    {admin && p.status === 'archived' && <Button variant="drugi" size="maly" onClick={() => !busy && void move(p, 'draft', 'Przywrócono wpis jako szkic.')}>Przywróć jako szkic{name}</Button>}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      {archiving && (
        <Dialog open title="Przenieść wpis do archiwum?" onClose={() => setArchiving(null)} canClose={() => !busy} footer={<><Button variant="drugi" onClick={() => !busy && setArchiving(null)}>Anuluj</Button><Button busy={busy} busyLabel="Archiwizuję…" onClick={() => void move(archiving, 'archived', 'Przeniesiono wpis do archiwum.')}>Archiwizuj</Button></>}>
          <p><strong className="font-semibold">{archiving.title}</strong> zniknie ze strony, a jego adres będzie prowadzić na listę Poradnika. Wpis możesz przywrócić.</p>
        </Dialog>
      )}
    </div>
  );
}
