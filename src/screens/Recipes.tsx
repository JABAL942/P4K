'use client';
import { useState } from 'react';
import { A, copyText, useNav, useStore, useText } from '@/lib/app';
import { COUNTRIES } from '@/content/catalog';
import { PANTRY, RECIPES, UNITS } from '@/content/recipes';
import { amount } from '@/lib/logic';
import { FavButton, Icon, RecipeArt, RecipeCard } from '@/ui/bits';
import type { Recipe } from '@/content/types';
import { NotFound } from './Misc';

export function Recipes() {
  const { t } = useText(), { edits } = useStore();
  return <div className="wrap pt-32 pb-28"><h1>{t('recH')}</h1><p className="lead soft mt-5 mb-14 max-w-[50ch]!">{t('recP')}</p><div className="goods">{RECIPES.filter((r) => !edits.hiddenRecipes?.includes(r.id)).map((r) => <RecipeCard key={r.id} r={r} />)}</div></div>;
}
export function RecipeView({ id }: { id: string }) { const { edits } = useStore(), r = RECIPES.find((x) => x.id === id && !edits.hiddenRecipes?.includes(x.id)); return r ? <Dish key={id} r={r} /> : <NotFound />; }
function Dish({ r }: { r: Recipe }) {
  const { t, l, num, digits } = useText(), s = useStore(), { preview } = useNav(), [n, setN] = useState(r.serves), k = n / r.serves, c = COUNTRIES.find((x) => x.id === r.country)!, live = new Set(s.products.filter((p) => !p.hidden).map((p) => p.id));
  const line = (i: Recipe['items'][number]) => `${digits(amount(i.qty * k, i.unit))} ${l(UNITS[i.unit])}`.trim();
  const nameOf = (i: Recipe['items'][number]) => l(i.product ? s.products.find((p) => p.id === i.product)!.name : PANTRY[i.pantry!]);
  const share = async () => {
    const text = `${l(r.name)}\n\n${r.items.map((i) => `${line(i)} ${nameOf(i)}`).join('\n')}\n\n${r.steps.map((x, i) => `${i + 1}. ${l(x)}`).join('\n')}`;
    if (!preview && navigator.share) { try { await navigator.share({ title: l(r.name), url: location.href }); } catch { /* closed by the visitor */ } return; }
    s.toast((await copyText(preview ? text : location.href)) ? t('copied') : t('copyFail'));
  };
  return (<div className="wrap pt-28 pb-28">
    <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.1fr] items-center"><div className="shot aspect-[4/5] max-h-[78vh] w-full lg:order-last"><RecipeArt r={r} eager /></div>
      <div><p className="m-0"><A to="/recipes" className="link">{t('allRec')}</A></p><h1 className="mt-4">{l(r.name)}</h1><p className="lead soft mt-5">{l(r.text)}</p>
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-5 mt-8">{[[t('prep'), `${num(r.prep)} ${t('min')}`], [t('cook'), `${num(r.cook)} ${t('min')}`], [t('level'), t(`l${r.level}`)], [t('cuisine'), l(c.name)]].map(([a, b]) => <div key={a}><dt className="soft small">{a}</dt><dd className="m-0 font-semibold">{b}</dd></div>)}</dl>
        <div className="flex flex-wrap items-center gap-3 mt-8 noprint"><button type="button" className="btn gold" onClick={() => { s.add(r.items.filter((i) => i.product && live.has(i.product)).map((i) => ({ id: i.product!, qty: 1, done: false }))); s.track('recipe-list:' + r.id); s.toast(t('addedAll')); }}>{t('addAll')}</button><button type="button" className="btn" onClick={share}>{t('share')}</button><span className="text-pomegranate"><FavButton id={'r-' + r.id} label={l(r.name)} /></span></div></div></div>
    <div className="grid gap-x-20 gap-y-14 lg:grid-cols-[1fr_1.5fr] mt-20">
      <section><div className="flex flex-wrap items-center justify-between gap-4 mb-5"><h2 className="text-[2.2rem]!">{t('ingredients')}</h2><div className="flex items-center gap-3"><span className="soft">{t('serves')}</span><span className="step"><button type="button" className="round" aria-label={t('fewer')} disabled={n <= 1} onClick={() => setN(n - 1)}><Icon n="minus" /></button><b aria-live="polite">{num(n)}</b><button type="button" className="round" aria-label={t('moreQ')} disabled={n >= 40} onClick={() => setN(n + 1)}><Icon n="plus" /></button></span></div></div>
        <ul className="rows list-none p-0 m-0">{r.items.map((i, x) => <li key={x} className="grid grid-cols-[8.5rem_1fr] gap-3 py-3"><span className="soft num">{line(i)}</span>{i.product && live.has(i.product) ? <A to={`/market/${i.product}`} className="link">{nameOf(i)}</A> : <span>{nameOf(i)}</span>}</li>)}</ul></section>
      <section><h2 className="text-[2.2rem]! mb-5">{t('method')}</h2><ol className="method">{r.steps.map((x, i) => <li key={i}><p className="m-0 max-w-[62ch]">{l(x)}</p></li>)}</ol></section>
    </div></div>);
}
