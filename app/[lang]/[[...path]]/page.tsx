import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLang } from '@/content/types';
import { allPaths, describe, metadataFor, schemaFor } from '@/lib/seo';
import { Screen } from '@/screens/App';

type P = { params: Promise<{ lang: string; path?: string[] }> };
export const generateStaticParams = () => allPaths().map((path) => ({ path }));
export async function generateMetadata({ params }: P): Promise<Metadata> { const { lang, path = [] } = await params; return isLang(lang) ? metadataFor(lang, path) : {}; }
export default async function Page({ params }: P) {
  const { lang, path = [] } = await params;
  // Products added in the dashboard demo exist only in the visitor's browser, so those ids are resolved there.
  if (!isLang(lang) || (!describe(path) && !(path[0] === 'market' && path[1]?.startsWith('new')))) notFound();
  return <>{schemaFor(lang, path).map((s, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s).replace(/</g, '\\u003c') }} />)}<Screen /></>;
}
