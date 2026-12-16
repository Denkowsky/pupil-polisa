import { CardLink } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { PostSummary } from '@/lib/blog';
import { TOPICS, blogPath } from '@/lib/blog-topics';
import { formatDate } from '@/lib/format';
import { PostCover } from './cover';

export function PostCard({ post, heading: Heading = 'h3', eager = false }: { post: PostSummary; heading?: 'h2' | 'h3'; eager?: boolean }) {
  return (
    <CardLink href={blogPath(post.slug)} className="h-full p-3">
      <PostCover cover={post.cover} sizes="(min-width: 768px) 310px, 92vw" decorative eager={eager} />
      <div className="px-3 pt-4 pb-3">
        <Badge tone="morela">{TOPICS[post.topic]}</Badge>
        <Heading className="mt-3 text-[20px]! leading-[26px]!">{post.title}</Heading>
        <p className="mt-2 text-[16px] leading-6">{post.description}</p>
        <p className="drobny mt-3"><time dateTime={post.publishedAt}>{formatDate(new Date(post.publishedAt))}</time>, {post.minutes} min czytania</p>
      </div>
    </CardLink>
  );
}
