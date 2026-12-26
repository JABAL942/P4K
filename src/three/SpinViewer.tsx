'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';

/** Thirty-six photographs around one product. Drag to turn it. */
const N = 36, COLS = 6;
export default function SpinViewer({ src, still, onReady }: { src: string; still: boolean; onReady: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), pos = useRef(0), speed = useRef(still ? 0 : 0.16), hold = useRef<{ x: number; at: number; t: number } | null>(null), [sheet, setSheet] = useState<HTMLImageElement | null>(null);
  useEffect(() => { const i = new Image(); i.src = src; i.decode().then(() => { setSheet(i); onReady(); }, () => {}); }, [src, onReady]);
  useEffect(() => {
    const c = canvas.current!, g = c.getContext('2d'); if (!sheet || !g) return; const w = sheet.naturalWidth / COLS, h = sheet.naturalHeight / COLS; c.width = w; c.height = h; let raf = 0;
    const cell = (k: number) => { const f = ((k % N) + N) % N; g.drawImage(sheet, (f % COLS) * w, Math.floor(f / COLS) * h, w, h, 0, 0, w, h); };
    const draw = () => { if (!hold.current) { pos.current += speed.current; speed.current *= 0.975; }
      // Come to rest on a whole photograph, so edges are never doubled.
      if (Math.abs(speed.current) < 0.04) pos.current += (Math.round(pos.current) - pos.current) * 0.12;
      const k = Math.floor(pos.current), f = pos.current - k; g.globalAlpha = 1; cell(k); if (f > 0.02) { g.globalAlpha = f; cell(k + 1); } raf = requestAnimationFrame(draw); };
    draw(); return () => cancelAnimationFrame(raf);
  }, [sheet]);
  const down = (e: PointerEvent) => { hold.current = { x: e.clientX, at: pos.current, t: e.timeStamp }; speed.current = 0; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { const h = hold.current; if (!h) return; const to = h.at - (e.clientX - h.x) / 11; speed.current = Math.max(-0.6, Math.min(0.6, to - pos.current)); pos.current = to; };
  const up = () => { hold.current = null; if (still) speed.current = 0; };
  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 w-full h-full object-cover cursor-grab active:cursor-grabbing" style={{ touchAction: 'pan-y' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />;
}
