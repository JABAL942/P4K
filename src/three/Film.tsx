'use client';
import { useEffect, useRef, type RefObject } from 'react';
import { frameUrl, LAST, loopUrl, STEP } from './frames';

/* The scroll journey is one continuous camera move, path-traced in Blender from scanned food and real light.
   Scrolling moves the playhead. A depth map lets every frame shift in 3D with the pointer. */
const GRID = 9, TEA = [0.785, 0.25];

const VERT = 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;varying vec2 u;uniform sampler2D a,b,z,l;uniform float live,f,t,fa,fb,flip,end,steam,px,narrow;uniform vec2 m,s,o,r;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
float n(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+1.),q.x),q.y);}
float dep(vec2 p,float k){if(narrow>.5)p.x=0.405+p.x*.5;p=clamp(p,.01,.99);return texture2D(z,(vec2(mod(k,${GRID}.),floor(k/${GRID}.))+p)/${GRID}.).r;}
void main(){vec2 v=vec2(u.x,1.-u.y);vec2 p=(v-o)/s;if(flip>.5)p.x=1.-p.x;vec2 g=m;if(flip>.5)g.x=-g.x;
float d=mix(dep(p,fa),dep(p,fb),f);p+=g*(d-.45);d=mix(dep(p,fa),dep(p,fb),f);p=clamp(p,.001,.999);
vec3 c=mix(texture2D(a,p).rgb,texture2D(b,p).rgb,f);if(live>.001)c=mix(c,texture2D(l,p).rgb,live);
if(steam>.01){vec2 q=(p-vec2((narrow>.5?${((TEA[0] - 0.405) / 0.5).toFixed(3)}:${TEA[0]}),${TEA[1]}))*vec2(narrow>.5?.889:1.778,-1.);float y=q.y/.34;float w=q.x+.03*sin(y*5.-t*.9)*y;float k=n(vec2(w*22.,y*3.4-t*.5))*.6+n(vec2(w*46.,y*7.-t*.8))*.4;
c+=vec3(1.,.94,.84)*smoothstep(.40,.85,k)*smoothstep(0.,.12,y)*smoothstep(1.,.25,y)*smoothstep(.075,.01,abs(w))*.30*steam;}
vec2 e=v*vec2(r.x/r.y,1.);float w0=0.;for(int i=0;i<3;i++){float k=float(i);vec2 q=e*(5.+k*4.)+m*(18.+k*26.)+vec2(t*.05*(k+1.),t*.035*(k+1.)+k*7.);vec2 c0=floor(q),w=fract(q)-.5;float x=h(c0+k*3.);if(x>.80){vec2 jj=(vec2(h(c0+1.7),h(c0+5.1))-.5)*.6;w0+=smoothstep(.030,.0,length(w-jj))*(.35+.65*sin(t*.6+x*90.)*.5+.3);}}
c+=vec3(1.,.80,.48)*w0*.34*(1.-smoothstep(.55,1.,v.y));
if(end>0.)c=mix(c,vec3(.0157,.0745,.0549),smoothstep(end-.13,end,v.y));
c+=(h(gl_FragCoord.xy+t)-.5)*.022;gl_FragColor=vec4(c,1.);}`;

type Props = { base: string; progress: RefObject<number>; turn: RefObject<number>; tops: RefObject<number[]>; rtl: boolean; lite: boolean; active: boolean; onReady: () => void };
export default function Film({ base, progress, turn, tops, rtl, lite, active, onReady }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), on = useRef(active), wake = useRef<() => void>(() => {}), done = useRef(onReady);
  useEffect(() => { on.current = active; if (active) wake.current(); }, [active]);
  useEffect(() => {
    const el = canvas.current!, gl = el.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return;
    let dead = false, raf = 0, wide = true, dir = '';
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); }
    gl.linkProgram(prog); gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uni = (n: string) => gl.getUniformLocation(prog, n), U = Object.fromEntries(['a', 'b', 'z', 'l', 'live', 'f', 't', 'fa', 'fb', 'flip', 'end', 'steam', 'narrow', 'm', 's', 'o', 'r'].map((n) => [n, uni(n)]));
    const texture = (unit: number) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([120, 120, 120])); return x; };
    texture(0); texture(1); texture(2); texture(3); gl.uniform1i(U.l, 3); gl.uniform1i(U.a, 0); gl.uniform1i(U.b, 1); gl.uniform1i(U.z, 2);
    const upload = (unit: number, src: TexImageSource) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); };

    // Each scene also has a looping clip. The nearest one plays; its neighbours wait, ready.
    type Clip = { v: HTMLVideoElement; url: string; ok: boolean };
    let clips = new Map<number, Clip | null>(), playing = -1, live = 0;
    const drop = () => { clips.forEach((c) => { if (c) { c.v.pause(); c.v.removeAttribute('src'); c.v.load(); URL.revokeObjectURL(c.url); } }); clips = new Map(); playing = -1; live = 0; };
    const clip = (k: number) => {
      if (k < 0 || k > 5 || clips.has(k)) return; const mine = run; clips.set(k, null);
      fetch(loopUrl(base, k, !wide, rtl)).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => {
        if (dead || mine !== run) return; const v = document.createElement('video'), c: Clip = { v, url: URL.createObjectURL(b), ok: false };
        v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.addEventListener('playing', () => { c.ok = true; }); v.src = c.url; clips.set(k, c); wake.current();
      }).catch(() => { /* the still frame of this scene is shown instead */ });
    };
    const nudge = () => { const c = clips.get(playing); if (c?.v.paused && on.current) c.v.play().catch(() => {}); };

    // Compressed frames stay in memory; only those near the playhead are decoded.
    let files = new Map<number, Blob>(), bitmaps = new Map<number, ImageBitmap>(), busy = new Set<number>(), run = 0, shown = [-1, -1], ready = false, p = progress.current ?? 0;
    const order = Array.from({ length: LAST + 1 }, (_, i) => i).sort((a, b) => Number(a % STEP > 0) - Number(b % STEP > 0) || a - b);
    const load = () => {
      drop(); const mine = ++run, todo = [...order], here = Math.round(p) * STEP; todo.sort((a, b) => Number(b === here) - Number(a === here));
      files = new Map(); bitmaps.forEach((b) => b.close()); bitmaps = new Map(); busy = new Set(); shown = [-1, -1];
      const next = async (): Promise<void> => { const f = todo.shift(); if (f === undefined || dead || mine !== run) return; try { const r = await fetch(frameUrl(base, f, !wide, rtl)); if (r.ok) { const b = await r.blob(); if (mine === run) files.set(f, b); } } catch { /* the nearest loaded frame is shown instead */ } wake.current(); return next(); };
      for (let i = 0; i < 5; i++) void next();
    };
    const decode = (f: number) => { const file = files.get(f), mine = run; if (!file || bitmaps.has(f) || busy.has(f) || busy.size > 3) return; busy.add(f); createImageBitmap(file).then((b) => { busy.delete(f); if (dead || mine !== run) return b.close(); bitmaps.set(f, b); wake.current(); }, () => busy.delete(f)); };
    // The closest frames on each side of the playhead; while frames are still arriving, scenes dissolve into each other.
    const around = (from: Map<number, unknown>, x: number) => { let a = -1, b = -1; from.forEach((_, f) => { if (f <= x && f > a) a = f; if (f >= x && (b < 0 || f < b)) b = f; }); return [a < 0 ? b : a, b < 0 ? a : b]; };
    fetch(`${base}film/depth.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b)).then((b) => { if (!dead) { upload(2, b); b.close(); wake.current(); } }).catch(() => {});

    const size = () => { const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(devicePixelRatio || 1, lite ? 1.6 : 1.75); el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); gl.viewport(0, 0, el.width, el.height); wide = w / h > 1.05; const d = wide + ''; if (d !== dir) { dir = d; load(); } wake.current(); };
    const goal = [0, 0], eye = [0, 0]; let spin = 0, last = performance.now();
    const point = (e: PointerEvent) => { if (e.pointerType !== 'touch') { goal[0] = (e.clientX / innerWidth) * 2 - 1; goal[1] = (e.clientY / innerHeight) * 2 - 1; } };
    const draw = (now: number) => {
      raf = 0; if (dead) return; const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000; last = now;
      p += ((progress.current ?? 0) - p) * (1 - Math.exp(-dt * 6)); spin += ((turn.current ?? 0) - spin) * (1 - Math.exp(-dt * 6)); for (const i of [0, 1]) eye[i] += (goal[i] - eye[i]) * (1 - Math.exp(-dt * 3.2));
      const x = Math.max(0, Math.min(LAST, p * STEP)), i = Math.min(LAST - 1, Math.floor(x)), move = Math.abs((progress.current ?? 0) - p) > 0.002;
      [...around(files, x), i, i + 1, Math.round(p) * STEP, i - 1, i + 2, i + 3, i - 2, i + 4, i - 3].forEach((f) => f >= 0 && f <= LAST && decode(f));
      if (bitmaps.size > 14) bitmaps.forEach((b, f) => { if (Math.abs(f - x) > 6 && f % STEP) { b.close(); bitmaps.delete(f); } });
      const [A, B] = around(bitmaps, x), blend = B > A ? (x - A) / (B - A) : 0;
      if (A >= 0) {
        if (shown[0] !== A) { upload(0, bitmaps.get(A)!); shown[0] = A; } if (shown[1] !== B) { upload(1, bitmaps.get(B)!); shown[1] = B; }
        const W = el.clientWidth, H = el.clientHeight, k = Math.min(4, Math.floor(p)), f = p - k, tall = tops.current ?? [], top = (tall[k] ?? 0.55) + ((tall[k + 1] ?? 0.55) - (tall[k] ?? 0.55)) * f * f * (3 - 2 * f);
        // Wide screens fill the frame; on phones the picture ends where the text begins.
        const ar = wide ? 16 / 9 : 8 / 9, box = wide ? H : H * (top + 0.05), zoom = 1.035 + 0.008 * Math.sin(t * 0.22), hh = Math.max(box, W / ar) * zoom, ww = hh * ar, fx = wide ? (rtl ? 0.36 : 0.64) : 0.5;
        const ox = Math.min(0, Math.max(W - ww, W * fx - ww * fx)), oy = wide ? (H - hh) * 0.62 : Math.min(0, (box - hh) * 0.72);
        // Settle into the clip as the camera arrives, and leave it as soon as the camera moves on.
        const near = Math.round(p), away = Math.abs(p - near); if (near !== playing) { clips.get(playing)?.v.pause(); playing = near; live = 0; } clip(near); if (away < 0.3) { clip(near + 1); }
        const c = clips.get(near); if (c?.v.paused) nudge();
        live += ((c?.ok && c.v.readyState > 1 && away < 0.09 ? 1 : 0) - live) * (1 - Math.exp(-dt * 7)); if (live < 0.002) live = 0;
        if (live && c && c.v.readyState > 1) { gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c.v); }
        gl.uniform1f(U.live, live);
        gl.uniform1f(U.f, B - A > 2 ? blend * blend * (3 - 2 * blend) : blend); gl.uniform1f(U.fa, A); gl.uniform1f(U.fb, B); gl.uniform1f(U.t, t % 1000); gl.uniform1f(U.flip, wide && rtl ? 1 : 0); gl.uniform1f(U.narrow, wide ? 0 : 1); gl.uniform1f(U.end, wide ? 0 : top + 0.05);
        gl.uniform1f(U.steam, Math.max(0, 1 - Math.abs(p - 4) * 5)); gl.uniform2f(U.m, -(eye[0] * 0.030 + Math.max(-1, Math.min(1, spin)) * 0.045 + Math.sin(t * 0.31) * 0.006), -(eye[1] * 0.014 + Math.cos(t * 0.27) * 0.004)); gl.uniform2f(U.s, ww / W, hh / H); gl.uniform2f(U.o, ox / W, oy / H); gl.uniform2f(U.r, W, H);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (!ready) { ready = true; done.current(); }
      }
      if (on.current || move) raf = requestAnimationFrame(draw); else clips.get(playing)?.v.pause();
    };
    wake.current = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(draw); } };
    const ro = new ResizeObserver(size); ro.observe(el); size(); addEventListener('pointermove', point, { passive: true });
    // Phones in low-power mode only start a clip after a touch.
    addEventListener('touchend', nudge, { passive: true }); addEventListener('click', nudge);
    return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('pointermove', point); removeEventListener('touchend', nudge); removeEventListener('click', nudge); drop(); bitmaps.forEach((b) => b.close()); wake.current = () => {}; };
  }, [base, rtl, lite, progress, turn, tops]);
  return <canvas ref={canvas} aria-hidden="true" className="block w-full h-full" />;
}
