import type { MetadataRoute } from 'next';
import { LANGS } from '@/content/types';
import { SITE } from '@/content/site';
import { allPaths } from '@/lib/seo';
export default function sitemap(): MetadataRoute.Sitemap {
  return allPaths().filter((p) => p[0] !== 'list').flatMap((p) => LANGS.map((l) => ({ url: `${SITE.url}/${[l, ...p].join('/')}`, alternates: { languages: Object.fromEntries(LANGS.map((x) => [x, `${SITE.url}/${[x, ...p].join('/')}`])) } })));
}
