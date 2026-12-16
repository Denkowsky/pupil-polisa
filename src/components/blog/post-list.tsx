'use client';
import { useState, type ReactNode } from 'react';
import { ChoicePills } from '@/components/ui/choice';
import { TOPICS, type Topic } from '@/lib/blog-topics';
import { plural } from '@/lib/format';

/** Lista wpisów zawężana do tematu. Bez JavaScriptu widać wszystkie. */
export function PostList({ items }: { items: { slug: string; topic: Topic; card: ReactNode }[] }) {
  const [topic, setTopic] = useState<Topic | ''>('');
  const topics = (Object.keys(TOPICS) as Topic[]).filter((t) => items.some((i) => i.topic === t));
  const visible = items.filter((i) => !topic || i.topic === topic);
  return (
    <>
      {topics.length > 1 && <ChoicePills legend="Temat" name="temat" value={topic} onChange={(v) => setTopic(v as Topic | '')} options={[{ value: '', label: 'Wszystkie' }, ...topics.map((t) => ({ value: t, label: TOPICS[t] }))]} />}
      <p role="status" className="my-4 text-[16px] leading-6">{visible.length} {plural(visible.length, ['wpis', 'wpisy', 'wpisów'])}</p>
      <ul className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">{visible.map((i) => <li key={i.slug}>{i.card}</li>)}</ul>
    </>
  );
}
