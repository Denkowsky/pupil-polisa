import { notFound, permanentRedirect, redirect } from 'next/navigation';
import Link from 'next/link';
import { JsonLd } from '@/components/json-ld';
import { ExampleCard, SectionBody } from '@/components/blog/article-body';
import { PostCover } from '@/components/blog/cover';
import { PostCard } from '@/components/blog/post-card';
import { CostCalculator } from '@/components/breed/cost-calculator';
import { OfferCard } from '@/components/ranking/offer-card';
import { PageHeader, Section } from '@/components/site/page-header';
import { Accordion } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { COMMISSION_NOTE } from '@/config/affiliate';
import { siteOrigin } from '@/config/site';
import { BLOG_PATH, TOPICS, blogPath, takeaways } from '@/lib/blog';
import { conditionsByCost } from '@/lib/breeds';
import { getBreeds, getInsurers } from '@/lib/content';
import { formatDate } from '@/lib/format';
import type { Embed } from '@/lib/markdown';
import { toOffers } from '@/lib/offers';
import { pageMetadata } from '@/lib/pages';
import { blogPostNode, breadcrumbNode, faqNode } from '@/lib/schema';
import { SPECIES, breedPath } from '@/lib/species';
import { livePosts, resolvePost } from '@/server/public-blog';
import { withLogos } from '@/server/site-images';
import { getTexts } from '@/server/site-values';

type Props = PageProps<'/blog/[slug]'>;

export const generateStaticParams = async () => (await livePosts()).map(({ slug }) => ({ slug }));
export const generateMetadata = async ({ params }: Props) => pageMetadata(blogPath((await params).slug));

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const found = await resolvePost(slug);
  if (!found) notFound();
  if ('archived' in found) redirect(BLOG_PATH);
  if ('moveTo' in found) permanentRedirect(blogPath(found.moveTo));
  const { post } = found;
  const { content } = post;
  const t = await getTexts();

  const all = await livePosts();
  const chosen = content.related.map((s) => all.find((p) => p.slug === s)).filter((p) => p !== undefined);
  const others = all.filter((p) => p.slug !== slug && !chosen.includes(p)).sort((a, b) => Number(b.topic === post.topic) - Number(a.topic === post.topic));
  const related = chosen.length > 0 ? chosen : others.slice(0, 3);
  const breed = getBreeds().find((b) => b.id === content.calculator);
  const summary = takeaways(content);
  const offers = await withLogos(toOffers(await getInsurers()));
  const embed = ({ name, attrs }: Embed) => {
    const species = attrs.gatunek === 'pies' ? 'dog' : attrs.gatunek === 'kot' ? 'cat' : undefined;
    // Wycofana oferta znika też z wpisów.
    const shown = name === 'oferta' ? offers.filter((o) => o.slug === attrs.slug) : offers.filter((o) => o.type === 'insurance' && (!species || o.species.includes(species))).slice(0, 3);
    return shown.length > 0 && <ul className="karty-we-wpisie">{shown.map((o) => <OfferCard key={o.slug} offer={o} position={name === 'ranking' ? shown.indexOf(o) + 1 : undefined} species={species} />)}</ul>;
  };
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: 'Poradnik', path: BLOG_PATH }, { name: post.title, path: blogPath(slug) }];
  const published = new Date(post.publishedAt);
  const updated = new Date(post.updatedAt);
  const toc = [...content.sections.map((s) => ({ id: s.id, title: s.title })), ...(breed ? [{ id: 'kalkulator', title: t('poradnik.kalkulator') }] : []), ...(content.faq.length > 0 ? [{ id: 'pytania', title: 'Częste pytania' }] : [])];

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        title={post.title}
        badges={<><Badge tone="morela">{TOPICS[post.topic]}</Badge>{post.kicker && <Badge tone="jasna">{post.kicker}</Badge>}</>}
        lead={content.lead}
        aside={post.cover && (
          <figure>
            <PostCover cover={post.cover} sizes="(min-width: 768px) 440px, 92vw" priority />
            {post.cover.credit && <figcaption className="drobny mt-2">Zdjęcie: {post.cover.credit}</figcaption>}
          </figure>
        )}
      >
        <p className="drobny mt-4">
          <time dateTime={post.publishedAt}>{formatDate(published)}</time>
          {formatDate(updated) !== formatDate(published) && updated > published && <>, aktualizacja <time dateTime={post.updatedAt}>{formatDate(updated)}</time></>}, {post.minutes} min czytania
        </p>
      </PageHeader>

      <div className="kontener pb-14">
        {summary.length > 0 && (
          <section aria-labelledby="w-skrocie" className="mb-8 max-w-[800px] rounded-karta bg-morela p-5 md:p-6">
            <h2 id="w-skrocie" className="text-[20px]! leading-[26px]!">{t('poradnik.wSkrocie')}</h2>
            <ul className="mt-3 grid list-disc gap-2 pl-5">{summary.map((s) => <li key={s}>{s}</li>)}</ul>
          </section>
        )}
        {toc.length > 2 && (
          <nav aria-label="Na tej stronie" className="mb-10 border-y border-linia py-4">
            <ul className="flex flex-wrap gap-x-6 gap-y-1 text-[16px]">{toc.map((s) => <li key={s.id}><a className="link inline-flex min-h-8 items-center" href={`#${s.id}`}>{s.title}</a></li>)}</ul>
          </nav>
        )}
        <article className="tresc" aria-label={post.title}>
          {content.sections.map((s) => <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`}><h2 id={`${s.id}-h`}>{s.title}</h2><SectionBody section={s} sources={content.sources} embed={embed} /></section>)}
        </article>
        {content.example.title && <div className="mt-10"><ExampleCard example={content.example} /></div>}
        {content.sources.length > 0 && (
          <section aria-labelledby="zrodla" className="mt-10 max-w-[800px]">
            <h2 id="zrodla" className="text-[20px]! leading-[26px]!">Źródła</h2>
            <ol className="mt-3 grid list-decimal gap-2 pl-5 text-[16px] leading-6">{content.sources.map((s, i) => <li key={s.url} id={`zrodlo-${i + 1}`}><a className="link break-words" href={s.url} target="_blank" rel="noopener">{s.label}<span className="sr-only"> (nowa karta)</span></a></li>)}</ol>
          </section>
        )}
        {content.tags.length > 0 && <p className="drobny mt-8">Tematy: {content.tags.join(', ')}</p>}
      </div>

      {breed && (
        <Section id="kalkulator" tone="mgla" title={t('poradnik.kalkulator')} lead={<>Przykład dla rasy <Link className="link" href={breedPath(breed.data.species, breed.id)}>{breed.data.name}</Link>.</>}>
          <CostCalculator breedName={breed.data.name} species={breed.data.species} premiumRangePLN={breed.data.estimatedMonthlyPremiumPLN} conditions={conditionsByCost(breed).map(({ name, avgTreatmentCostPLN, costBasis, coveredUsually }) => ({ name, avgTreatmentCostPLN, costBasis, coveredUsually }))} />
        </Section>
      )}
      {content.faq.length > 0 && <Section id="pytania" title="Częste pytania"><Accordion label="Częste pytania" items={content.faq} /></Section>}
      <Section id="oferty" tone="mgla" title={t('poradnik.oferty')} lead={COMMISSION_NOTE}><ButtonLink href="/ranking/">{t('poradnik.ofertyPrzycisk')}</ButtonLink></Section>
      {related.length > 0 && <Section id="inne-wpisy" title={t('poradnik.inne')}><ul className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">{related.map((p) => <li key={p.slug}><PostCard post={p} /></li>)}</ul></Section>}
      <JsonLd nodes={[blogPostNode(post, blogPath(slug), siteOrigin), breadcrumbNode(crumbs, siteOrigin), ...(content.faq.length > 0 ? [faqNode(content.faq)] : [])]} />
    </>
  );
}
