'use client';
import { useEffect, useRef, type RefObject } from 'react';
import { CAST, SCENES, SWARMS, type Pose } from './cast';
import { artUrl, plateUrl } from './frames';
import { SPRITES, type SpriteName } from './sprites';

/* Every ingredient is a path-traced turntable, placed in one real perspective space.
   Scrolling flies them between six arrangements; a pointer or finger pushes them, and they can be caught and thrown. */
const TAN = Math.tan((35 * Math.PI) / 360), CAM = 9, TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const FAR = (i: number): NonNullable<Pose> => { const a = i * 2.4; return [Math.cos(a) * 6.5, Math.sin(a) * 5 - 0.5, -5, 0.001, a, a]; };

const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}float n(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+1.),q.x),q.y);}';
const HEAD = '#version 300 es\nprecision highp float;precision highp sampler2D;\n';
const BACK_V = HEAD + 'in vec2 p;out vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const BACK_F = HEAD + `in vec2 u;out vec4 o;uniform sampler2D a,b;uniform float f,t,flip,asp,beam;uniform vec2 m,s,r;${NOISE}
void main(){vec2 v=vec2(u.x,1.-u.y);vec2 p=(v-vec2(.5,.6))/s+vec2(.5,.6)+m;if(flip>.5)p.x=1.-p.x;p=clamp(p,.002,.998);
vec3 c=mix(texture(a,p).rgb,texture(b,p).rgb,f);vec2 q=(vec2(flip>.5?1.-u.x:u.x,u.y)-vec2(-.08,1.12))*vec2(asp,1.);float an=atan(q.y,q.x);
c+=beam*smoothstep(.55,.0,abs(an+.62))*(.55+.45*sin(an*38.+t*.12)*sin(an*17.-t*.09))*vec3(.10,.075,.032)*smoothstep(2.4,.2,length(q));
c*=1.-.34*smoothstep(.45,1.25,length((u-.5)*vec2(1.2,1.15)));c+=(h(gl_FragCoord.xy+fract(t))-.5)*.02;o=vec4(c,1.);}`;
// A sprite cell shows one angle; two neighbours are blended with their outlines matched, and round things slide along their own surface so the turn stays sharp.
const ART_V = HEAD + 'in vec2 p;out vec2 u;uniform vec4 box;uniform vec3 at;uniform vec2 rot,proj;void main(){u=p*.5+.5;vec2 q=mix(box.xy,box.zw,u);q=vec2(q.x*rot.x-q.y*rot.y,q.x*rot.y+q.y*rot.x);gl_Position=vec4((at.xy+q)*proj,0.,at.z);}';
const ART_F = HEAD + `in vec2 u;out vec4 o;uniform sampler2D a;uniform vec4 cell,ea,eb;uniform vec2 ab;uniform float f,round,alpha,blur;uniform vec3 tint;
vec4 g(float k,vec4 e,vec2 q,float dx){vec2 c=e.xy+q*(e.zw-e.xy);c.x+=dx*(e.z-e.x);if(c.x<.0||c.y<.0||c.x>1.||c.y>1.)return vec4(0.);return texture(a,(vec2(mod(k,cell.x),floor(k/cell.x))+clamp(c,.004,.996))*cell.zw,blur);}
void main(){vec4 e=mix(ea,eb,f);vec2 q=(vec2(u.x,1.-u.y)-e.xy)/(e.zw-e.xy);float x=q.x*2.-1.;float d=round*sqrt(max(0.,1.-x*x))*.5;vec4 c=mix(g(ab.x,ea,q,-d*f),g(ab.y,eb,q,d*(1.-f)),smoothstep(.22,.78,f));if(c.a<.004)discard;o=vec4(c.rgb*tint,c.a)*alpha;}`;
const DUST_V = HEAD + `in vec3 pos;in vec4 r;uniform float t,px,spice;uniform vec4 root;uniform vec2 proj;out float k;out vec3 col;
void main(){vec3 q=pos;float w=t*(.05+r.x*.08);q.x+=sin(w*3.+r.y*6.3)*.5;q.y=mod(q.y+w*2.2+3.6,7.2)-3.6;q.z+=cos(w*2.+r.z*6.3)*.4;
float a=r.y*6.28+t*.16*(.4+r.x)+q.y*.7,rad=.7+r.z*2.8;vec3 sw=vec3(cos(a)*rad,q.y*.75+sin(a*2.)*.25,sin(a)*rad*.8+.4);float on=spice*step(.25,r.w);q=mix(q,sw,on);
vec3 sp=r.x<.34?vec3(.95,.55,.06):r.x<.67?vec3(.72,.1,.05):vec3(.62,.3,.1);col=mix(vec3(1.,.78,.4),sp,on);k=mix(step(.72,r.w)*.75,.92,spice)*(.35+.65*sin(t*.7+r.y*20.)*.5+.35);
q=q*root.w+root.xyz;float z=9.-q.z;gl_Position=vec4(q.xy*proj,0.,z);gl_PointSize=max(1.,px*(.5+r.z*1.4)*mix(1.,1.5,spice)*(26./z)*.36);}`;
const DUST_F = HEAD + 'in float k;in vec3 col;out vec4 o;void main(){float a=smoothstep(.5,.08,length(gl_PointCoord-.5))*k;o=vec4(col*a,a*.6);}';
const STEAM_F = HEAD + `in vec2 u;out vec4 o;uniform float t,k;${NOISE}void main(){float w=u.x+.10*sin(u.y*5.-t*1.1)*u.y;float s=n(vec2(w*4.,u.y*3.-t*.55))*.6+n(vec2(w*9.,u.y*6.-t*.9))*.4;float a=smoothstep(.42,.78,s)*smoothstep(0.,.18,u.y)*smoothstep(1.,.35,u.y)*smoothstep(.5,.12,abs(w-.5))*k*.30;o=vec4(vec3(1.,.96,.88)*a,a);}`;

type Props = { base: string; progress: RefObject<number>; turn: RefObject<number>; tops: RefObject<number[]>; rtl: boolean; lite: boolean; active: boolean; onReady: () => void; onLost: () => void };
export default function Live({ base, progress, turn, tops, rtl, lite, active, onReady, onLost }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), on = useRef(active), wake = useRef<() => void>(() => {}), done = useRef(onReady), lost = useRef(onLost);
  useEffect(() => { on.current = active; if (active) wake.current(); }, [active]);
  useEffect(() => {
    const el = canvas.current!, gl = el.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) { lost.current(); return; }
    let dead = false, raf = 0, W = 1, H = 1;
    const program = (vs: string, fs: string) => {
      const p = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
      gl.linkProgram(p); const cache = new Map<string, WebGLUniformLocation | null>(); return { p, u: (n: string) => { if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n)); return cache.get(n)!; } };
    };
    const back = program(BACK_V, BACK_F), art = program(ART_V, ART_F), dust = program(DUST_V, DUST_F), steam = program(ART_V, STEAM_F);
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const vao = (prog: WebGLProgram) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, quad); const l = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); return v; };
    const vBack = vao(back.p), vArt = vao(art.p), vSteam = vao(steam.p);
    const rand = seeded(99), N = lite ? 420 : 1300, seeds = new Float32Array(N * 7); for (let i = 0; i < N; i++) seeds.set([(rand() - 0.5) * 12, (rand() - 0.5) * 7.2, (rand() - 0.5) * 7, rand(), rand(), rand(), rand()], i * 7);
    const vDust = gl.createVertexArray(); gl.bindVertexArray(vDust); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    for (const [n, size, off] of [['pos', 3, 0], ['r', 4, 12]] as const) { const l = gl.getAttribLocation(dust.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 28, off); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    // Pictures arrive scene by scene, starting with the one on screen; an ingredient fades in when its picture is there.
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, maps = new Map<string, WebGLTexture>(), born = new Map<string, number>(), aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const load = async (key: string, url: string, mip: boolean) => {
      const r = await fetch(url); if (!r.ok) throw new Error(url); const blob = await r.blob(); let bmp = await createImageBitmap(blob, { premultiplyAlpha: 'premultiply' });
      const k = Math.min(lite && mip ? 0.5 : 1, max / Math.max(bmp.width, bmp.height)); if (k < 1) { const small = await createImageBitmap(bmp, { resizeWidth: Math.round(bmp.width * k), resizeHeight: Math.round(bmp.height * k), resizeQuality: 'high', premultiplyAlpha: 'premultiply' }); bmp.close(); bmp = small; }
      if (dead) return bmp.close(); const x = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp); bmp.close(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 3); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 2); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      maps.set(key, x); born.set(key, performance.now()); wake.current();
    };
    const first = Math.round(progress.current ?? 0), seen = (i: number): SpriteName[] => [...CAST.filter((a) => a.poses[i]).map((a) => a.art), ...SWARMS.filter((s) => s.show[i] > 0).flatMap((s) => s.art)];
    const order = Array.from({ length: SCENES }, (_, i) => i).sort((a, b) => Math.abs(a - first) - Math.abs(b - first)), jobs: [string, string, boolean][] = [];
    for (const i of order) for (const j of [['plate' + i, plateUrl(base, i), false] as [string, string, boolean], ...seen(i).map((n) => [n, artUrl(base, n), true] as [string, string, boolean])]) if (!jobs.some((q) => q[0] === j[0])) jobs.push(j);
    const need = new Set(['plate' + first, ...seen(first)]), began = performance.now(); let ready = false, failed = 0;
    const pump = async (): Promise<void> => { const j = jobs.shift(); if (!j || dead) return; try { await load(...j); } catch { failed++; need.delete(j[0]); } return pump(); };
    for (let i = 0; i < 5; i++) void pump();

    const actors = CAST.map((a, i) => ({ ...a, seed: i, px: 0, py: 0, vx: 0, vy: 0, kick: 0, vk: 0, hit: [0, 0, 0, 0] as number[], depth: 0 }));
    const swarms = SWARMS.map((s) => ({ ...s, items: Array.from({ length: Math.round(s.n * (lite ? 0.55 : 1)) }, (_, i) => ({ art: s.art[i % s.art.length], x: (rand() - 0.5) * 6.4, y: (rand() - 0.5) * 4.9, z: (rand() - 0.5) * 4 + 0.4, r: rand() * 9, k: 0.7 + rand() * 0.6, px: 0, py: 0, vx: 0, vy: 0 })) }));
    const size = () => { W = el.clientWidth || 1; H = el.clientHeight || 1; const dpr = Math.min(devicePixelRatio || 1, lite ? 1.6 : 1.8); el.width = Math.round(W * dpr); el.height = Math.round(H * dpr); wake.current(); };

    // Pointer: moving near an ingredient pushes it. Pressing on one catches it; letting go throws it.
    const mouse = { x: 0, y: 0, sx: 0, sy: 0, in: 0, on: false, touch: false, held: -1, lx: 0, ly: 0, vx: 0, vy: 0, at: 0, moved: 0, go: 0, gx: 0, gy: 0, fresh: false }, eye = [0, 0];
    const ndc = (e: PointerEvent | Touch) => { const b = el.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2]; };
    const find = (x: number, y: number, ease = 1) => { let best = -1, near = 1e9; actors.forEach((a, i) => { const [hx, hy, rx, ry] = a.hit; if (rx && ((x - hx) / rx) ** 2 + ((y - hy) / ry) ** 2 < ease && a.depth < near) { near = a.depth; best = i; } }); return best; };
    const inside = (e: Event) => { const s = el.closest('section'); return !!s && s.contains(e.target as Node) && !(e.target as Element).closest('a,button'); };
    const move = (e: PointerEvent) => {
      const [x, y] = ndc(e), now = performance.now(), dt = Math.max(8, now - mouse.at) / 1000; mouse.vx = mix(mouse.vx, (x - mouse.x) / dt, 0.4); mouse.vy = mix(mouse.vy, (y - mouse.y) / dt, 0.4); const far = Math.hypot(x - mouse.x, y - mouse.y); mouse.moved += far; mouse.go = Math.min(1, mouse.go + far * 6); mouse.x = x; mouse.y = y; mouse.at = now; mouse.touch = e.pointerType === 'touch'; mouse.on = Math.abs(x) <= 1 && Math.abs(y) <= 1;
      if (!mouse.touch && mouse.held < 0) document.documentElement.style.cursor = mouse.on && inside(e) && find(x, y) >= 0 ? 'grab' : ''; wake.current();
    };
    const down = (e: PointerEvent) => { if (!inside(e) || e.button) return; const [x, y] = ndc(e); mouse.x = x; mouse.y = y; mouse.vx = mouse.vy = 0; mouse.moved = 0; mouse.at = performance.now(); mouse.on = true; mouse.touch = e.pointerType === 'touch'; mouse.held = find(x, y); if (mouse.held < 0) mouse.held = find(x, y, mouse.touch ? 1.7 : 1.35); mouse.fresh = true; if (mouse.held >= 0) { (el.closest('section') as HTMLElement).dataset.held = '1'; document.documentElement.style.cursor = 'grabbing'; if (!mouse.touch) e.preventDefault(); } wake.current(); };
    const release = (toss: boolean) => {
      const a = actors[mouse.held]; mouse.held = -1; delete (el.closest('section') as HTMLElement | null)?.dataset.held; document.documentElement.style.cursor = '';
      if (a && toss) { const z = CAM - a.depth, k = TAN * (CAM - z), idle = performance.now() - mouse.at > 90; if (mouse.moved < 0.02) { const s = Math.sin(a.seed * 7.3); a.vx += s * 5; a.vy += 6; a.vk += 7 * (s < 0 ? -1 : 1); } else if (!idle) { a.vx = clamp(mouse.vx * k * (W / H), -16, 16); a.vy = clamp(mouse.vy * k, -16, 16); a.vk += clamp(mouse.vx * 3, -12, 12); } }
      if (mouse.touch) mouse.on = false;
    };
    const up = () => { if (mouse.held >= 0) release(true); else if (mouse.touch) mouse.on = false; }, cancel = () => { if (mouse.held >= 0) release(false); mouse.on = false; }, leave = () => { mouse.on = false; };
    const mousedown = (e: MouseEvent) => { if (mouse.held >= 0) e.preventDefault(); };

    let p = progress.current ?? 0, spin = 0, last = performance.now(), clock = 0;
    type Item = { z: number; draw: () => void };
    const draw = (now: number) => {
      raf = 0; if (dead || gl.isContextLost()) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt; const t = clock, goal = progress.current ?? 0;
      p = mix(p, goal, 1 - Math.exp(-dt * 5.5)); spin = mix(spin, clamp(turn.current ?? 0, -1.2, 1.2), 1 - Math.exp(-dt * 7)); mouse.go *= Math.exp(-dt * 1.6); mouse.in = mix(mouse.in, mouse.on ? 1 : 0, 1 - Math.exp(-dt * 6));
      eye[0] = mix(eye[0], mouse.on && !mouse.touch ? mouse.x : 0, 1 - Math.exp(-dt * 3)); eye[1] = mix(eye[1], mouse.on && !mouse.touch ? mouse.y : 0, 1 - Math.exp(-dt * 3));
      const x = clamp(p, 0, SCENES - 1.0001), i = Math.floor(x), f = x - i, asp = W / H, wide = asp > 1.05, near = (n: number, r = 0.75) => clamp(1 - Math.abs(x - n) / r);
      if (!ready) { if (![...need].every((n) => maps.has(n)) || !maps.has('plate' + first)) { if (now - began < 25000 && on.current) raf = requestAnimationFrame(draw); else if (failed) lost.current(); return; } ready = true; done.current(); }
      // On wide screens the ingredients sit beside the text; on phones above it.
      const tall = tops.current ?? [], top = mix(tall[i] ?? 0.55, tall[i + 1] ?? 0.55, f * f * (3 - 2 * f)), sky = 72 / H, room = Math.max(0.16, top - sky) * 5.67, full = 5.67 * (0.5 - (sky + top) / 2);
      const ox = wide ? (rtl ? -1 : 1) * clamp(asp * 1.2, 0.9, 2.15) : 0, oy = wide ? -0.08 : full, fit = wide ? clamp(asp / 1.5, 0.74, 1) : Math.min(room / 4.9, asp * 1.3, 0.85);
      const pitch = -eye[1] * 0.07, yaw = eye[0] * 0.12 + spin, cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch), proj = [1 / (TAN * asp), 1 / TAN];
      const place = (X: number, Y: number, Z: number) => { const x1 = X * cy + Z * sy, z1 = -X * sy + Z * cy, y1 = Y * cx - z1 * sx, z2 = Y * sx + z1 * cx; return [x1 * fit + ox, y1 * fit + oy, CAM - z2 * fit]; };
      const items: Item[] = [], live = mouse.in > 0.01 && (!mouse.touch || mouse.on);
      const push = (a: { px: number; py: number; vx: number; vy: number }, q: number[], reach: number, force: number) => {
        // Position of the pointer at the depth of this ingredient, in its own space.
        const mx = mouse.x * TAN * asp * q[2], my = mouse.y * TAN * q[2], dx = (q[0] - mx) / fit, dy = (q[1] - my) / fit, d = Math.hypot(dx, dy) + 0.001, k = live ? Math.max(0, reach - d) * force * mouse.in * (0.12 + 1.25 * mouse.go) : 0;
        a.vx += ((dx / d) * k - a.px * 5) * dt * 3; a.vy += ((dy / d) * k - a.py * 5) * dt * 3; const drag = Math.exp(-dt * 3.2); a.vx *= drag; a.vy *= drag; a.px += a.vx * dt; a.py += a.vy * dt; return (dx / d) * k;
      };
      const sprite = (name: SpriteName, q: number[], s: number, roll: number, turnTo: number, alpha: number, blur: number) => {
        const m = SPRITES[name], tex = maps.get(name); if (!tex) return; const a = alpha * clamp((now - (born.get(name) ?? now)) / 500 + (ready && now - began < 600 ? 1 : 0)), g = m.full ? ((((turnTo - m.a0) / TAU) % 1) + 1) % 1 * m.n : m.n > 1 ? clamp((turnTo - m.a0) / m.arc) * (m.n - 1) : 0, A = Math.min(Math.floor(g), m.n - 1), B = m.full ? (A + 1) % m.n : Math.min(A + 1, m.n - 1);
        gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform4f(art.u('box'), m.x0 * s, m.y0 * s, m.x1 * s, m.y1 * s); gl.uniform3f(art.u('at'), q[0], q[1], q[2]); gl.uniform2f(art.u('rot'), Math.cos(roll), Math.sin(roll)); gl.uniform4f(art.u('cell'), m.cols, 0, 1 / m.cols, 1 / m.rows); gl.uniform2f(art.u('ab'), A, B); const ea = A * 4, eb = B * 4, x = m.ext; gl.uniform4f(art.u('ea'), x[ea], x[ea + 1], x[ea + 2], x[ea + 3]); gl.uniform4f(art.u('eb'), x[eb], x[eb + 1], x[eb + 2], x[eb + 3]); gl.uniform1f(art.u('f'), g - A); gl.uniform1f(art.u('round'), (m.round * TAU) / m.n); gl.uniform1f(art.u('alpha'), a); gl.uniform1f(art.u('blur'), blur); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      actors.forEach((a, n) => {
        const A = a.poses[i] ?? FAR(n), B = a.poses[i + 1] ?? FAR(n), lag = 0.16 * ((n * 0.37) % 1), e0 = clamp((f - lag) / 0.84), e = e0 * e0 * e0 * (e0 * (e0 * 6 - 15) + 10), s = mix(A[3], B[3], e), ph = n * 1.7; a.hit[2] = 0; if (s <= 0.02) { a.px = a.py = a.vx = a.vy = 0; if (mouse.held === n) release(false); return; }
        const hx = mix(A[0], B[0], e), hy = mix(A[1], B[1], e) + Math.sin(t * 0.55 + ph) * 0.06, hz = mix(A[2], B[2], e) + Math.cos(t * 0.4 + ph) * 0.05; let q = place(hx + a.px, hy + a.py, hz);
        if (mouse.held === n) { const k = 1 - Math.exp(-dt * 16), mx = mouse.x * TAN * asp * q[2], my = mouse.y * TAN * q[2]; if (mouse.fresh) { mouse.fresh = false; mouse.gx = q[0] - mx; mouse.gy = q[1] - my; } const dx = ((mx + mouse.gx - q[0]) / fit) * k, dy = ((my + mouse.gy - q[1]) / fit) * k; a.px += dx; a.py += dy; a.vx = a.vy = 0; a.vk = mix(a.vk, clamp(dx / Math.max(dt, 0.004), -9, 9) * 0.9, 0.2); } else a.vk += push(a, q, 1.3, 1.5) * dt * 1.6;
        a.vk *= Math.exp(-dt * 1.1); a.kick += a.vk * dt; q = place(hx + a.px, hy + a.py, hz); const S = s * fit, m = SPRITES[a.art], roll = mix(A[5], B[5], e) + Math.cos(t * 0.29 + ph) * 0.045 - clamp(a.vx * 0.05, -0.5, 0.5), way = mix(A[4], B[4], e) + (a.spin ? t * a.spin : Math.sin(t * 0.3 + ph) * 0.09) + a.kick + yaw;
        if (!m.full) { a.kick *= Math.exp(-dt * 0.9); a.kick = clamp(a.kick, -0.7, 0.7); }
        a.depth = q[2]; const w = ((m.x1 - m.x0) / 2) * S, h = ((m.y1 - m.y0) / 2) * S, c = Math.abs(Math.cos(roll)), si = Math.abs(Math.sin(roll)), pad = 0.06; a.hit = [(q[0] / q[2]) * proj[0], (q[1] / q[2]) * proj[1], ((w * c + h * si + pad) / q[2]) * proj[0], ((h * c + w * si + pad) / q[2]) * proj[1]];
        items.push({ z: q[2], draw: () => sprite(a.art, q, S, roll, way, 1, clamp((q[2] - 10.4) * 0.45, 0, 1.6)) });
        if (a.key === 'tea' && near(4, 0.8) > 0.01) items.push({ z: q[2] - 0.01, draw: () => { gl.useProgram(steam.p); gl.bindVertexArray(vSteam); gl.uniform2f(steam.u('proj'), proj[0], proj[1]); gl.uniform4f(steam.u('box'), -0.42 * S, 0.75 * S, 0.42 * S, 2.6 * S); gl.uniform3f(steam.u('at'), q[0], q[1], q[2]); gl.uniform2f(steam.u('rot'), 1, 0); gl.uniform1f(steam.u('t'), (t % 600) + 3); gl.uniform1f(steam.u('k'), near(4, 0.8)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.useProgram(art.p); gl.bindVertexArray(vArt); } });
      });
      for (const s of swarms) {
        const k = mix(s.show[i], s.show[i + 1], f * f * (3 - 2 * f)); if (k <= 0.01) continue;
        s.items.forEach((o) => { const X = (wide ? o.x * 0.78 + (rtl ? -0.35 : 0.35) : o.x) * (0.55 + 0.45 * k) + Math.sin(t * 0.3 + o.r) * 0.14, Y = o.y + Math.sin(t * 0.42 + o.r * 2) * 0.16, Z = o.z + Math.cos(t * 0.26 + o.r) * 0.14; push(o, place(X + o.px, Y + o.py, Z), 1.0, 2.4); const q = place(X + o.px, Y + o.py, Z); items.push({ z: q[2], draw: () => sprite(o.art, q, s.s * o.k * k * fit, t * 0.2 + o.r * 3 - o.vx * 0.2, t * 0.5 + o.r * 2 + o.px * 2, 1, 0) }); });
      }
      gl.viewport(0, 0, el.width, el.height); gl.disable(gl.BLEND); gl.useProgram(back.p); gl.bindVertexArray(vBack);
      const pa = maps.get('plate' + i) ?? maps.get('plate' + first)!, pb = maps.get('plate' + (i + 1)) ?? pa, cover = Math.max(1, asp / (16 / 9)), high = Math.max(1, 16 / 9 / asp), z0 = 1.08;
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pb); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pa); gl.uniform1i(back.u('a'), 0); gl.uniform1i(back.u('b'), 1); gl.uniform1f(back.u('f'), f * f * (3 - 2 * f)); gl.uniform1f(back.u('t'), t % 1000); gl.uniform1f(back.u('flip'), rtl && wide ? 1 : 0); gl.uniform1f(back.u('asp'), asp); gl.uniform1f(back.u('beam'), 1 + near(1) * 1.2 + near(3) * 0.6);
      gl.uniform2f(back.u('m'), eye[0] * 0.010 + spin * 0.03, -eye[1] * 0.006); gl.uniform2f(back.u('s'), high * z0, cover * z0); gl.uniform2f(back.u('r'), W, H); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.useProgram(art.p); gl.bindVertexArray(vArt); gl.uniform1i(art.u('a'), 0); gl.uniform2f(art.u('proj'), proj[0], proj[1]); const warm = near(1) * 0.05, dim = near(4) * 0.03; gl.uniform3f(art.u('tint'), 1 + warm, 1 - dim, 1 - warm - dim); items.sort((a, b) => b.z - a.z).forEach((o) => o.draw());
      gl.useProgram(dust.p); gl.bindVertexArray(vDust); gl.uniform1f(dust.u('t'), (t % 2000) + 20); gl.uniform1f(dust.u('px'), el.width / W); gl.uniform1f(dust.u('spice'), near(2)); gl.uniform4f(dust.u('root'), ox, oy, 0, fit); gl.uniform2f(dust.u('proj'), proj[0], proj[1]); gl.drawArrays(gl.POINTS, 0, N);
      if (on.current || Math.abs(goal - p) > 0.002) raf = requestAnimationFrame(draw);
    };
    wake.current = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(draw); } };
    const ro = new ResizeObserver(size), gone = (e: Event) => { e.preventDefault(); if (!dead) lost.current(); }; ro.observe(el); size();
    el.addEventListener('webglcontextlost', gone); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', down); addEventListener('pointerup', up); addEventListener('pointercancel', cancel); addEventListener('mousedown', mousedown); document.addEventListener('pointerleave', leave);
    return () => {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); el.removeEventListener('webglcontextlost', gone); removeEventListener('pointermove', move); removeEventListener('pointerdown', down); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); removeEventListener('mousedown', mousedown); document.removeEventListener('pointerleave', leave); document.documentElement.style.cursor = '';
      maps.forEach((x) => gl.deleteTexture(x)); maps.clear(); wake.current = () => {};
    };
  }, [base, rtl, lite, progress, turn, tops]);
  return <canvas ref={canvas} aria-hidden="true" className="block w-full h-full" />;
}
