'use client';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AdaptiveDpr } from '@react-three/drei';
import * as THREE from 'three';
import { Studio } from './Studio';
import { arilGeo, arilMat, cardamomGeo, cardamomMat, make, threadGeo, threadMat, type ModelName } from './models';
import { clamp, dispose, mix, scatter, seeded } from './kit';

/* The whole journey is one set of objects moving between six arrangements.
   Each row is [x, y, z, scale, rotX, rotY, rotZ]; `null` means out of shot. Camera sits at z = 9. */
type Pose = [number, number, number, number, number, number, number] | null;
type Actor = { key: string; model: ModelName; spin?: number; poses: Pose[] };
const T = Math.PI * 2;
const CAST: Actor[] = [
  { key: 'bottle', model: 'bottle', poses: [[0, 0.05, 0, 1.12, 0, 0.1, 0.05], [0.1, -0.35, 3.1, 1.3, 0.08, T * 0.86, -0.1], [2.9, 3.8, -4, 1, 0, T * 1.2, 0.8], null, null, [-0.55, 0.45, -1, 0.92, 0, 0.35, -0.03]] },
  { key: 'pomHalf', model: 'pomHalf', poses: [[1.55, -1.15, 1.1, 0.72, -0.22, -0.28, 0.16], [3.2, -2.7, 0.5, 0.7, 0, 0.5, 0.6], null, [0.95, -0.7, 1.7, 1, -0.14, -0.34, 0.12], null, [-0.95, -1.35, 1.6, 0.62, -0.2, 0.3, 0.1]] },
  { key: 'pom', model: 'pomegranate', spin: 0.08, poses: [[-1.75, -1.35, -0.5, 0.66, 0.2, 0.4, 0.35], null, null, [2.15, 0.75, -1.6, 0.7, 0.15, 2, -0.3], null, [-1.75, -0.75, -0.3, 0.56, 0.2, 1.2, 0.3]] },
  { key: 'branchA', model: 'oliveBranch', poses: [[-1.35, 1.75, -0.6, 0.95, 0.2, 0.2, 0.35], [-1.5, 1.35, 1.5, 0.95, 0.1, 0.5, 0.05], [-3.4, 3.4, -2, 1, 0, 0.6, 1], [-1.9, 1.9, -1.4, 0.9, 0, 0.4, 0.5], null, [-1.5, 1.75, -1.2, 0.85, 0.2, 0.3, 0.3]] },
  { key: 'branchB', model: 'oliveBranch', poses: [[1.75, 1.35, -1.2, 0.8, 0.3, 2.7, -0.3], [1.65, -1.25, 1.3, 0.95, 0.2, 2.9, 0.15], [3.8, -2, -3, 0.8, 0, 3.3, -1], null, null, [2.1, 1.1, -2, 0.8, 0.2, 2.8, -0.2]] },
  { key: 'olives', model: 'olives', spin: 0.12, poses: [[-0.95, -1.75, 1.3, 0.52, 0, 0, 0], [-1.35, -1.35, 2.2, 0.55, 0.3, 1, 0], null, [-0.85, -1.55, 0.7, 0.72, 0.2, 2, 0.4], null, [-0.2, -0.9, 0.9, 0.4, 0.2, 2.6, 0.2]] },
  { key: 'tea', model: 'tea', poses: [[-1.35, 0.42, 0.3, 0.56, 0.22, 0.3, 0.06], null, null, null, [1.25, -0.45, 1.3, 1.02, 0.26, 0.6, 0.02], [1.95, 0.35, 0.1, 0.66, 0.24, 0.8, 0.02]] },
  { key: 'dateA', model: 'date', spin: 0.18, poses: [[2.3, 0.2, 0.3, 0.42, 0.5, 0, 0.9], null, null, null, [-1.35, -1.35, 1.6, 0.58, 0.9, 0.5, 1.2], [0.15, -1.85, 1.7, 0.34, 0.9, 0.5, 1.2]] },
  { key: 'dateB', model: 'date', spin: -0.14, poses: [[2.05, -0.28, -0.4, 0.38, 1, 1, -0.5], null, null, null, [-0.55, -1.72, 1.9, 0.54, 1.2, 1.6, 0.5], [0.75, -1.95, 1.3, 0.32, 1.2, 1.6, 0.5]] },
  { key: 'dateC', model: 'date', spin: 0.1, poses: [null, null, null, null, [-1.95, -0.6, 0.2, 0.5, 0.3, 1.2, -0.4], null] },
  { key: 'mint', model: 'mint', spin: 0.1, poses: [[0.98, 1.05, 0.7, 0.44, 0.5, 0.4, -0.55], [2.6, 2.2, -0.5, 0.5, 0.6, 1, -0.9], null, [-0.5, 0.75, 1.3, 0.82, 0.45, 1.4, 0.35], [2.35, 1.35, -0.5, 0.5, 0.5, 2, -0.5], [1.55, 1.75, -0.6, 0.42, 0.5, 1.2, -0.5]] },
  { key: 'cinnamon', model: 'cinnamon', spin: 0.09, poses: [[2.75, 1.05, -0.9, 0.42, 0.3, 0.2, 0.95], null, [-1.1, 0.75, 1.5, 0.82, 0.35, 1.6, 0.85], null, null, null] },
  { key: 'aniseA', model: 'anise', spin: 0.22, poses: [[1.15, -0.05, 1.5, 0.27, 0.5, 0.4, 0], [2.3, 0.6, 1.2, 0.27, 1, 1.5, 0], [1.35, 0.95, 1.8, 0.62, 0.35, -0.3, 0.4], [3.6, 2.6, -2, 0.4, 1, 1, 0], null, [-1.55, 0.35, 0.9, 0.24, 0.4, 0.2, 0.3]] },
  { key: 'aniseB', model: 'anise', spin: -0.16, poses: [[-0.98, 0.95, 1.2, 0.2, 0.9, 0.2, 1], null, [2.2, -0.35, -0.2, 0.5, -0.5, 0.6, 1], null, [2.5, -1.6, -0.5, 0.34, 0.6, 0.3, 0], null] },
  { key: 'bowl', model: 'spiceBowl', poses: [[0.1, -2.35, -0.4, 0.62, 0.32, 0, 0], null, [0.15, -1.15, 1.2, 1.12, 0.42, 0.9, 0.03], null, null, [0.75, 0.75, -1.6, 0.5, 0.4, 0, 0]] },
  { key: 'saffron', model: 'saffron', spin: 0.12, poses: [[0.62, 1.85, 0.3, 0.42, 0.5, 0, 0.3], null, [0.1, 1.62, 0.4, 0.95, 0.35, 1, 0.12], null, null, null] },
  { key: 'pistA', model: 'pistachio', spin: 0.3, poses: [[-0.62, -0.75, 1.9, 0.16, 0.3, 0.4, 0.8], null, null, null, [0.35, -1.75, 2.2, 0.27, 0.4, 0.3, 1.1], [1.55, -1.75, 1.6, 0.16, 0.4, 0.4, 1.1]] },
  { key: 'pistB', model: 'pistachio', spin: -0.25, poses: [[0.75, -1.7, 1.8, 0.17, 0.8, 1, -0.4], null, null, null, [1, -1.95, 1.6, 0.26, 0.2, -0.5, -0.7], [-0.15, 1.9, -0.2, 0.15, 0.5, 1, 0.4]] },
  { key: 'pistC', model: 'pistachio', spin: 0.2, poses: [[2.6, -0.95, 0.2, 0.17, 0.1, 0.2, 0.2], null, null, null, [-0.1, 1.55, 0.5, 0.27, 0.9, 0.8, 0.5], null] },
  { key: 'pistD', model: 'pistachio', spin: -0.2, poses: [[-2.2, 1.1, 0.1, 0.16, 0.6, 0.4, 0.2], null, null, null, [1.95, 0.55, 1.2, 0.25, 0.3, 0.9, 2], null] },
  { key: 'lemon', model: 'lemon', poses: [null, null, null, [1.7, 0.35, 0.6, 0.78, 0.1, -0.25, 0.2], null, [2.05, -1.35, 0.8, 0.46, 0.1, -0.3, 0.2]] },
  { key: 'tomato', model: 'tomato', spin: 0.12, poses: [null, null, null, [-1.6, -0.35, 0.4, 0.72, 0.35, 0.4, 0.18], null, null] },
  { key: 'baklava', model: 'baklava', poses: [null, null, null, null, [-0.45, 0.15, 0.7, 1.04, 0.42, 0.35, 0.03], [0.75, -0.75, 1.1, 0.72, 0.4, 0.5, 0.03]] },
  { key: 'linen', model: 'linen', poses: [[0.2, -1.25, -2.4, 0.95, -0.35, 0.05, 0.16], null, null, null, [0.1, -1.5, -2, 0.95, -0.4, -0.2, -0.1], [0.2, -1.35, -2.3, 0.95, -0.35, -0.1, 0.12]] },
];
const FAR = (seed: number): NonNullable<Pose> => { const a = seed * 2.4; return [Math.cos(a) * 6.5, Math.sin(a) * 5 - 0.5, -5, 0.001, a, a, a]; };
// background centre, background edge, key light, per arrangement
const MOOD = [['#0d5a45', '#031a13', '#ffdca8'], ['#8a5a0c', '#1d1503', '#ffd27a'], ['#5c2413', '#160805', '#ffb469'], ['#c9d3a2', '#6f8450', '#fff6d8'], ['#1d4a34', '#061711', '#ffcf94'], ['#0a4433', '#04140f', '#ffdca8']].map((r) => r.map((c) => new THREE.Color(c)));
export const SCENES = MOOD.length;

const Backdrop = { v: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,.9999,1.);}',
  f: `varying vec2 u;uniform vec3 a,b;uniform vec2 c;uniform float t,s,asp;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
  void main(){vec2 p=(u-c)*vec2(asp,1.);float d=length(p)/max(.75,asp*.52);vec3 k=mix(a,b,smoothstep(0.,1.25,d));
  vec2 q=(u-vec2(-.08,1.12))*vec2(asp,1.);float an=atan(q.y,q.x);float beam=smoothstep(.55,.0,abs(an+.62))*(.55+.45*sin(an*38.+t*.12)*sin(an*17.-t*.09));k+=s*beam*vec3(.085,.062,.024)*smoothstep(2.4,.2,length(q));
  k+=(h(gl_FragCoord.xy)-.5)*.008;gl_FragColor=vec4(k,1.);
  #include <colorspace_fragment>
  }` };
const Dust = { v: `attribute vec4 r;uniform float t,p,px;varying float o;varying vec3 col;uniform float spice;
  void main(){vec3 q=position;float w=t*(.05+r.x*.08);q.x+=sin(w*3.+r.y*6.3)*.5;q.y=mod(q.y+w*2.2+3.6,7.2)-3.6;q.z+=cos(w*2.+r.z*6.3)*.4;
  float a=r.y*6.28+t*.16*(.4+r.x)+q.y*.7,rad=.7+r.z*2.8;vec3 sw=vec3(cos(a)*rad,q.y*.75+sin(a*2.)*.25,sin(a)*rad*.8+.4);q=mix(q,sw,spice*step(.25,r.w));
  vec3 gold=vec3(1.,.78,.4);vec3 sp=r.x<.34?vec3(.95,.55,.06):r.x<.67?vec3(.72,.1,.05):vec3(.62,.3,.1);col=mix(gold,sp,spice*step(.25,r.w));
  o=mix(step(.72,r.w)*.75,.92,spice)*(.35+.65*sin(t*.7+r.y*20.)*.5+.35);vec4 m=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(.5+r.z*1.4)*mix(1.,1.5,spice)*(26./-m.z)*.42;}`,
  f: 'varying float o;varying vec3 col;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.08,d)*o;if(a<.01)discard;gl_FragColor=vec4(col,a);\n#include <colorspace_fragment>\n}' };
const Steam = { v: 'varying vec2 u;uniform float t;void main(){u=uv;vec3 p=position;p.x+=sin(uv.y*5.-t*1.1)*.13*uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
  f: `varying vec2 u;uniform float t,k;float h(vec2 p){return fract(sin(dot(p,vec2(41.,289.)))*45758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  void main(){float s=n(vec2(u.x*4.,u.y*3.-t*.55))*.6+n(vec2(u.x*9.,u.y*6.-t*.9))*.4;float a=smoothstep(.42,.78,s)*smoothstep(0.,.18,u.y)*smoothstep(1.,.35,u.y)*smoothstep(.5,.12,abs(u.x-.5));gl_FragColor=vec4(1.,.97,.9,a*k*.34);}` };

export type JourneyProps = { progress: RefObject<number>; rtl: boolean; lite: boolean; still: boolean; turn: RefObject<number>; tops: RefObject<number[]>; onReady: () => void };

function World({ progress, rtl, lite, still, turn, tops, onReady }: JourneyProps) {
  const { size, gl, invalidate } = useThree();
  const pointer = useRef(new THREE.Vector2()), eased = useRef(new THREE.Vector2()), p = useRef(progress.current ?? 0), spin = useRef(0), key = useRef<THREE.DirectionalLight>(null), ready = useRef(false);

  const world = useMemo(() => {
    const root = new THREE.Group(), rand = seeded(99);
    const actors = CAST.map((a, i) => { const o = make(a.model, { lite }); root.add(o); return { ...a, o, seed: i, push: new THREE.Vector3(), vel: new THREE.Vector3() }; });
    // Loose swarms: rows of [count, geometry, material, size, visible per arrangement]
    const swarm = (n: number, geo: THREE.BufferGeometry, mat: THREE.Material, s: number, show: number[], tint?: (c: THREE.Color) => void) => {
      const m = scatter(geo, mat, n, (_o, _i, c) => tint?.(c)); m.frustumCulled = false; root.add(m);
      return { m, show, s, items: Array.from({ length: n }, () => ({ h: new THREE.Vector3((rand() - 0.5) * 6.4, (rand() - 0.5) * 4.9, (rand() - 0.5) * 4 + 0.4), r: rand() * 9, k: 0.7 + rand() * 0.6 })) };
    };
    const k = lite ? 0.55 : 1, A = new THREE.Color();
    const swarms = [
      swarm(Math.round(46 * k), arilGeo(), arilMat(lite), 0.085, [1, 0.25, 0, 1.35, 0.35, 0], (c) => c.set(0xe00030).lerp(A.set(0x86001a), rand())),
      swarm(Math.round(26 * k), cardamomGeo(), cardamomMat(), 0.13, [0.75, 0, 1.45, 0, 0.6, 0]),
      swarm(Math.round(64 * k), threadGeo(), threadMat(), 0.16, [0.75, 0, 1.4, 0, 0, 0], (c) => c.set(0xc21a08).lerp(A.set(0xf07a18), rand() ** 3)),
      swarm(Math.round(70 * k), new THREE.SphereGeometry(1, 18, 14), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, transparent: true, opacity: 0.32, clearcoat: 1, envMapIntensity: 2.2, depthWrite: false }), 0.05, [0, 0, 0, 1.2, 0, 0]),
    ];
    const N = lite ? 420 : 1500, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), r = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { pos.set([(rand() - 0.5) * 12, (rand() - 0.5) * 7.2, (rand() - 0.5) * 7], i * 3); r.set([rand(), rand(), rand(), rand()], i * 4); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('r', new THREE.BufferAttribute(r, 4));
    const dust = new THREE.ShaderMaterial({ vertexShader: Dust.v, fragmentShader: Dust.f, transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, p: { value: 0 }, spice: { value: 0 }, px: { value: 1 } } });
    const points = new THREE.Points(g, dust); points.frustumCulled = false; root.add(points);
    const steam = new THREE.ShaderMaterial({ vertexShader: Steam.v, fragmentShader: Steam.f, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 } } });
    const plume = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.7, 8, 24), steam); plume.position.y = 1.65; actors.find((a) => a.key === 'tea')!.o.add(plume);
    const back = new THREE.ShaderMaterial({ vertexShader: Backdrop.v, fragmentShader: Backdrop.f, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Vector2(0.6, 0.5) }, t: { value: 0 }, s: { value: 1 }, asp: { value: 1.6 } } });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), back); quad.frustumCulled = false; quad.renderOrder = -10;
    return { root, actors, swarms, dust, steam, back, quad, points };
  }, [lite]);
  useEffect(() => () => { dispose(world.root); dispose(world.quad); }, [world]);
  useEffect(() => {
    const move = (e: PointerEvent) => { if (e.pointerType !== 'touch') { pointer.current.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); invalidate(); } };
    if (!still) addEventListener('pointermove', move, { passive: true });
    return () => removeEventListener('pointermove', move);
  }, [still, invalidate]);

  const tmp = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3(), w: new THREE.Vector3(), e: new THREE.Euler() }), []);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05), t = still ? 0 : state.clock.elapsedTime, goal = progress.current ?? 0;
    p.current = still ? goal : mix(p.current, goal, 1 - Math.exp(-dt * 5.5)); spin.current = mix(spin.current, turn.current ?? 0, 1 - Math.exp(-dt * 7));
    eased.current.lerp(pointer.current, 1 - Math.exp(-dt * 3));
    const x = clamp(p.current, 0, SCENES - 1.0001), i = Math.floor(x), f = x - i, wide = size.width / size.height > 1.05;
    const { o, v, w } = tmp;
    // On wide screens the objects sit beside the text; on phones above it.
    const tall = tops.current ?? [], top = mix(tall[i] ?? 0.55, tall[i + 1] ?? 0.55, f * f * (3 - 2 * f)), sky = 72 / size.height, room = Math.max(0.16, top - sky) * 5.67, full = 5.67 * (0.5 - (sky + top) / 2);
    const ox = wide ? (rtl ? -1 : 1) * clamp((size.width / size.height) * 1.2, 0.9, 2.15) : 0, oy = wide ? -0.08 : full, fit = wide ? clamp(size.width / size.height / 1.5, 0.74, 1) : Math.min(room / 4.9, (size.width / size.height) * 1.3, 0.85);
    world.root.position.set(ox, oy, 0); world.root.scale.setScalar(fit); world.root.rotation.set(eased.current.y * -0.07, eased.current.x * 0.12 + spin.current, 0);
    v.set(eased.current.x * 3.6 - ox, eased.current.y * 2.6 - oy, 1.5);
    for (const a of world.actors) {
      const A = a.poses[i] ?? FAR(a.seed), B = a.poses[i + 1] ?? FAR(a.seed);
      const lag = 0.16 * ((a.seed * 0.37) % 1), e0 = clamp((f - lag) / (1 - 0.16)), e = e0 * e0 * e0 * (e0 * (e0 * 6 - 15) + 10), s = mix(A[3], B[3], e);
      a.o.visible = s > 0.02; if (!a.o.visible) continue;
      const ph = a.seed * 1.7; w.set(mix(A[0], B[0], e), mix(A[1], B[1], e) + Math.sin(t * 0.55 + ph) * 0.06, mix(A[2], B[2], e) + Math.cos(t * 0.4 + ph) * 0.05);
      // A light spring pushes ingredients away from the pointer and lets them drift back.
      if (!lite && !still) { const dx = w.x + a.push.x - v.x, dy = w.y + a.push.y - v.y, d = Math.hypot(dx, dy) + 0.001, k = Math.max(0, 1.3 - d) * 1.5; a.vel.x += ((dx / d) * k - a.push.x * 5) * dt * 3; a.vel.y += ((dy / d) * k - a.push.y * 5) * dt * 3; a.vel.multiplyScalar(Math.exp(-dt * 3.2)); a.push.addScaledVector(a.vel, dt); if (s < 1) w.add(a.push); }
      a.o.position.copy(w); a.o.scale.setScalar(s);
      a.o.rotation.set(mix(A[4], B[4], e) + Math.sin(t * 0.33 + ph) * 0.05, mix(A[5], B[5], e) + (a.spin ? t * a.spin : Math.sin(t * 0.3 + ph) * 0.09), mix(A[6], B[6], e) + Math.cos(t * 0.29 + ph) * 0.045);
    }
    for (const s of world.swarms) {
      const k = mix(s.show[i], s.show[i + 1], f * f * (3 - 2 * f)); s.m.visible = k > 0.01; if (!s.m.visible) continue;
      s.items.forEach((q, n) => { const z = q.r; o.position.set((wide ? q.h.x * 0.78 + (rtl ? -0.35 : 0.35) : q.h.x) * (0.55 + 0.45 * k) + Math.sin(t * 0.3 + z) * 0.14, q.h.y + Math.sin(t * 0.42 + z * 2) * 0.16, q.h.z + Math.cos(t * 0.26 + z) * 0.14); o.rotation.set(t * 0.2 + z, t * 0.26 + z * 2, z); o.scale.setScalar(s.s * q.k * k); o.updateMatrix(); s.m.setMatrixAt(n, o.matrix); }); s.m.instanceMatrix.needsUpdate = true;
    }
    const near = (n: number, r = 0.75) => clamp(1 - Math.abs(x - n) / r), b = world.back.uniforms;
    world.dust.uniforms.t.value = t + 20; world.dust.uniforms.spice.value = near(2); world.dust.uniforms.px.value = gl.getPixelRatio(); world.steam.uniforms.t.value = t + 3; world.steam.uniforms.k.value = near(4, 0.8);
    b.t.value = t; b.asp.value = size.width / size.height; b.c.value.set(wide ? (rtl ? 0.34 : 0.66) : 0.5, wide ? 0.52 : 0.64); b.s.value = 1 + near(1) * 1.4 + near(3) * 0.8;
    b.a.value.copy(MOOD[i][0]).lerp(MOOD[i + 1][0], f); b.b.value.copy(MOOD[i][1]).lerp(MOOD[i + 1][1], f);
    if (key.current) { key.current.color.copy(MOOD[i][2]).lerp(MOOD[i + 1][2], f); key.current.position.set(-5 + x * 0.9, 5 - near(1) * 3, 4 - near(1) * 8); key.current.intensity = 2.6 + near(3) * 1.4 + near(1) * 1.5; }
    if (!ready.current) { ready.current = true; requestAnimationFrame(onReady); }
  });
  return (<><primitive object={world.quad} /><primitive object={world.root} /><directionalLight ref={key} position={[-5, 5, 4]} intensity={2.6} /><directionalLight position={[5, 1, -5]} intensity={2} color="#ffb45a" /><ambientLight intensity={0.25} /></>);
}

export default function Journey(props: JourneyProps & { active: boolean }) {
  const { active, lite, still } = props;
  return (
    <Canvas aria-hidden="true" tabIndex={-1} frameloop={active ? (still ? 'demand' : 'always') : 'never'} dpr={[1, lite ? 1.5 : 1.8]} camera={{ position: [0, 0, 9], fov: 35, near: 0.1, far: 40 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }} onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.02; }}>
      <Studio res={lite ? 128 : 256} /><World {...props} />{!still && <AdaptiveDpr />}{still && <Redraw progress={props.progress} />}
    </Canvas>
  );
}
function Redraw({ progress }: { progress: RefObject<number> }) {
  const invalidate = useThree((s) => s.invalidate); void progress;
  useEffect(() => { const f = () => invalidate(); addEventListener('scroll', f, { passive: true }); const n = setTimeout(f, 300); return () => { clearTimeout(n); removeEventListener('scroll', f); }; }, [invalidate]); return null;
}
