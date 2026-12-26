'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';

/** Seventy-two photographs around one product. It keeps turning slowly; drag to turn it yourself. */
const N = 72, COLS = 9, ROWS = 8, IDLE = 0.1;
export default function SpinViewer({ src, still, onReady }: { src: string; still: boolean; onReady: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), pos = useRef(0), speed = useRef(still ? 0 : IDLE), hold = useRef<{ x: number; at: number; t: number } | null>(null), [sheet, setSheet] = useState<HTMLImageElement | null>(null);
  useEffect(() => { const i = new Image(); i.src = src; i.decode().then(() => { setSheet(i); onReady(); }, () => {}); }, [src, onReady]);
  useEffect(() => {
    const c = canvas.current!, g = c.getContext('2d'); if (!sheet || !g) return; const w = sheet.naturalWidth / COLS, h = sheet.naturalHeight / ROWS; c.width = w; c.height = h; let raf = 0;
    const cell = (k: number) => { const f = ((k % N) + N) % N; g.drawImage(sheet, (f % COLS) * w, Math.floor(f / COLS) * h, w, h, 0, 0, w, h); };
    const draw = () => { if (!hold.current) { pos.current += speed.current; speed.current += ((still ? 0 : speed.current < 0 ? -IDLE : IDLE) - speed.current) * 0.025; }
      const k = Math.floor(pos.current), f = pos.current - k; g.globalAlpha = 1; cell(k); if (f > 0.02) { g.globalAlpha = f; cell(k + 1); } raf = requestAnimationFrame(draw); };
    draw(); return () => cancelAnimationFrame(raf);
  }, [sheet, still]);
  const down = (e: PointerEvent) => { hold.current = { x: e.clientX, at: pos.current, t: e.timeStamp }; speed.current = 0; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { const h = hold.current; if (!h) return; const to = h.at - (e.clientX - h.x) / 5.5; speed.current = Math.max(-1.2, Math.min(1.2, to - pos.current)); pos.current = to; };
  const up = () => { hold.current = null; if (still) speed.current = 0; };
  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 w-full h-full object-cover cursor-grab active:cursor-grabbing" style={{ touchAction: 'pan-y' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />;
}
