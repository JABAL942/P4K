'use client';
import { A, useNav, useStore, useText } from '@/lib/app';
import { DEPTS } from '@/content/catalog';
import { RECIPES } from '@/content/recipes';
import { CAMPAIGNS } from '@/content/ui';
import { demoOffers } from '@/content/offers';
import { visibleOffers } from '@/lib/logic';
import { SITE, address } from '@/content/site';
import { useEffect, useState } from 'react';
import { JourneySection } from '@/ui/JourneySection';
import { GlobeSection } from '@/ui/GlobeSection';
import { Bay, CallLink, DirLink, OpenBadge, Out, ProductArt, RecipeArt, RecipeCard, useTime, useToday } from '@/ui/bits';

export function Offers() {
  const { t, l } = useText(), { products, edits } = useStore(), f = useTime(), today = useToday();
  if (!today) return <div className="min-h-[30rem]" />;
  const list = visibleOffers(edits.offers ?? demoOffers(today), today);
  if (!list.length) return <p className="lead">{t('noOffers')}</p>;
  return <div className="rows">{list.map((o) => <article key={o.id} className="offer">
    <div><p className="text-goldink m-0 font-semibold" style={{ color: 'var(--goldink)' }}>{l(CAMPAIGNS[o.campaign])}</p><h3 className="mt-1 text-[1.8rem]!">{l(o.title)}</h3></div>
    <div><p className="m-0">{l(o.text)}</p>{o.price && <p className="m-0 mt-1 font-bold num" dir="ltr">{o.price}</p>}<p className="soft small mt-1 mb-2">{o.start > today ? `${t('from')} ${f.date(o.start)}` : `${t('until')} ${f.date(o.end)}`}</p>{o.demo && <span className="demo">{t('demo')}</span>}</div>
    <div className="pics">{o.products.map((id) => products.find((p) => p.id === id)).filter((p) => p && !p.hidden).map((p) => <A key={p!.id} to={`/market/${p!.id}`} className="shot [&_.word]:text-lg!" aria-label={l(p!.name)}><ProductArt p={p!} /></A>)}</div>
  </article>)}</div>;
}

type Rating = { configured: boolean; rating?: number; count?: number };
export function Reviews() {
  const { t, num } = useText(), { preview } = useNav(), { track } = useStore(), [r, set] = useState<Rating | null>(null);
  // Ratings appear only when the owner has connected Google Places; nothing is ever made up here.
  useEffect(() => { if (preview) return; const c = new AbortController(); fetch('/api/reviews', { signal: c.signal }).then((x) => (x.ok ? x.json() : null)).then(set).catch(() => {}); return () => c.abort(); }, [preview]);
  return <div><h2>{t('revH')}</h2>{r?.configured && r.rating && <p className="mt-5 text-2xl num">{num(r.rating)} / {num(5)} <span className="soft text-base">({num(r.count ?? 0)}) {t('onGoogle')}</span></p>}<p className="lead soft mt-5 max-w-[46ch]!">{t('revP')}</p><div className="flex flex-wrap gap-3 mt-7"><Out className="btn" href={SITE.maps} onClick={() => track('reviews')}>{t('revRead')}</Out><Out className="btn" href={SITE.maps} onClick={() => track('reviews')}>{t('revLeave')}</Out></div></div>;
}

export function Home() {
  const { t } = useText(), { edits } = useStore(), hide = new Set(edits.hiddenRecipes), dishes = RECIPES.filter((r) => !hide.has(r.id)), depts = DEPTS.filter((d) => !edits.depts?.[d.id]?.hidden), [big, ...rest] = [...dishes.slice(3, 4), ...dishes.slice(0, 3), ...dishes.slice(4)], { l } = useText();
  return (<>
    <JourneySection />
    <section className="wrap sec"><div className="grid gap-5 lg:grid-cols-[1.2fr_1fr] items-end mb-14"><h2>{t('deptH')}</h2><p className="lead soft">{t('deptP')}</p></div><div className="arcade">{depts.map((d) => <Bay key={d.id} d={d} />)}</div><p className="small soft mt-12">{t('proposed')}</p></section>
    <GlobeSection />
    <section className="wrap sec"><h2 className="mb-12">{t('offersH')}</h2><Offers /></section>
    <section className="bg-cream"><div className="wrap sec"><div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] items-center mb-14">
      {big && <A to={`/recipes/${big.id}`} className="shot aspect-[4/3] [&_img]:object-[50%_60%]" aria-label={l(big.name)}><RecipeArt r={big} /></A>}
      <div><h2>{t('recH')}</h2><p className="lead soft mt-5">{t('recP')}</p>{big && <p className="mt-8 text-2xl font-display"><A to={`/recipes/${big.id}`} className="link">{l(big.name)}</A></p>}<p className="mt-6"><A to="/recipes" className="btn">{t('allRec')}</A></p></div></div>
      <div className="rail" tabIndex={0} role="group" aria-label={t('recipes')}>{rest.slice(0, 6).map((r) => <RecipeCard key={r.id} r={r} />)}</div></div></section>
    <section className="dark emerald girih"><div className="wrap sec grid gap-x-20 gap-y-16 lg:grid-cols-2"><div><h2>{t('visitH')}</h2><p className="text-xl mt-6"><OpenBadge /></p><p className="text-xl mt-2"><span dir="ltr">{address}</span><br /><span dir="ltr">{SITE.phone}</span></p><div className="flex flex-wrap gap-3 mt-7"><DirLink className="btn gold" /><CallLink /></div><p className="mt-7"><A to="/visit" className="link">{t('hours')}</A></p></div><Reviews /></div></section>
  </>);
}
