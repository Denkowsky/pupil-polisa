import type { MetadataRoute } from 'next';
import { SITE, indexingEnabled } from '@/config/site';

export default function robots(): MetadataRoute.Robots {
  if (!indexingEnabled) return { rules: { userAgent: '*', disallow: '/' } };
  return { rules: { userAgent: '*', allow: '/', disallow: ['/admin/', '/api/', '/go/'] }, sitemap: `${SITE.url}/sitemap.xml` };
}
