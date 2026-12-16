import { JsonLd } from '@/components/json-ld';
import { PostCard } from '@/components/blog/post-card';
import { PostList } from '@/components/blog/post-list';
import { PageHeader } from '@/components/site/page-header';
import { EmptyState } from '@/components/ui/states';
import { siteOrigin } from '@/config/site';
import { BLOG_PATH, blogPath } from '@/lib/blog';
import { findPage, pageMetadata } from '@/lib/pages';
import { breadcrumbNode, itemListNode } from '@/lib/schema';
import { livePosts } from '@/server/public-blog';
import { getTexts } from '@/server/site-values';

export const generateMetadata = () => pageMetadata(BLOG_PATH);

export default async function BlogPage() {
  const t = await getTexts();
  const posts = await livePosts();
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: 'Poradnik', path: BLOG_PATH }];
  return (
    <>
      <PageHeader crumbs={crumbs} title={(await findPage(BLOG_PATH))!.h1} lead={t('poradnik.lead')} />
      <section aria-label="Wpisy" className="sekcja sekcja-mgla">
        <div className="kontener">
          {posts.length > 0 ? <PostList items={posts.map((p, i) => ({ slug: p.slug, topic: p.topic, card: <PostCard post={p} heading="h2" eager={i < 3} /> }))} /> : <EmptyState heading="h2" title={t('poradnik.pustyTytul')}>{t('poradnik.pusty')}</EmptyState>}
        </div>
      </section>
      <JsonLd nodes={[breadcrumbNode(crumbs, siteOrigin), itemListNode('Poradnik', posts.map((p) => ({ name: p.title, path: blogPath(p.slug) })), siteOrigin)]} />
    </>
  );
}
