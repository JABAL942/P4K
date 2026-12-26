'use client';
import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { A, useImg, useStore, useText } from '@/lib/app';
import { Boundary, canWebGL, isLite, isStill } from '@/three/Boundary';
import { address } from '@/content/site';
import type { UIKey } from '@/content/ui';
import { DirLink, OpenBadge, useVisible } from './bits';

const Journey = lazy(() => import('@/three/Journey'));
const BEATS: { h: UIKey; p?: UIKey; c: UIKey; to: string }[] = [{ h: 's1h', p: 's1p', c: 's1c', to: '/departments/oils' }, { h: 's2h', p: 's2p', c: 's2c', to: '/departments/spices' }, { h: 's3h', p: 's3p', c: 's3c', to: '/departments/produce' }, { h: 's4h', p: 's4p', c: 's4c', to: '/departments/sweets' }];
const HOLD = 0.65; // share of a screen each scene rests before the next one arrives

export function JourneySection() {
  const { t, l, rtl } = useText(), { edits } = useStore(), img = useImg();
  const root = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), progress = useRef(0), turn = useRef(0), tops = useRef<number[]>([]), grab = useRef<{ x: number; from: number } | null>(null);
  const [mode, setMode] = useState<{ gl: boolean; lite: boolean; still: boolean } | null>(null), [ready, setReady] = useState(false), [scene, setScene] = useState(0), visible = useVisible(root, '0px');
  useEffect(() => { const start = () => setMode({ gl: canWebGL(), lite: isLite(), still: isStill() }); const n = setTimeout(start, 60); return () => clearTimeout(n); }, []);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      // Read real positions, so scenes stay in step with the text on every screen size.
      const beats = [...root.current!.querySelectorAll<HTMLElement>('.beat')];
      // Where each block of text starts, so phones can fit the food into the space above it.
      const measure = () => { tops.current = beats.map((b) => { const box = b.firstElementChild as HTMLElement, c = b.querySelector<HTMLElement>('.copy')!; return c.offsetTop / box.offsetHeight; }); };
      ScrollTrigger.create({ trigger: root.current, start: 'top top', end: 'bottom bottom', onRefresh: (s) => { measure(); place(s); }, onUpdate: place });
      function place(self: ScrollTrigger) { const y = self.progress * (self.end - self.start), unit = beats[0].offsetHeight, vh = innerHeight, i = Math.min(Math.floor(y / unit), beats.length - 1), rest = unit - vh; progress.current = i + Math.max(0, Math.min(1, (y - i * unit - rest) / vh)); setScene(Math.round(progress.current)); if (y > 80) turn.current *= 0.9; }
      beats.forEach((b, i) => {
        const copy = b.querySelector('.copy');
        if (i) gsap.fromTo(copy, { autoAlpha: 0, y: 70 }, { autoAlpha: 1, y: 0, ease: 'none', scrollTrigger: { trigger: b, start: 'top 45%', end: 'top 5%', scrub: true } });
        if (i < beats.length - 1) gsap.fromTo(copy, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -70, ease: 'none', immediateRender: false, scrollTrigger: { trigger: b, start: 'bottom 98%', end: 'bottom 60%', scrub: true } });
      });
    }, root);
    return () => ctx.revert();
  }, []);
  const down = (e: PointerEvent) => { if (!(e.target as Element).closest('a,button')) grab.current = { x: e.clientX, from: turn.current }; };
  const move = (e: PointerEvent) => { if (grab.current) turn.current = grab.current.from + (e.clientX - grab.current.x) * 0.006; };
  const up = () => { grab.current = null; };
  const stills = <>{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className={'still' + (scene === i ? ' on' : '')} style={{ background: `radial-gradient(circle at ${rtl ? 34 : 66}% 48%, ${['#0d5a45,#031a13', '#8a5a0c,#1d1503', '#5c2413,#160805', '#c9d3a2,#6f8450', '#1d4a34,#061711', '#0a4433,#04140f'][i]})` }}><img src={img(`scene-${i}`)} alt="" loading={i ? 'lazy' : 'eager'} /></div>)}</>;
  return (
    <section ref={root} className="journey dark" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
      <div className="stage" ref={stage} style={{ background: `radial-gradient(circle at ${rtl ? 34 : 66}% 48%, #0d5a45, #031a13)` }} data-ready={ready || undefined}>
        {mode && !mode.gl && stills}
        {mode?.gl && <Boundary fallback={stills}><Suspense fallback={null}><div className={'live' + (ready ? ' on' : '')}><Journey progress={progress} turn={turn} tops={tops} rtl={rtl} lite={mode.lite} still={mode.still} active={visible} onReady={() => setReady(true)} /></div></Suspense></Boundary>}
      </div>
      <div className="beat" style={{ height: `${(1 + HOLD) * 100}vh` }}><div className="wrap"><div className="copy">
        <p className="m-0! mb-4! font-medium text-champagne">{t('place')}</p>
        <h1>{edits.banner ? l(edits.banner) : <>{t('h1a')}<br />{t('h1b')}</>}</h1>
        <p className="lead">{t('lead')}</p>
        <div className="acts"><A to="/market" className="btn gold">{t('ctaMarket')}</A><DirLink /></div>
        <p className="small soft hero-addr" dir="ltr" style={{ textAlign: rtl ? 'right' : 'left' }}>{address}</p>
      </div><span className="cue"><i />{t('scroll')}</span></div></div>
      {BEATS.map((b, i) => <div key={b.h} className={'beat' + (i === 2 ? ' day' : '')}><div className="wrap"><div className="copy"><h2>{t(b.h)}</h2><p className="lead">{t(b.p!)}</p><div className="acts"><A to={b.to} className="btn">{t(b.c)}</A></div></div></div></div>)}
      <div className="beat"><div className="wrap"><div className="copy"><h2>{t('s5h')}</h2><p className="lead"><OpenBadge /><br /><span dir="ltr">{address}</span></p><div className="acts"><A to="/visit" className="btn gold">{t('s5c')}</A><DirLink /></div></div></div></div>
    </section>
  );
}
