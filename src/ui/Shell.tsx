'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { A, useNav, useStore, useText } from '@/lib/app';
import { SITE, address } from '@/content/site';
import { LANGS, type Lang } from '@/content/types';
import type { UIKey } from '@/content/ui';
import { ARCH, CallLink, DirLink, Icon, Mark, OpenBadge, Out, Sprig } from './bits';

const LINKS: [string, UIKey][] = [['/', 'home'], ['/market', 'market'], ['/departments', 'departments'], ['/flavors', 'flavors'], ['/recipes', 'recipes'], ['/visit', 'visit']];
export const LANG_NAMES: Record<Lang, string> = { en: 'English', ar: 'العربية', fa: 'فارسی', tr: 'Türkçe' };
const current = (path: string, to: string) => (to === '/' ? path === '/' : path.startsWith(to)) ? 'page' as const : undefined;

function Languages() {
  const { lang, setLang } = useNav(), { t } = useText(), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const f = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) { setOpen(false); if (e instanceof KeyboardEvent) box.current?.querySelector('button')?.focus(); } }; addEventListener('pointerdown', f); addEventListener('keydown', f); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', f); }; }, [open]);
  return (
    <div className="langs" ref={box}>
      <button type="button" aria-expanded={open} aria-label={`${t('language')}: ${LANG_NAMES[lang]}`} onClick={() => setOpen(!open)}><Icon n="globe" /><span className="max-sm:hidden">{LANG_NAMES[lang]}</span></button>
      {open && <ul>{LANGS.map((l) => <li key={l}><button type="button" lang={l} aria-current={l === lang || undefined} onClick={() => { setOpen(false); setLang(l); }}>{LANG_NAMES[l]}</button></li>)}</ul>}
    </div>
  );
}
const Brand = () => { const { t } = useText(); return <A to="/" className="brand" dir="ltr" aria-label={`${SITE.name}, ${t('home')}`}><Mark /><span><b>PARISA</b><span>International Supermarket</span></span></A>; };

function Header() {
  const { path } = useNav(), { t } = useText(), { list } = useStore(), [solid, setSolid] = useState(false), [open, setOpen] = useState(false), sheet = useRef<HTMLDivElement>(null), burger = useRef<HTMLButtonElement>(null);
  useEffect(() => { const f = () => setSolid(scrollY > 40); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return; const back = burger.current; document.documentElement.style.overflow = 'hidden'; sheet.current?.querySelector('button')?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); if (e.key !== 'Tab') return; const all = [...sheet.current!.querySelectorAll<HTMLElement>('a,button')], a = all[0], z = all[all.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } };
    addEventListener('keydown', key); return () => { removeEventListener('keydown', key); document.documentElement.style.overflow = ''; back?.focus(); };
  }, [open]);
  const open_ = list.filter((i) => !i.done).length;
  return (
    <header className={'head' + (solid || path !== '/' ? ' solid' : '')}>
      <div className="wrap"><Brand />
        <nav className="links" aria-label={t('menu')}>{LINKS.map(([to, k]) => <A key={to} to={to} aria-current={current(path, to)}>{t(k)}</A>)}</nav>
        <Languages /><A to="/list" className="round relative max-[860px]:hidden!" aria-label={`${t('list')} (${open_})`}><Icon n="list" />{open_ > 0 && <span className="count" aria-hidden="true">{open_}</span>}</A>
        <button ref={burger} type="button" className="round burger" aria-label={t('menu')} aria-expanded={open} onClick={() => setOpen(true)}><Icon n="menu" /></button>
      </div>
      <AnimatePresence>{open && (
        <motion.div ref={sheet} className="sheet dark emerald girih" role="dialog" aria-modal="true" aria-label={t('menu')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          <div className="flex justify-end"><button type="button" className="round" aria-label={t('close')} onClick={() => setOpen(false)}><Icon n="x" /></button></div>
          <nav className="my-auto py-6">{LINKS.map(([to, k], i) => <motion.div key={to} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i, duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}><A to={to} aria-current={current(path, to)}>{t(k)}</A></motion.div>)}</nav>
          <p className="soft"><OpenBadge /><br /><span dir="ltr">{address}</span><br /><CallLink className="link"><span dir="ltr">{SITE.phone}</span></CallLink></p>
        </motion.div>)}</AnimatePresence>
    </header>
  );
}
function Tabs() {
  const { path } = useNav(), { t } = useText(), { list } = useStore(), n = list.filter((i) => !i.done).length;
  return <nav className="tabs" aria-label={t('explore')}><A to="/" aria-current={current(path, '/')}><Icon n="home" />{t('home')}</A><A to="/market" aria-current={current(path, '/market')}><Icon n="compass" />{t('explore')}</A><A to="/list" aria-current={current(path, '/list')}><Icon n="list" />{t('list')}{n > 0 && <span className="count">{n}</span>}</A><DirLink className=""><Icon n="pin" />{t('directions')}</DirLink><CallLink className=""><Icon n="phone" />{t('call')}</CallLink></nav>;
}
function Footer() {
  const { t } = useText();
  return (
    <footer className="foot-site dark girih" style={{ paddingBottom: 'var(--bar)' }}><div className="wrap pt-20 pb-10">
      <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div><Brand /><p className="mt-6 soft"><span dir="ltr">{address}</span><br /><CallLink className="link"><span dir="ltr">{SITE.phone}</span></CallLink></p><p className="mt-4"><OpenBadge /></p></div>
        <nav className="grid content-start gap-3" aria-label={t('explore')}>{LINKS.slice(1).map(([to, k]) => <A key={to} to={to} className="no-underline hover:underline underline-offset-8">{t(k)}</A>)}</nav>
        <div className="grid content-start gap-3 justify-items-start"><A to="/list" className="no-underline hover:underline underline-offset-8">{t('list')}</A><A to="/privacy" className="no-underline hover:underline underline-offset-8">{t('privacy')}</A><Out className="no-underline hover:underline underline-offset-8" href={SITE.maps}>Google Maps</Out><Out className="no-underline hover:underline underline-offset-8" href={SITE.facebook}>Facebook</Out></div>
      </div>
      <div className="mt-16 pt-6 border-t border-[var(--line)] flex flex-wrap justify-between gap-x-10 gap-y-3 small soft"><p className="m-0 max-w-[60ch]">{SITE.proposal && <>{t('footer')} </>}{t('photoNote')}</p><p className="m-0" lang="en" dir="ltr">Designed &amp; Developed by VITO Design Studio</p></div>
    </div></footer>
  );
}
function Intro() {
  const { t } = useText(), { path } = useNav(), [show, setShow] = useState(path === '/');
  useEffect(() => { let seen = false; try { seen = sessionStorage.getItem('parisa.intro') === '1'; sessionStorage.setItem('parisa.intro', '1'); } catch { /* private mode: play once per load */ } if (seen) setShow(false); const n = setTimeout(() => setShow(false), 3200); return () => clearTimeout(n); }, []);
  if (!show) return null;
  return <div className="intro">{Array.from({ length: 22 }, (_, i) => <i key={i} className="mote" style={{ left: `${(i * 37) % 100}%`, top: `${30 + ((i * 53) % 45)}%`, ['--n' as string]: i % 14, ['--x' as string]: `${((i * 29) % 60) - 30}px`, ['--y' as string]: `${-40 - ((i * 17) % 70)}px` }} />)}<div dir="ltr" lang="en"><Sprig /><strong>PARISA</strong><small>International Supermarket</small></div><button type="button" onClick={() => setShow(false)}>{t('skipIntro')}</button></div>;
}

export function Shell({ children }: { children: ReactNode }) {
  const { path, lang } = useNav(), { t, rtl } = useText(), { track } = useStore(), main = useRef<HTMLElement>(null), first = useRef(true), lenis = useRef<Lenis | null>(null);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true });
    if (matchMedia('(prefers-reduced-motion: reduce), (pointer: coarse)').matches) return;
    const l = new Lenis({ lerp: 0.11 }); lenis.current = l; const tick = (s: number) => l.raf(s * 1000); l.on('scroll', ScrollTrigger.update); gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); l.destroy(); lenis.current = null; };
  }, []);
  useEffect(() => { track('page:' + path); if (first.current) { first.current = false; return; } lenis.current?.scrollTo(0, { immediate: true, force: true }); window.scrollTo(0, 0); main.current?.focus({ preventScroll: true }); requestAnimationFrame(() => ScrollTrigger.refresh()); }, [path, track]);
  return (
    <MotionConfig reducedMotion="user"><div dir={rtl ? 'rtl' : 'ltr'} lang={lang}>
      <svg width="0" height="0" className="absolute" aria-hidden="true"><clipPath id="arch" clipPathUnits="objectBoundingBox"><path d={ARCH} /></clipPath></svg>
      <Intro /><a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>{t('skip')}</a><Header /><main id="main" ref={main} tabIndex={-1}>{children}</main><Footer /><Tabs />
    </div></MotionConfig>
  );
}
