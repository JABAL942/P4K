import type { Metadata } from 'next';
import { COUNTRIES, DEPTS, PRODUCTS } from '@/content/catalog';
import { PANTRY, RECIPES, UNITS } from '@/content/recipes';
import { LANGS, pick, type L4, type Lang } from '@/content/types';
import { UI } from '@/content/ui';
import { SITE } from '@/content/site';
import { amount } from './logic';

const PAGES: Record<string, [L4, L4]> = { market: [UI.market, UI.marketP], departments: [UI.departments, UI.deptP], flavors: [UI.flavors, UI.globeP], recipes: [UI.recipes, UI.recP], list: [UI.list, UI.listP], visit: [UI.visit, UI.hours], privacy: [UI.privacy, UI.lead] };
export const allPaths = (): string[][] => [[], ...Object.keys(PAGES).map((p) => [p]), ...DEPTS.map((d) => ['departments', d.id]), ...PRODUCTS.map((p) => ['market', p.id]), ...RECIPES.map((r) => ['recipes', r.id])];
export function describe(path: string[]): { title: L4; text: L4; img: string } | null {
  const [a, id] = path; if (!a) return { title: UI.h1a, text: UI.lead, img: 'mezze-wide' };
  if (!id) return PAGES[a] ? { title: PAGES[a][0], text: a === 'visit' || a === 'privacy' ? UI.lead : PAGES[a][1], img: 'spice-wide' } : null;
  const x = path.length > 2 ? undefined : a === 'market' ? PRODUCTS.find((p) => p.id === id) : a === 'departments' ? DEPTS.find((d) => d.id === id) : a === 'recipes' ? RECIPES.find((r) => r.id === id) : undefined;
  return x ? { title: x.name, text: x.text, img: x.img ?? 'spice-wide' } : null;
}
export function metadataFor(lang: Lang, path: string[]): Metadata {
  const d = describe(path); if (!d) return { title: pick(UI.notFound, lang), robots: { index: false } };
  const tail = path.length ? '/' + path.join('/') : '', title = path.length ? `${pick(d.title, lang)} | ${SITE.name}` : `${SITE.name} | ${pick(UI.place, lang)}`, description = pick(d.text, lang);
  return {
    metadataBase: new URL(SITE.url), title, description, robots: SITE.proposal || path[0] === 'list' ? { index: false, follow: !SITE.proposal } : undefined,
    alternates: { canonical: `/${lang}${tail}`, languages: { ...Object.fromEntries(LANGS.map((l) => [l, `/${l}${tail}`])), 'x-default': `/en${tail}` } },
    openGraph: { title, description, url: `/${lang}${tail}`, siteName: SITE.name, type: path[0] === 'recipes' && path[1] ? 'article' : 'website', locale: { en: 'en_US', ar: 'ar', fa: 'fa_IR', tr: 'tr_TR' }[lang], images: [{ url: path.length ? `/img/${d.img}.webp` : '/og.jpg' }] }, twitter: { card: 'summary_large_image' },
  };
}
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Structured data uses listed facts only: no ratings, prices or stock. */
export function schemaFor(lang: Lang, path: string[]): object[] {
  const store = { '@context': 'https://schema.org', '@type': 'GroceryStore', '@id': `${SITE.url}/#store`, name: SITE.name, url: `${SITE.url}/${lang}`, telephone: SITE.tel, image: `${SITE.url}/og.jpg`, address: { '@type': 'PostalAddress', streetAddress: SITE.street, addressLocality: SITE.city, addressRegion: SITE.region, postalCode: SITE.zip, addressCountry: 'US' }, hasMap: SITE.maps, sameAs: [SITE.facebook], openingHoursSpecification: SITE.hours.flatMap((h, i) => (h ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek: DAY[i], opens: h[0], closes: h[1] }] : [])) };
  const out: object[] = path.length === 0 || path[0] === 'visit' ? [store] : [], r = path[0] === 'recipes' && RECIPES.find((x) => x.id === path[1]);
  if (r) out.push({ '@context': 'https://schema.org', '@type': 'Recipe', name: pick(r.name, lang), description: pick(r.text, lang), image: r.img ? [`${SITE.url}/img/${r.img}.webp`] : undefined, inLanguage: lang, prepTime: `PT${r.prep}M`, cookTime: `PT${r.cook}M`, totalTime: `PT${r.prep + r.cook}M`, recipeYield: String(r.serves), recipeCuisine: pick(COUNTRIES.find((c) => c.id === r.country)!.name, 'en'), recipeIngredient: r.items.map((i) => `${amount(i.qty, i.unit)} ${pick(UNITS[i.unit], lang)} ${pick(i.product ? PRODUCTS.find((p) => p.id === i.product)!.name : PANTRY[i.pantry!], lang)}`.replace(/\s+/g, ' ')), recipeInstructions: r.steps.map((s) => ({ '@type': 'HowToStep', text: pick(s, lang) })) });
  if (path.length) out.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [[], ...path.map((_, i) => path.slice(0, i + 1))].map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.length ? pick(describe(p)?.title ?? UI.home, lang) : pick(UI.home, lang), item: `${SITE.url}/${[lang, ...p].join('/')}` })) });
  return out;
}
