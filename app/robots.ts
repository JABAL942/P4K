import type { MetadataRoute } from 'next';
import { SITE } from '@/content/site';
export default function robots(): MetadataRoute.Robots { return SITE.proposal ? { rules: { userAgent: '*', disallow: '/' } } : { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/dashboard'] }, sitemap: `${SITE.url}/sitemap.xml` }; }
