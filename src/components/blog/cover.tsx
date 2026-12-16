import { BookOpen } from 'lucide-react';
import Image from 'next/image';
import type { BlogContent } from '@/lib/blog';

/** Okładka wpisu. Bez zdjęcia zostaje morelowe tło, kolor porad w brandbooku. `decorative`: obok stoi tytuł wpisu. */
export function PostCover({ cover, sizes, decorative = false, priority = false, eager = false }: { cover: BlogContent['cover']; sizes: string; decorative?: boolean; priority?: boolean; eager?: boolean }) {
  return (
    <div className="relative grid aspect-[16/10] place-items-center overflow-hidden rounded-pole bg-morela">
      {cover ? <Image src={cover.src} alt={decorative ? '' : cover.alt} fill sizes={sizes} preload={priority} {...(priority && { fetchPriority: 'high' as const })} {...(eager && { loading: 'eager' as const })} className="object-cover" /> : <BookOpen size={48} className="text-szary" aria-hidden />}
    </div>
  );
}
