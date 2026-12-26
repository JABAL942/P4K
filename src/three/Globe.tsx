'use client';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { geoEquirectangular, geoPath, geoGraticule10 } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import land from 'world-atlas/countries-110m.json';
import { Studio } from './Studio';
import { clamp, dispose } from './kit';

export type Place = { id: string; iso: string; lat: number; lon: number };
export const LEX = { lat: 38.04, lon: -84.5 };
const R = 2, rad = Math.PI / 180;
const at = (lat: number, lon: number, r = R) => new THREE.Vector3(r * Math.cos(lat * rad) * Math.sin(lon * rad), r * Math.sin(lat * rad), r * Math.cos(lat * rad) * Math.cos(lon * rad));

function paint(places: Place[], w: number) {
  const topo = land as unknown as Topology<{ countries: GeometryCollection }>, all = feature(topo, topo.objects.countries).features, isos = new Set(places.map((p) => p.iso));
  const c = document.createElement('canvas'); c.width = w; c.height = w / 2; const g = c.getContext('2d')!, path = geoPath(geoEquirectangular().scale(w / (2 * Math.PI)).translate([w / 2, w / 4]), g), k = w / 4096;
  g.fillStyle = '#04261c'; g.fillRect(0, 0, w, w / 2);
  g.strokeStyle = 'rgba(198,161,91,.13)'; g.lineWidth = 1.4 * k; g.beginPath(); path(geoGraticule10()); g.stroke();
  for (const f of all) { const hot = isos.has(String(f.id)); g.beginPath(); path(f); g.fillStyle = hot ? '#b08a42' : '#0f5540'; g.fill(); g.strokeStyle = hot ? '#ffe7ae' : 'rgba(214,180,110,.75)'; g.lineWidth = (hot ? 3.4 : 2) * k; g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function World({ places, active, drag, still, lite }: { places: Place[]; active: string; drag: RefObject<{ x: number; y: number; t: number }>; still: boolean; lite: boolean }) {
  const g = useRef<THREE.Group>(null), aim = useRef({ x: 0.45, y: -0.6 }), seen = useRef('');
  const w = useMemo(() => {
    const root = new THREE.Group(), map = paint(places, lite ? 2048 : 4096);
    const geo = new THREE.SphereGeometry(R, 96, 64); geo.rotateY(-Math.PI / 2);
    root.add(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map, roughness: 0.78, clearcoat: 0.12, clearcoatRoughness: 0.6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.42 })));
    const air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.16, 64, 48), new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 n;void main(){float i=pow(clamp(.72+dot(n,vec3(0.,0.,1.)),0.,1.),5.);gl_FragColor=vec4(vec3(.95,.76,.4)*i*1.3,i);}' }));
    const home = at(LEX.lat, LEX.lon), marks: Record<string, THREE.Mesh> = {}, arcs: { id: string; m: THREE.ShaderMaterial }[] = [];
    const dot = (v: THREE.Vector3, s: number, col: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 18, 14), new THREE.MeshBasicMaterial({ color: col })); m.position.copy(v); root.add(m); return m; };
    dot(home, 0.034, 0xffffff); const halo = new THREE.Mesh(new THREE.RingGeometry(0.055, 0.068, 48), new THREE.MeshBasicMaterial({ color: 0xffe7ae, side: THREE.DoubleSide, transparent: true })); halo.position.copy(home.clone().multiplyScalar(1.004)); halo.lookAt(home.clone().multiplyScalar(2)); root.add(halo);
    for (const p of places) {
      const a = at(p.lat, p.lon), mid = a.clone().add(home).normalize().multiplyScalar(R * (1.12 + a.distanceTo(home) * 0.13)); marks[p.id] = dot(a.clone().multiplyScalar(1.004), 0.022, 0xffe7ae);
      const curve = new THREE.CubicBezierCurve3(a, a.clone().lerp(mid, 0.72).normalize().multiplyScalar(mid.length()), home.clone().lerp(mid, 0.72).normalize().multiplyScalar(mid.length()), home);
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, on: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t,on;void main(){float h=fract(u.x-t);float a=mix(.2,.75,on)+smoothstep(.78,1.,1.-h)*mix(.35,1.,on);gl_FragColor=vec4(mix(vec3(.86,.68,.36),vec3(1.,.92,.7),on),a);}' });
      root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.0085, 6), m)); arcs.push({ id: p.id, m });
    }
    return { root, air, marks, arcs, halo };
  }, [places, lite]);
  useEffect(() => () => { dispose(w.root); dispose(w.air); }, [w]);
  useFrame((s, d) => {
    const t = s.clock.elapsedTime, dt = Math.min(d, 0.05), o = g.current; if (!o) return;
    if (seen.current !== active) { const p = places.find((q) => q.id === active); if (p) { aim.current = { x: clamp(p.lat * rad * 0.8, -0.3, 0.7), y: -Math.max((p.lon + LEX.lon) / 2, p.lon - 48) * rad }; const cur = drag.current; const diff = (((aim.current.y - (o.rotation.y - cur.x)) % 6.2832) + 9.4248) % 6.2832 - 3.1416; aim.current.y = o.rotation.y - cur.x + diff; drag.current.x = drag.current.y = 0; } seen.current = active; }
    const idle = !still && t - drag.current.t > 3; void idle;
    const k = still ? 1 : 1 - Math.exp(-dt * 3.2); o.rotation.y += (aim.current.y + drag.current.x + (still ? 0 : Math.sin(t * 0.16) * 0.12) - o.rotation.y) * k; o.rotation.x += (clamp(aim.current.x + drag.current.y, -1, 1.1) - o.rotation.x) * k;
    w.arcs.forEach((a, i) => { a.m.uniforms.t.value = still ? 0.6 : t * 0.16 + i * 0.13; a.m.uniforms.on.value += ((a.id === active ? 1 : 0) - a.m.uniforms.on.value) * k; });
    for (const [id, m] of Object.entries(w.marks)) m.scale.setScalar(id === active ? 2 + (still ? 0 : Math.sin(t * 3) * 0.3) : 1);
    w.halo.scale.setScalar(1 + (still ? 0 : (t * 0.6) % 1) * 1.4); (w.halo.material as THREE.MeshBasicMaterial).opacity = still ? 1 : 1 - ((t * 0.6) % 1);
  });
  return (<><group ref={g}><primitive object={w.root} /></group><primitive object={w.air} /></>);
}
export default function Globe(props: { places: Place[]; active: string; drag: RefObject<{ x: number; y: number; t: number }>; still: boolean; lite: boolean; visible: boolean }) {
  return (<Canvas aria-hidden="true" frameloop={props.visible ? 'always' : 'never'} dpr={[1, props.lite ? 1.5 : 2]} camera={{ position: [0, 0, 7.4], fov: 38 }}><Studio res={64} /><directionalLight position={[-4, 3, 5]} intensity={1.8} color="#ffe2b0" /><World {...props} /></Canvas>);
}
