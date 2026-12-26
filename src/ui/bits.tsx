'use client';
import type { PointerEvent as RP } from 'react';
import { useEffect, useState } from 'react';
import { A, LOCALE, useImg, useNav, useStore, useText } from '@/lib/app';
import { openState, storeNow } from '@/lib/logic';
import { SITE } from '@/content/site';
import { RECIPES } from '@/content/recipes';
import type { Dept, Product, Recipe } from '@/content/types';

const I = {
  heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z', list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', pin: 'M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  phone: 'M5 4h4l1.5 5-2.2 1.5a12 12 0 0 0 5.2 5.2L15 13.5l5 1.5v4a1.5 1.5 0 0 1-1.7 1.5C10.5 19.7 4.3 13.5 3.5 5.7A1.5 1.5 0 0 1 5 4z', menu: 'M3 7h18M3 13h18M3 19h12', x: 'M5 5l14 14M19 5L5 19', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3.5 6 3.5 9s-.5 6-3.5 9c-3-3-3.5-6-3.5-9S9 6 12 3z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', arrow: 'M4 12h16M14 6l6 6-6 6', search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20',
};
export const Icon = ({ n, flip }: { n: keyof typeof I; flip?: boolean }) => <svg className={'icon' + (flip ? ' flip' : '')} viewBox="0 0 24 24" aria-hidden="true"><path d={I[n]} /></svg>;

/** Proposed Parisa mark: a golden olive branch. Not the store's official logo. */
const LEAVES = [[20, 78, -62], [34, 66, -58], [48, 55, -52], [62, 45, -46], [77, 36, -40]].flatMap(([x, y, a]) => [[x, y, a], [x + 3, y - 1, a + 82]]);
export const Sprig = () => (
  <svg className="sprig" viewBox="0 0 110 100" fill="none" stroke="#d3ae66" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
    <path pathLength={1} d="M8 92C34 70 60 48 102 22" />
    {LEAVES.map(([x, y, a], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}><path pathLength={1} style={{ ['--n' as string]: i + 2 }} d="M0 0C7-6 16-6 23 0 16 5 7 5 0 0z" /></g>)}
    {[[40, 74], [66, 53]].map(([x, y], i) => <path key={x} pathLength={1} style={{ ['--n' as string]: 12 + i }} d={`M${x - 4} ${y - 8}q6 2 5 9a4.2 5.6 20 1 0 .1 0`} />)}
  </svg>
);
export const Mark = () => <svg viewBox="0 0 110 100" fill="#c6a15b" aria-hidden="true"><path d="M8 92C34 70 60 48 102 22" stroke="#c6a15b" strokeWidth="3" fill="none" />{LEAVES.map(([x, y, a], i) => <path key={i} transform={`translate(${x} ${y}) rotate(${a})`} d="M0 0C7-7 17-7 25 0 17 6 7 6 0 0z" />)}</svg>;
export const ARCH = 'M.5 0C.54.055.62.09.74.135.91.2 1 .29 1 .42V1H0V.42C0 .29.09.2.26.135.38.09.46.055.5 0Z';

export const Photo = ({ n, alt = '', eager }: { n: string; alt?: string; eager?: boolean }) => { const img = useImg(); return <img src={img(n)} alt={alt} width={800} height={1000} loading={eager ? 'eager' : 'lazy'} decoding="async" />; };
/** A product without a photograph gets its name set as calligraphy instead of an unrelated picture. */
export function ProductArt({ p, eager }: { p: Product; eager?: boolean }) {
  const { l, rtl } = useText();
  return p.img ? <Photo n={p.img} alt={l(p.name)} eager={eager} /> : <span className={'word girih' + (rtl ? ' latin' : '')} lang={rtl ? 'en' : 'ar'} dir={rtl ? 'ltr' : 'rtl'} aria-hidden="true">{rtl ? p.name[0] : p.name[1]}</span>;
}
export function RecipeArt({ r, eager }: { r: Recipe; eager?: boolean }) {
  const { l } = useText();
  return r.img ? <Photo n={r.img} alt={l(r.name)} eager={eager} /> : <span className="mosaic">{['chicken', 'sumac', 'flatbread', 'oil'].map((n) => <Photo key={n} n={n} eager={eager} />)}</span>;
}
export function AddButton({ id, plain }: { id: string; plain?: boolean }) {
  const { t } = useText(), s = useStore(), on = s.list.some((i) => i.id === id);
  return <button type="button" className={plain ? 'link' : 'btn ' + (on ? 'on' : 'gold')} aria-pressed={on} onClick={() => { if (on) s.setList((l) => l.filter((i) => i.id !== id)); else { s.add([{ id, qty: 1, done: false }]); s.track('list:' + id); } }}>{on ? t('inList') : t('add')}</button>;
}
export function FavButton({ id, label }: { id: string; label: string }) {
  const { t } = useText(), s = useStore(), on = s.favs.includes(id);
  return <button type="button" className={'round' + (on ? ' on' : '')} aria-pressed={on} aria-label={`${on ? t('saved') : t('save')}: ${label}`} onClick={() => s.fav(id)}><Icon n="heart" /></button>;
}
export function ProductCard({ p }: { p: Product }) {
  const { l } = useText();
  return <article className="good"><A to={`/market/${p.id}`} className="shot" tabIndex={-1} aria-hidden="true"><ProductArt p={p} /></A><FavButton id={p.id} label={l(p.name)} /><h3><A to={`/market/${p.id}`}>{l(p.name)}</A></h3><p className="soft">{l(p.text)}</p><div className="foot"><AddButton id={p.id} plain /></div></article>;
}
export function RecipeCard({ r }: { r: Recipe }) {
  const { l, t, num, sep } = useText();
  return <A to={`/recipes/${r.id}`} className="dish"><span className="shot"><RecipeArt r={r} /></span><h3>{l(r.name)}</h3><p className="soft small">{num(r.prep + r.cook)} {t('min')}{sep}{t(`l${r.level}`)}</p></A>;
}
export function Bay({ d }: { d: Dept }) {
  const { l } = useText(), { deptName } = useStore();
  const tilt = (e: RP<HTMLElement>) => { if (e.pointerType === 'touch') return; const el = e.currentTarget, b = el.getBoundingClientRect(); el.style.setProperty('--ry', `${((e.clientX - b.left) / b.width - 0.5) * 16}deg`); el.style.setProperty('--rx', `${(0.5 - (e.clientY - b.top) / b.height) * 10}deg`); };
  return <A to={`/departments/${d.id}`} className="bay" onPointerMove={tilt} onPointerLeave={(e) => { e.currentTarget.style.removeProperty('--ry'); e.currentTarget.style.removeProperty('--rx'); }}><span className="arch"><span><Photo n={d.img} /></span><svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true"><path d={ARCH} vectorEffect="non-scaling-stroke" /></svg></span><h3>{l(deptName(d))}</h3></A>;
}

const stamp = (hm: string) => new Date(`2023-01-01T${hm}:00Z`);
export function useTime() {
  const { lang } = useText();
  return { time: (hm: string) => new Intl.DateTimeFormat(LOCALE[lang], { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(stamp(hm)), day: (d: number, w: 'long' | 'short' = 'long') => new Intl.DateTimeFormat(LOCALE[lang], { weekday: w, timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + d))), date: (iso: string) => new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR-u-ca-gregory' : LOCALE[lang], { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z')) };
}
/** The clock starts after hydration, so server HTML never carries a stale time. */
export function useClock() {
  const [now, set] = useState<Date | null>(null);
  useEffect(() => { set(new Date()); const n = setInterval(() => set(new Date()), 20000); return () => clearInterval(n); }, []);
  return now;
}
export function OpenBadge() {
  const { t, sep } = useText(), { hours } = useStore(), f = useTime(), now = useClock();
  if (!now) return <span className="state" style={{ visibility: 'hidden' }}>{t('closedNow')}</span>;
  const s = openState(hours, now, SITE.timezone);
  return <span className={'state' + (s.open ? ' open' : '')}>{s.open ? `${t('openNow')}${sep}${t('until2')} ${f.time(s.at)}` : `${t('closedNow')}${s.at ? `${sep}${t('opens')} ${s.nextDay !== s.day ? f.day(s.nextDay!) + ' ' : ''}${f.time(s.at)}` : ''}`}</span>;
}
export const useToday = () => { const now = useClock(); return now ? storeNow(now, SITE.timezone).date : null; };
export const Out = ({ href, ...p }: { href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} target="_blank" rel="noopener noreferrer" {...p} />;
export function CallLink({ className = 'btn', children }: { className?: string; children?: React.ReactNode }) { const { t } = useText(), { track } = useStore(); return <a className={className} href={`tel:${SITE.tel}`} onClick={() => track('call')}>{children ?? <><Icon n="phone" />{t('callStore')}</>}</a>; }
export function DirLink({ className = 'btn', children }: { className?: string; children?: React.ReactNode }) { const { t } = useText(), { track } = useStore(); return <Out className={className} href={SITE.directions} onClick={() => track('directions')}>{children ?? <><Icon n="pin" />{t('ctaDir')}</>}</Out>; }
export const recipesFor = (id: string) => RECIPES.filter((r) => r.items.some((i) => i.product === id));
export function useVisible<T extends Element>(ref: React.RefObject<T | null>, margin = '200px') { const [v, set] = useState(false); useEffect(() => { if (!ref.current) return; const o = new IntersectionObserver(([e]) => set(e.isIntersecting), { rootMargin: margin }); o.observe(ref.current); return () => o.disconnect(); }, [ref, margin]); return v; }
export const usePreview = () => useNav().preview;
