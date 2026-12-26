'use client';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { A, useStore, useText } from '@/lib/app';
import { COUNTRIES, DEPTS } from '@/content/catalog';
import { searchProducts } from '@/lib/logic';
import { AddButton, CallLink, DirLink, FavButton, Icon, Photo, ProductArt, ProductCard, RecipeCard, recipesFor } from '@/ui/bits';
import { Boundary, canWebGL, isLite, isStill } from '@/three/Boundary';
import type { Product } from '@/content/types';
import { NotFound } from './Misc';

const Viewer = lazy(() => import('@/three/ModelViewer'));
export function Market() {
  const { t, l, num } = useText(), { products, track, deptName } = useStore(), [q, setQ] = useState(''), [dept, setDept] = useState(''), [country, setCountry] = useState('');
  const found = useMemo(() => searchProducts(products, q, dept, country), [products, q, dept, country]);
  useEffect(() => { const s = q.trim().toLowerCase(); if (s.length < 3) return; const n = setTimeout(() => track('search:' + s.slice(0, 40)), 1200); return () => clearTimeout(n); }, [q, track]);
  return (<div className="wrap pt-32 pb-28">
    <h1>{t('market')}</h1><p className="lead soft mt-5 max-w-[52ch]!">{t('marketP')}</p>
    <div className="grid gap-3 mt-10 md:grid-cols-[2fr_1fr_1fr]" role="search">
      <label className="relative"><span className="sr-only">{t('search')}</span><input className="field pe-12!" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} autoComplete="off" /><span className="absolute inset-y-0 end-4 grid place-items-center pointer-events-none"><Icon n="search" /></span></label>
      <label><span className="sr-only">{t('department')}</span><select className="field" value={dept} onChange={(e) => setDept(e.target.value)}><option value="">{t('allDepts')}</option>{DEPTS.map((d) => <option key={d.id} value={d.id}>{l(deptName(d))}</option>)}</select></label>
      <label><span className="sr-only">{t('cuisine')}</span><select className="field" value={country} onChange={(e) => setCountry(e.target.value)}><option value="">{t('allCuisines')}</option>{COUNTRIES.map((c) => <option key={c.id} value={c.id}>{l(c.name)}</option>)}</select></label>
    </div>
    <p className="soft mt-5 mb-8 flex flex-wrap gap-x-6" aria-live="polite"><span>{num(found.length)} {t('results')}</span>{(q || dept || country) && <button type="button" className="link" onClick={() => { setQ(''); setDept(''); setCountry(''); }}>{t('clear')}</button>}</p>
    {found.length ? <div className="goods">{found.map((p) => <ProductCard key={p.id} p={p} />)}</div> : <div className="py-16"><p className="lead max-w-[46ch]!">{t('none')}</p><p className="mt-6"><CallLink /></p></div>}
    <p className="small soft mt-16">{t('availNote')}</p>
  </div>);
}
export function ProductView({ id }: { id: string }) {
  const { products } = useStore(), p = products.find((x) => x.id === id && !x.hidden);
  return p ? <Detail key={id} p={p} /> : <NotFound />;
}
function Detail({ p }: { p: Product }) {
  const { t, l } = useText(), { products, track, deptName } = useStore(), d = DEPTS.find((x) => x.id === p.dept)!, [mode, setMode] = useState<{ gl: boolean; lite: boolean; still: boolean } | null>(null), [solid, setSolid] = useState(true);
  useEffect(() => { track('product:' + p.id); setMode({ gl: canWebGL(), lite: isLite(), still: isStill() }); }, [p.id, track]);
  const show = p.model && mode?.gl && solid, more = products.filter((x) => x.dept === p.dept && x.id !== p.id && !x.hidden).slice(0, 4), dishes = recipesFor(p.id);
  return (<div className="wrap pt-28 pb-28">
    <div className="grid gap-x-16 gap-y-10 lg:grid-cols-2 items-center">
      <div className="shot aspect-[4/5] max-h-[80vh] w-full">
        {show ? <div className="absolute inset-0 cursor-grab" style={{ background: 'radial-gradient(circle at 50% 45%, #0f5a45, #052219)' }}><Boundary fallback={<ProductArt p={p} eager />}><Suspense fallback={null}><Viewer model={p.model!} lite={mode!.lite} still={mode!.still} /></Suspense></Boundary><p className="absolute bottom-4 inset-x-0 m-0 text-center text-ivory small pointer-events-none">{t('rotate')}</p></div> : <ProductArt p={p} eager />}
      </div>
      <div>
        <p className="m-0"><A to={`/departments/${d.id}`} className="link">{l(deptName(d))}</A></p>
        <div className="flex items-start justify-between gap-4 mt-3"><h1>{l(p.name)}</h1><span className="mt-2 text-pomegranate"><FavButton id={p.id} label={l(p.name)} /></span></div>
        <p className="lead soft mt-5 max-w-[46ch]!">{l(p.text)}</p>
        <div className="flex flex-wrap gap-3 mt-8"><AddButton id={p.id} /><CallLink><Icon n="phone" />{t('avail')}</CallLink><DirLink /></div>
        {p.model && mode?.gl && p.img && <p className="mt-5"><button type="button" className="link min-h-11" onClick={() => setSolid(!solid)}>{solid ? t('viewPhoto') : t('view3d')}</button></p>}
        {d.note && <p className="mt-5 ps-4 border-s-2 border-pomegranate">{l(d.note)}</p>}
        <p className="small soft mt-5">{t('availNote')}</p>
        <p className="mt-8 mb-0 font-semibold">{t('cuisines')}</p><p className="soft mt-1">{COUNTRIES.filter((c) => p.from.includes(c.id)).map((c) => l(c.name)).join(l([', ', '، ', '، ', ', ']))}</p>
      </div>
    </div>
    {dishes.length > 0 && <section className="mt-24"><h2 className="text-[2.4rem]! mb-8">{t('usedIn')}</h2><div className="goods">{dishes.slice(0, 4).map((r) => <RecipeCard key={r.id} r={r} />)}</div></section>}
    {more.length > 0 && <section className="mt-24"><h2 className="text-[2.4rem]! mb-8">{t('more')}</h2><div className="goods">{more.map((x) => <ProductCard key={x.id} p={x} />)}</div></section>}
  </div>);
}
export function Department({ id }: { id: string }) {
  const { t, l } = useText(), { products, edits, deptName } = useStore(), d = DEPTS.find((x) => x.id === id);
  if (!d || edits.depts?.[d.id]?.hidden) return <NotFound />;
  const goods = products.filter((p) => p.dept === id && !p.hidden), dishes = [...new Set(goods.flatMap((p) => recipesFor(p.id)))].slice(0, 4), i = DEPTS.indexOf(d), next = DEPTS[(i + 1) % DEPTS.length];
  return (<>
    <section className="dark emerald girih"><div className="wrap grid lg:grid-cols-2 gap-x-16 gap-y-10 items-end pt-28"><div className="pb-4 lg:pb-20"><h1>{l(deptName(d))}</h1><p className="lead mt-6">{l(d.text)}</p>{d.note && <p className="mt-6 ps-4 border-s-2 border-gold max-w-[44ch]">{l(d.note)}</p>}<div className="flex flex-wrap gap-3 mt-8"><CallLink className="btn gold"><Icon n="phone" />{t('avail')}</CallLink><DirLink /></div></div>
      <div className="arch max-w-[26rem] w-[80%] lg:w-full mx-auto aspect-[4/5]!"><span><Photo n={d.img} alt={l(deptName(d))} eager /></span></div></div></section>
    <section className="wrap sec"><h2 className="mb-10">{t('featured')}</h2><div className="goods">{goods.map((p) => <ProductCard key={p.id} p={p} />)}</div><p className="small soft mt-10">{t('proposed')}</p></section>
    {dishes.length > 0 && <section className="bg-cream"><div className="wrap sec"><h2 className="mb-10">{t('related')}</h2><div className="goods">{dishes.map((r) => <RecipeCard key={r.id} r={r} />)}</div></div></section>}
    <A to={`/departments/${next.id}`} className="block bg-ivory no-underline"><span className="wrap flex items-center justify-between py-14 font-display text-[clamp(1.8rem,4vw,3.2rem)]">{l(deptName(next))}<Icon n="arrow" flip /></span></A>
  </>);
}
