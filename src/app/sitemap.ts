import type { MetadataRoute } from 'next';
import { SITE } from '@/config/site';
import { getPages } from '@/lib/pages';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return (await getPages()).map((page) => ({
    url: `${SITE.url}${page.path}`,
    ...(page.updatedAt ? { lastModified: page.updatedAt } : {}),
  }));
}
