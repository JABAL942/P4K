'use client';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { A, useStore, useText } from '@/lib/app';
import { COUNTRIES } from '@/content/catalog';
import { RECIPES } from '@/content/recipes';
import { Boundary, canWebGL, isLite, isStill } from '@/three/Boundary';
import { ProductArt, RecipeArt, useVisible } from './bits';

const Globe = lazy(() => import('@/three/Globe'));
export function GlobeSection({ page }: { page?: boolean }) {
  const { t, l } = useText(), { products, track } = useStore(), box = useRef<HTMLDivElement>(null), near = useVisible(box, '600px'), visible = useVisible(box, '0px'), [id, setId] = useState('lebanon'), drag = useRef({ x: 0, y: 0, t: 0 }), grab = useRef<{ x: number; y: number; fx: number; fy: number } | null>(null), [mode, setMode] = useState<{ gl: boolean; lite: boolean; still: boolean } | null>(null);
  useEffect(() => { if (near && !mode) setMode({ gl: canWebGL(), lite: isLite(), still: isStill() }); }, [near, mode]);
  const c = COUNTRIES.find((x) => x.id === id)!, goods = c.products.map((p) => products.find((x) => x.id === p)!).filter((p) => p && !p.hidden), dishes = RECIPES.filter((r) => c.recipes.includes(r.id)), places = useMemo(() => COUNTRIES.map(({ id, iso, lat, lon }) => ({ id, iso, lat, lon })), []);
  const down = (e: PointerEvent) => { grab.current = { x: e.clientX, y: e.clientY, fx: drag.current.x, fy: drag.current.y }; };
  const move = (e: PointerEvent) => { const g = grab.current; if (!g) return; drag.current.x = g.fx + (e.clientX - g.x) * 0.006; if (e.pointerType !== 'touch') drag.current.y = g.fy + (e.clientY - g.y) * 0.005; };
  const H = page ? 'h1' : 'h2', no = <div className="absolute inset-[12%] rounded-full border border-gold" />;
  return (
    <section className="dark girih overflow-hidden"><div className={'wrap sec grid items-center gap-x-16 gap-y-10 lg:grid-cols-2' + (page ? ' pt-32!' : '')}>
      <div ref={box} className="globe lg:-ms-[6%] max-w-[46rem] mx-auto" onPointerDown={down} onPointerMove={move} onPointerUp={() => { grab.current = null; }} onPointerLeave={() => { grab.current = null; }} onPointerCancel={() => { grab.current = null; }}>
        {mode && (mode.gl ? <Boundary fallback={no}><Suspense fallback={no}><Globe places={places} active={id} drag={drag} still={mode.still} lite={mode.lite} visible={visible} /></Suspense></Boundary> : no)}
      </div>
      <div className="lg:order-first">
        <H className={page ? 'text-[clamp(2.4rem,4.8vw,4.4rem)]!' : ''}>{t('globeH')}</H><p className="soft mt-5">{t('globeP')}</p>
        <div className="places mt-6" role="group" aria-label={t('cuisine')}>{COUNTRIES.map((x) => <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => { setId(x.id); track('country:' + x.id); }}>{l(x.name)}</button>)}</div>
        <AnimatePresence mode="wait" initial={false}><motion.div key={id} aria-live="polite" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }} className="mt-8 min-h-[25rem]">
          <h3 className="text-3xl!">{l(c.name)}</h3><p className="lead mt-3 max-w-[52ch]!">{l(c.text)}</p>
          <p className="mt-7 mb-3 soft">{t('inKitchen')}</p>
          <ul className="grid grid-cols-4 gap-3 list-none p-0 m-0 max-w-[34rem]">{goods.map((p) => <li key={p.id}><A to={`/market/${p.id}`} className="no-underline text-[.88rem] leading-snug block"><span className="shot aspect-square mb-2 [&_.word]:text-[1.1rem]!"><ProductArt p={p} /></span>{l(p.name)}</A></li>)}</ul>
          {dishes.length > 0 && <div className="flex flex-wrap gap-x-8 gap-y-3 mt-7">{dishes.map((r) => <A key={r.id} to={`/recipes/${r.id}`} className="flex items-center gap-3 no-underline"><span className="shot w-14 h-14"><RecipeArt r={r} /></span><span className="link">{l(r.name)}</span></A>)}</div>}
        </motion.div></AnimatePresence>
        <p className="small soft mt-8">{t('inspire')}</p>
      </div>
    </div></section>
  );
}
