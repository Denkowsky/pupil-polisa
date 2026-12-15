import type { MetadataRoute } from 'next';
import { SITE } from '@/config/site';
import { getPages } from '@/lib/pages';

export default function sitemap(): MetadataRoute.Sitemap {
  return getPages().map((page) => ({
    url: `${SITE.url}${page.path}`,
    ...(page.updatedAt ? { lastModified: page.updatedAt } : {}),
  }));
}
