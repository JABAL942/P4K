/**
 * Original procedural food models. Each returns a group roughly 2 units tall, centred on the origin.
 * To swap one for an authorised scan, load a GLB and return its scene from the same key.
 */
import * as THREE from 'three';
import { canvasTexture, clamp, fbm, grain, hash, lathe, mix, scatter, sculpt, seeded, spline, type P2 } from './kit';

const D = THREE.DoubleSide;
const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
const phy = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(p);
const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => new THREE.Mesh(g, m);
const gold = () => std({ color: 0xc6a15b, metalness: 1, roughness: 0.28 });
const lerpC = (a: number, b: number, t: number, c = new THREE.Color()) => c.set(a).lerp(new THREE.Color(b), t);
export type Opts = { lite?: boolean };

/* ---- leaves and branches ---- */
function leafGeo(len: number, wid: number, curl = 0.25, serrate = 0, seg = 14) {
  const g = new THREE.PlaneGeometry(1, 1, 8, seg);
  return sculpt(g, (p) => {
    const t = p.y + 0.5, u = p.x * 2, w = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.9) * wid * (1 + serrate * Math.abs(Math.sin(t * 34)) * Math.abs(u));
    p.set(u * w / 2, t * len, Math.sin(t * Math.PI * 0.8) * curl * len + Math.abs(u) * w * 0.22);
  }, false);
}
const oliveMat = () => phy({ roughness: 0.24, clearcoat: 0.7, clearcoatRoughness: 0.25 });
export const oliveGeo = () => { const g = new THREE.SphereGeometry(1, 28, 20); return sculpt(g, (p) => { const d = Math.max(0, p.y - 0.93) * 6; p.y = p.y * 1.28 - d * 0.16; p.x *= 0.92; p.z *= 0.92; }, false); };

export function oliveBranch() {
  const g = new THREE.Group(), r = seeded(23);
  const curve = new THREE.CatmullRomCurve3([[-1.5, -0.35, 0], [-0.7, 0.05, 0.15], [0.2, 0.16, -0.08], [1, 0.5, 0.06], [1.6, 0.62, 0.2]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
  g.add(mesh(new THREE.TubeGeometry(curve, 50, 0.026, 8), std({ color: 0x6a5a3a, roughness: 0.9 })));
  const top = std({ color: 0x4d6b35, roughness: 0.5, side: THREE.FrontSide }), under = std({ color: 0xa9b69a, roughness: 0.75, side: THREE.BackSide }), geo = leafGeo(0.62, 0.15, 0.1);
  const place = (o: THREE.Object3D, i: number) => {
    const t = 0.04 + (i / 30) * 0.96, p = curve.getPoint(t), s = i % 2 ? 1 : -1; o.position.copy(p);
    o.rotation.set((r() - 0.5) * 1.1, (r() - 0.5) * 1.6, -Math.PI / 2 + 0.25 + s * (0.55 + r() * 0.45)); o.scale.setScalar(0.75 + r() * 0.45);
  };
  const a = scatter(geo, top, 31, (o, i, c) => { place(o, i); c.setScalar(0.8 + r() * 0.35); }), b = new THREE.InstancedMesh(geo, under, 31); b.instanceMatrix = a.instanceMatrix; g.add(a, b);
  g.add(scatter(oliveGeo(), oliveMat(), 7, (o, i, c) => { const p = curve.getPoint(0.14 + i * 0.125); o.position.set(p.x + (r() - 0.5) * 0.1, p.y - 0.19, p.z + 0.1); o.scale.setScalar(0.1 + r() * 0.02); o.rotation.z = r() - 0.5; lerpC(0x7d8a35, 0x3a2a35, i % 3 === 2 ? 0.9 : r() * 0.25, c); }));
  return g;
}
export function mint() {
  const g = new THREE.Group(), r = seeded(5);
  const veins = canvasTexture(256, 256, (c) => { c.fillStyle = '#bbb'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#333'; c.lineWidth = 7; c.filter = 'blur(3px)'; c.beginPath(); c.moveTo(128, 0); c.lineTo(128, 256); for (let y = 10; y < 256; y += 26) { c.moveTo(128, y + 24); c.quadraticCurveTo(70, y + 10, 4, y - 14); c.moveTo(128, y + 24); c.quadraticCurveTo(186, y + 10, 252, y - 14); } c.stroke(); });
  const m = phy({ color: 0x3f8a2c, roughness: 0.5, side: D, bumpMap: veins, bumpScale: 1.6, sheen: 0.4, sheenColor: new THREE.Color(0xb6e08a) });
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -1, 0], [0.05, -0.3, 0.04], [0, 0.45, 0]].map((p) => new THREE.Vector3(...(p as [number, number, number])))), 24, 0.03, 8), std({ color: 0x6f8f45, roughness: 0.7 })));
  g.add(scatter(leafGeo(1, 0.8, 0.12, 0.1, 40), m, 18, (o, i, c) => { const tier = Math.floor(i / 2), side = i % 2, up = tier / 8; o.position.y = mix(-0.55, 0.5, up); o.rotation.set(mix(1.35, 0.35, up), 0, 0); o.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), tier * 1.45 + side * Math.PI + r() * 0.3); o.scale.setScalar(mix(0.85, 0.4, up)); c.setScalar(mix(0.8, 1.25, up)); }));
  return g;
}

/* ---- olive oil ---- */
export function bottle({ lite }: Opts = {}) {
  const g = new THREE.Group();
  const out: P2[] = [[0, -1.5], [0.5, -1.5], [0.565, -1.45], [0.58, -1.2], [0.58, 0.05], [0.54, 0.32], [0.3, 0.62], [0.19, 0.86], [0.175, 1.3], [0.2, 1.33], [0.2, 1.42]];
  const oil: P2[] = [[0, -1.43], [0.47, -1.43], [0.52, -1.36], [0.535, -1.2], [0.535, 0.04], [0.495, 0.29], [0.4, 0.43], [0, 0.43]];
  const glass = phy({ color: 0xeaf5e6, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.7, depthWrite: false, side: D });
  const outline = (p: P2[]) => { const q: THREE.Vector2[] = []; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 8; k++) q.push(new THREE.Vector2(mix(p[i][0], p[i + 1][0], k / 8), mix(p[i][1], p[i + 1][1], k / 8))); q.push(new THREE.Vector2(...p[p.length - 1])); return q; };
  const soft = (p: P2[]) => { let q = outline(p); for (let n = 0; n < 6; n++) q = q.map((v, i) => (i === 0 || i === q.length - 1 ? v : new THREE.Vector2((q[i - 1].x + v.x * 2 + q[i + 1].x) / 4, (q[i - 1].y + v.y * 2 + q[i + 1].y) / 4))); return new THREE.LatheGeometry(q, 96); };
  const liquid = mesh(soft(oil), lite
    ? phy({ color: 0xd59a12, emissive: 0x9a6200, emissiveIntensity: 0.55, roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.93 })
    : phy({ color: 0xffd23e, roughness: 0.02, transmission: 0.82, ior: 1.47, thickness: 0.9, attenuationColor: new THREE.Color(0xf0b010), attenuationDistance: 1.6, emissive: 0xb87a00, emissiveIntensity: 0.55, specularIntensity: 1 }));
  liquid.name = 'liquid';
  const body = mesh(soft(out), glass); body.renderOrder = 3;
  const cork = mesh(new THREE.CylinderGeometry(0.165, 0.15, 0.4, 32), std({ color: 0xb98a5a, roughness: 0.95, bumpMap: grain(128, 230, 2), bumpScale: 2 })); cork.position.y = 1.52;
  const collar = mesh(new THREE.CylinderGeometry(0.207, 0.207, 0.1, 48, 1, true), gold()); collar.position.y = 1.38; const ring = mesh(new THREE.TorusGeometry(0.185, 0.012, 10, 48), gold()); ring.rotation.x = Math.PI / 2; ring.position.y = 0.9;
  // The label carries only the proposed olive-branch emblem, not a product claim.
  const label = mesh(new THREE.CylinderGeometry(0.588, 0.588, 0.82, 64, 1, true, -0.85, 1.7), std({ roughness: 0.75, map: canvasTexture(1024, 512, (c) => {
    c.fillStyle = '#f3ebd9'; c.fillRect(0, 0, 1024, 512); c.strokeStyle = '#a67f35'; c.lineWidth = 5; c.strokeRect(28, 28, 968, 456); c.lineWidth = 2; c.strokeRect(42, 42, 940, 428);
    c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(300, 330); c.bezierCurveTo(430, 300, 560, 220, 730, 180); c.stroke(); c.fillStyle = '#063d2f';
    for (let i = 0; i < 9; i++) { const t = i / 8, x = mix(330, 715, t), y = mix(322, 184, Math.pow(t, 0.95)), s = i % 2 ? 1 : -1; c.save(); c.translate(x, y); c.rotate(-0.35 + s * 0.85); c.beginPath(); c.ellipse(52, 0, 54, 13, 0, 0, 7); c.fill(); c.restore(); }
    c.fillStyle = '#a67f35'; for (const [x, y] of [[430, 330], [560, 285], [640, 252]]) { c.beginPath(); c.ellipse(x, y, 14, 19, 0.3, 0, 7); c.fill(); }
  }, true) })); label.position.y = -0.62;
  g.add(liquid, body, label, cork, collar, ring); return g;
}

/* ---- pomegranate ---- */
function pomSkin(geo: THREE.BufferGeometry) {
  return sculpt(geo, (p, c) => {
    const { x, y, z } = p, an = Math.atan2(z, x), k = 1 + 0.028 * Math.cos(an * 6) * (1 - Math.abs(y)) + fbm(x * 1.6, y * 1.6, z * 1.6) * 0.045; p.set(x * k, y * k * 0.93, z * k);
    const m = fbm(x * 3, y * 3 + 9, z * 3); lerpC(0xb5162a, 0xd9592f, clamp(Math.max(0, y - 0.45) * 0.9 + m * 0.75, 0, 0.8), c).lerp(new THREE.Color(0x5e0712), clamp(-m * 0.9 + (hash(x * 90, y * 90, z * 90) > 0.985 ? 0.35 : 0), 0, 0.7));
  });
}
const skinMat = () => phy({ vertexColors: true, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.3, bumpMap: grain(256, 160, 5), bumpScale: 0.35, side: D });
function crown() {
  const g = new THREE.Group(), m = std({ color: 0xa8402a, roughness: 0.75, side: D }), r = seeded(3);
  const neck = mesh(new THREE.CylinderGeometry(0.2, 0.27, 0.22, 24, 1, true), m); neck.position.y = 0.95; g.add(neck);
  const s = new THREE.Shape(); s.moveTo(-0.115, 0); s.quadraticCurveTo(-0.1, 0.16, 0, 0.3); s.quadraticCurveTo(0.1, 0.16, 0.115, 0);
  const sep = sculpt(new THREE.ShapeGeometry(s, 10), (p) => { p.z = 0.19 + p.y ** 2 * 1.5 - p.x ** 2 * 2.4; }, false);
  g.add(scatter(sep, m, 6, (o, i) => { o.position.y = 1.04; o.rotation.y = (i / 6) * Math.PI * 2; }));
  g.add(scatter(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 4), std({ roughness: 1 }), 44, (o, i, c) => { const q = 0.14 * Math.sqrt(r()), a = r() * 7; o.position.set(Math.cos(a) * q, 1.05, Math.sin(a) * q); o.rotation.set((r() - 0.5) * 0.8, 0, (r() - 0.5) * 0.8); c.set(0xc99a4a); }));
  return g;
}
export const arilGeo = () => sculpt(new THREE.SphereGeometry(1, 16, 12), (p) => { const y = p.y; p.set(p.x * (1 - y * 0.27), y * 1.3, p.z * (1 - y * 0.16)); }, false);
export const arilMat = (lite?: boolean) => (lite ? phy({ roughness: 0.08, clearcoat: 1, emissive: 0x5a0012, emissiveIntensity: 0.6 }) : phy({ roughness: 0.06, clearcoat: 1, transmission: 0.55, thickness: 0.4, ior: 1.38, attenuationColor: new THREE.Color(0xd0002c), attenuationDistance: 0.25, emissive: 0x4a0010, emissiveIntensity: 0.55 }));
export function pomegranate() { const g = new THREE.Group(); g.add(mesh(pomSkin(new THREE.SphereGeometry(1, 80, 60)), skinMat()), crown()); return g; }
export function pomHalf({ lite }: Opts = {}) {
  const g = new THREE.Group(), r = seeded(31);
  const half = mesh(pomSkin(new THREE.SphereGeometry(1, 80, 56, 0, Math.PI)), skinMat()); half.scale.z = -1; g.add(half);
  const pts: THREE.Vector2[] = []; for (let i = 0; i < 120; i++) { const a = (i / 120) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), k = 1 + 0.028 * (1 - Math.abs(y)) + fbm(x * 1.6, y * 1.6, 0) * 0.045; pts.push(new THREE.Vector2(x * k * 0.995, y * k * 0.93)); }
  const pith = mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), std({ color: 0xf2dfae, roughness: 0.85, bumpMap: grain(128, 200, 3), bumpScale: 0.8, side: D })); pith.position.z = 0.003;
  const inner = mesh(new THREE.CircleGeometry(0.86, 64), std({ color: 0xe6c98c, roughness: 0.9 })); inner.position.z = 0.006; inner.scale.y = 0.93; g.add(pith, inner);
  const spots: P2[] = [];
  for (let ring = 0; ring < 6; ring++) { const q = 0.2 + ring * 0.123, n = Math.round((q * 2 * Math.PI) / 0.128); for (let i = 0; i < n; i++) { const a = ((i + (ring % 2) / 2) / n) * Math.PI * 2, sec = ((a / (Math.PI * 2)) * 6 + 0.25) % 1, wall = (Math.min(sec, 1 - sec) * q * Math.PI) / 3; if (wall > 0.045 && Math.sin(a) * q < 0.74) spots.push([a, q]); } }
  const mat = arilMat(true), geo = arilGeo();
  for (const [layer, z] of [[0, 0.03], [1, 0.085]]) g.add(scatter(geo, mat, spots.length, (o, i, c) => { const [a, q] = spots[i]; o.position.set(Math.cos(a) * q + (r() - 0.5) * 0.035, Math.sin(a) * q * 0.93 + (r() - 0.5) * 0.035, z + (r() - 0.5) * 0.03); o.rotation.set((r() - 0.5) * 0.9, (r() - 0.5) * 0.9, a + Math.PI / 2 + (r() - 0.5) * 0.7); o.scale.setScalar(layer && r() < 0.3 ? 0.0001 : 0.078 * (0.85 + r() * 0.3)); lerpC(0xc80024, 0x5b0010, r() * 0.8, c); }));
  g.add(crown()); void lite; return g;
}

/* ---- spices ---- */
export function cinnamon() {
  const g = new THREE.Group(), bark = canvasTexture(256, 512, (c) => { const r = seeded(9); c.fillStyle = '#999'; c.fillRect(0, 0, 256, 512); for (let i = 0; i < 260; i++) { c.strokeStyle = `rgba(${r() > 0.5 ? 40 : 210},${r() > 0.5 ? 40 : 200},60,.25)`; c.lineWidth = 1 + r() * 2; const x = r() * 256; c.beginPath(); c.moveTo(x, r() * 512); c.lineTo(x + (r() - 0.5) * 14, r() * 512); c.stroke(); } });
  const roll = (seed: number) => {
    const geo = new THREE.PlaneGeometry(1, 1, 120, 24), p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i), s = Math.sign(u) || 1, t = Math.abs(u), a = t * Math.PI * 2.7, r = mix(0.21, 0.055, t) * (1 + fbm(v * 3 + seed, t * 3, s) * 0.12); p.setXYZ(i, s * (0.0 + 0.15) - s * 0.02 + Math.sin(a + 0.0) * r * s - s * 0.0, v * 2.3 + fbm(a, seed, s) * 0.02, -Math.cos(a) * r + 0.0); }
    geo.computeVertexNormals(); const thick = new THREE.Group();
    thick.add(mesh(geo, std({ color: 0x7a3a18, roughness: 0.82, side: THREE.FrontSide, bumpMap: bark, bumpScale: 2 })), mesh(geo, std({ color: 0x94552b, roughness: 0.85, side: THREE.BackSide, bumpMap: bark, bumpScale: 1.5 })));
    const inner = mesh(geo, std({ color: 0x6a3014, roughness: 0.9, side: D })); inner.scale.set(0.93, 0.996, 0.9); thick.add(inner); return thick;
  };
  const a = roll(1), b = roll(5), c = roll(8); a.position.set(-0.2, 0, 0); b.position.set(0.25, 0.08, 0.06); b.rotation.set(0.05, 0.9, -0.1); c.position.set(0.02, -0.06, 0.38); c.rotation.set(-0.06, 2, 0.12); g.add(a, b, c); return g;
}
export const anise = () => {
  const g = new THREE.Group(), r = seeded(12);
  const pod = sculpt(new THREE.SphereGeometry(1, 26, 18), (p, c) => { const t = (p.x + 1) / 2, open = p.z > 0 ? Math.exp(-(p.y ** 2) * 22) * Math.sin(Math.PI * t) : 0; lerpC(0x6a3216, 0x2f1407, clamp(open * 1.1 + fbm(p.x * 5, p.y * 5, p.z * 5) * 0.4), c); p.set(0.12 + t * 0.92, p.y * 0.18 * Math.sin(Math.PI * Math.pow(t, 0.75) * 0.96 + 0.08), p.z * 0.2 * (1 - t * 0.4) - open * 0.24 + t * t * 0.16); });
  g.add(scatter(pod, std({ vertexColors: true, roughness: 0.65, side: D }), 8, (o, i) => { o.rotation.z = (i / 8) * Math.PI * 2 + (r() - 0.5) * 0.12; o.scale.setScalar(0.88 + r() * 0.22); }));
  g.add(scatter(new THREE.SphereGeometry(1, 16, 12), phy({ roughness: 0.12, clearcoat: 1 }), 8, (o, i, c) => { const a = (i / 8) * Math.PI * 2; o.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.1); o.rotation.z = a; o.scale.set(0.13, 0.075, 0.075); c.set(0xa5652a); }));
  const hub = mesh(new THREE.SphereGeometry(0.13, 14, 10), std({ color: 0x4a200c, roughness: 0.8 })); hub.scale.z = 0.7; g.add(hub); return g;
};
export const cardamomGeo = () => sculpt(new THREE.SphereGeometry(1, 48, 28), (p, c) => { const a = Math.atan2(p.z, p.x), t = p.y, k = (0.44 + 0.05 * Math.cos(a * 3)) * (1 + 0.035 * Math.cos(a * 24)) * Math.pow(Math.max(0, 1 - t * t), 0.08); p.set(p.x * k, t * (1 + 0.02), p.z * k); lerpC(0xa9b36a, 0xd8d3a0, clamp(0.4 + Math.cos(a * 24) * 0.4 + Math.abs(t) * 0.35), c); });
export const cardamomMat = () => std({ vertexColors: true, roughness: 0.75 });
export const threadGeo = () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-1, 0, 0], [-0.35, 0.35, 0.12], [0.35, 0.1, -0.16], [0.8, 0.5, 0.05], [1, 0.62, 0.15]].map((p) => new THREE.Vector3(...(p as [number, number, number])))), 14, 0.036, 5);
export const threadMat = () => std({ roughness: 0.55, emissive: 0x3a0500, emissiveIntensity: 0.6 });
export function saffron() {
  const g = new THREE.Group(), r = seeded(17);
  g.add(scatter(threadGeo(), threadMat(), 210, (o, i, c) => { const q = Math.cbrt(r()), a = r() * 7, b = Math.acos(2 * r() - 1); o.position.set(Math.sin(b) * Math.cos(a) * q * 0.85, Math.cos(b) * q * 0.34, Math.sin(b) * Math.sin(a) * q * 0.85); o.rotation.set((r() - 0.5) * 1.6, r() * 7, (r() - 0.5) * 1.6); o.scale.setScalar(0.22 + r() * 0.13); lerpC(0xb81408, 0xec6410, r() ** 4, c); })); return g;
}
export function spiceBowl({ lite }: Opts = {}, color = 0xe8940a, dark = 0xb75e02) {
  const g = new THREE.Group(), r = seeded(41);
  g.add(mesh(lathe([[0, 0.03], [0.34, 0.03], [0.38, 0], [0.43, 0.02], [0.43, 0.08], [0.75, 0.26], [0.95, 0.54], [1.0, 0.74], [1.03, 0.77], [0.99, 0.78], [0.94, 0.72], [0.86, 0.5], [0.6, 0.24], [0, 0.18]], 90, 110), phy({ color: 0xf1e9da, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2, side: D })));
  const rim = mesh(new THREE.TorusGeometry(1.012, 0.014, 10, 120), gold()); rim.rotation.x = Math.PI / 2; rim.position.y = 0.777; g.add(rim);
  const height = (q: number, a: number) => { const t = q / 0.965; return 0.68 + 0.62 * Math.pow(Math.max(0, 1 - t), 1.12) - 0.05 * Math.exp(-t * t * 60) + fbm(Math.cos(a) * q * 2.2, 2, Math.sin(a) * q * 2.2) * 0.1 * (1 - t * t) + fbm(Math.cos(a) * q * 11, 5, Math.sin(a) * q * 11) * 0.022; };
  g.add(mesh(sculpt(new THREE.RingGeometry(0.0001, 0.965, 100, lite ? 44 : 80), (p, c) => { const { x, y } = p, q = Math.hypot(x, y); p.set(x, height(q, Math.atan2(y, x)), -y); lerpC(color, dark, clamp(0.35 + fbm(x * 6, 3, y * 6) * 0.9), c); }), std({ vertexColors: true, roughness: 1, envMapIntensity: 0.5, bumpMap: grain(256, 220, 5), bumpScale: 1.6 })));
  g.add(scatter(new THREE.IcosahedronGeometry(0.011, 0), std({ roughness: 1, envMapIntensity: 0.5 }), lite ? 900 : 3000, (o, i, c) => { const q = 0.955 * Math.sqrt(r()), a = r() * 7; o.position.set(Math.cos(a) * q, height(q, -a) + 0.004, Math.sin(a) * q); o.scale.setScalar(0.5 + r() * 1.1); lerpC(color, dark, r(), c); }));
  g.children.forEach((m) => { m.position.y -= 0.55; }); return g;
}

/* ---- nuts, dates, sweets, tea ---- */
export function pistachio() {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(1, 30, 22, 0, Math.PI); geo.scale(0.66, 1, 0.62);
  const m = std({ color: 0xe0c496, roughness: 0.5, side: D, bumpMap: grain(128, 120, 2), bumpScale: 0.3 });
  for (const s of [1, -1]) { const h = mesh(geo, m), hinge = new THREE.Group(); h.rotation.y = s < 0 ? Math.PI : 0; h.position.y = 0.92; hinge.position.y = -0.92; hinge.rotation.x = s * 0.2; hinge.add(h); g.add(hinge); }
  const k = mesh(sculpt(new THREE.SphereGeometry(1, 30, 22), (p, c) => { const w = 1 + fbm(p.x * 3, p.y * 3, p.z * 3) * 0.12; lerpC(0x9ab43c, 0x7a3f52, clamp(fbm(p.x * 2.4, p.y * 2, p.z * 2.4) * 1.5), c); p.set(p.x * 0.5 * w, p.y * 0.84, p.z * 0.52 * w); }), std({ vertexColors: true, roughness: 0.6 })); g.add(k); g.rotation.set(0, Math.PI / 2, 0); const w = new THREE.Group(); w.add(g); return w;
}
export function date() {
  const g = new THREE.Group();
  g.add(mesh(sculpt(new THREE.SphereGeometry(1, 72, 60), (p, c) => { const a = Math.atan2(p.z, p.x), w = 1 + fbm(Math.cos(a) * 3.2, p.y * 1.3, Math.sin(a) * 3.2) * 0.2 - Math.abs(noiseLine(a * 5 + p.y * 1.5)) * 0.05; lerpC(0x7a3a16, 0x2c1008, clamp(0.45 + fbm(p.x * 3, p.y * 2, p.z * 3) * 1.1), c); p.set(p.x * 0.5 * w, p.y, p.z * 0.5 * w); }), phy({ vertexColors: true, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.35 })));
  const cap = mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.08, 14), std({ color: 0xc9a56a, roughness: 0.9 })); cap.position.y = 1; g.add(cap); return g;
}
const noiseLine = (v: number) => Math.sin(v) * Math.sin(v * 0.7 + 1);
export function baklava({ lite }: Opts = {}) {
  const g = new THREE.Group(), r = seeded(77);
  const piece = (px: number, pz: number, ry: number) => {
    const b = new THREE.Group(), N = 15;
    for (let i = 0; i < N; i++) {
      const fill = i > 5 && i < 9, y = i * 0.052, s = new THREE.BoxGeometry(1.1, fill ? 0.056 : 0.03, 1.1, 14, 1, 14);
      b.add(mesh(sculpt(s, (p, c) => { const e = Math.max(Math.abs(p.x), Math.abs(p.z)) / 0.55; p.y += y + fbm(p.x * 4 + i * 3, i, p.z * 4) * 0.022; p.x *= 1 + fbm(i * 9, p.z * 5, 1) * 0.035; p.z *= 1 + fbm(p.x * 5, i * 7, 4) * 0.035; if (fill) lerpC(0x7f9130, 0x55651c, clamp(0.5 + fbm(p.x * 14, i, p.z * 14)), c); else lerpC(0xe7a94a, 0xa65a14, clamp((i / N) * 0.7 + fbm(p.x * 5, i * 2, p.z * 5) * 0.8 + (e > 0.95 ? 0.08 : 0)), c); }), phy({ vertexColors: true, roughness: fill ? 0.8 : 0.26, clearcoat: fill ? 0 : 0.8, clearcoatRoughness: 0.2 })));
    }
    b.add(scatter(new THREE.IcosahedronGeometry(0.03, 0), std({ roughness: 0.8 }), lite ? 140 : 260, (o, i, c) => { const q = 0.36 * Math.sqrt(r()), a = r() * 7; o.position.set(Math.cos(a) * q, N * 0.052 + 0.012 + (1 - q / 0.36) * 0.06 * r(), Math.sin(a) * q); o.rotation.set(r() * 6, r() * 6, 0); o.scale.setScalar(0.5 + r() * 0.9); lerpC(0x8fae32, 0x546c1a, r(), c); }));
    b.position.set(px, -0.4, pz); b.rotation.y = ry; return b;
  };
  g.add(piece(-0.62, 0.1, 0.1), piece(0.62, 0.05, -0.12)); const top = piece(0, -0.02, 0.62); top.position.y = 0.44; g.add(top); return g;
}
export function tea({ lite }: Opts = {}) {
  const g = new THREE.Group();
  const outer: P2[] = [[0, 0], [0.25, 0], [0.3, 0.04], [0.33, 0.2], [0.27, 0.48], [0.25, 0.62], [0.3, 0.86], [0.36, 1.04]];
  const glass = mesh(new THREE.LatheGeometry(spline(outer, 60), 80), phy({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.2, clearcoat: 1, envMapIntensity: 1.8, side: D, depthWrite: false })); glass.renderOrder = 3;
  const brew = mesh(new THREE.LatheGeometry([...spline([[0, 0.06], [0.255, 0.075], [0.31, 0.2], [0.253, 0.48], [0.233, 0.62], [0.282, 0.86], [0.294, 0.9]], 60), new THREE.Vector2(0, 0.895)], 80), lite ? phy({ color: 0xa62c06, emissive: 0x8a2202, emissiveIntensity: 0.6, roughness: 0.05, clearcoat: 1 }) : phy({ color: 0xff7a2a, transmission: 1, thickness: 0.6, ior: 1.34, attenuationColor: new THREE.Color(0xb32a02), attenuationDistance: 0.32, roughness: 0.02, emissive: 0x5a1400, emissiveIntensity: 0.5 }));
  const saucer = mesh(lathe([[0, 0], [0.34, 0], [0.5, 0.05], [0.74, 0.13], [0.78, 0.15], [0.76, 0.165], [0.5, 0.085], [0.3, 0.04], [0, 0.04]], 90), phy({ color: 0xf7efe2, roughness: 0.18, clearcoat: 1, side: D }));
  const ring = (r: number, y: number) => { const t = mesh(new THREE.TorusGeometry(r, 0.011, 10, 90), gold()); t.rotation.x = Math.PI / 2; t.position.y = y; return t; };
  glass.position.y = brew.position.y = 0.045; g.add(saucer, brew, glass, ring(0.775, 0.155), ring(0.353, 1.085));
  g.add(scatter(new THREE.BoxGeometry(0.13, 0.13, 0.13), std({ color: 0xfffaf0, roughness: 0.85 }), 2, (o, i) => { o.position.set(0.5 + i * 0.03, 0.17, 0.12 - i * 0.2); o.rotation.set(0.1, i * 0.8, 0.1); }));
  g.children.forEach((c) => { c.position.y -= 0.55; }); g.children.forEach((c) => c.scale.multiplyScalar(1)); const w = new THREE.Group(); g.scale.setScalar(1.5); w.add(g); return w;
}

/* ---- fresh ---- */
export function lemon() {
  const g = new THREE.Group(), rind = grain(256, 230, 6);
  const skin = (geo: THREE.BufferGeometry) => sculpt(geo, (p) => { const t = Math.abs(p.y); p.y = p.y * 1.14 + Math.sign(p.y) * Math.pow(Math.max(0, t - 0.86) / 0.14, 2) * 0.16; p.x *= 0.95; p.z *= 0.95; }, false);
  const m = phy({ color: 0xf2c40f, roughness: 0.42, clearcoat: 0.35, bumpMap: rind, bumpScale: 1.1, side: D });
  const whole = mesh(skin(new THREE.SphereGeometry(0.72, 56, 44)), m); whole.position.set(-0.52, 0.1, -0.35); whole.rotation.z = 1.1; g.add(whole);
  const half = new THREE.Group(), dome = mesh(new THREE.SphereGeometry(0.72, 56, 30, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m); dome.scale.y = 1.12; half.add(dome);
  const cut = mesh(new THREE.CircleGeometry(0.715, 72), phy({ roughness: 0.18, clearcoat: 0.9, map: canvasTexture(512, 512, (c) => { c.translate(256, 256); const disc = (q: number, s: string) => { c.fillStyle = s; c.beginPath(); c.arc(0, 0, q, 0, 7); c.fill(); }; disc(256, '#f0bf10'); disc(240, '#fbf3cf'); const r = seeded(6); for (let i = 0; i < 10; i++) { c.save(); c.rotate((i / 10) * Math.PI * 2); const gr = c.createRadialGradient(0, 0, 20, 0, 0, 215); gr.addColorStop(0, '#fbe98a'); gr.addColorStop(1, '#f3cf38'); c.fillStyle = gr; c.beginPath(); c.moveTo(18, 0); c.lineTo(196, -52); c.quadraticCurveTo(222, 0, 196, 52); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,230,.5)'; for (let k = 0; k < 26; k++) { const x = 40 + r() * 140, y = (r() - 0.5) * x * 0.42; c.lineWidth = 1 + r() * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 16, y * 1.12); c.stroke(); } c.restore(); } disc(12, '#fbf3cf'); }, true) })); cut.rotation.x = -Math.PI / 2; half.add(cut);
  half.rotation.set(1.15, 0, -0.35); half.position.set(0.55, -0.12, 0.3); g.add(half); return g;
}
export function tomato() {
  const g = new THREE.Group();
  g.add(mesh(sculpt(new THREE.SphereGeometry(1, 72, 52), (p, c) => { const a = Math.atan2(p.z, p.x), top = Math.max(0, p.y - 0.55); lerpC(0xc9180e, 0xe2551a, clamp(top * 1.2 + fbm(p.x * 2, p.y * 2, p.z * 2) * 0.3), c); const k = 1 + 0.03 * Math.cos(a * 5) * (0.3 + top); p.set(p.x * k, p.y * 0.84 - top * top * 0.9, p.z * k); }), phy({ vertexColors: true, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 })));
  g.add(scatter(leafGeo(0.55, 0.17, -0.12), std({ color: 0x4f7a2c, roughness: 0.7, side: D }), 6, (o, i) => { o.position.y = 0.68; o.rotation.set(1.45, 0, 0); o.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), (i / 6) * Math.PI * 2); }));
  const st = mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.28, 10), std({ color: 0x5b7f33, roughness: 0.8 })); st.position.y = 0.8; st.rotation.z = 0.2; g.add(st); return g;
}
export function olivesGroup() { const g = new THREE.Group(), r = seeded(14), P = [[-0.55, 0.1, 0], [0.5, 0.25, 0.1], [0, -0.45, 0.35], [0.05, 0.55, -0.3], [-0.45, -0.55, -0.2], [0.6, -0.4, -0.1]]; g.add(scatter(oliveGeo(), oliveMat(), 6, (o, i, c) => { o.position.set(P[i][0], P[i][1], P[i][2]); o.rotation.set(r() * 3, r() * 3, r() * 3); o.scale.setScalar(0.34); lerpC(i % 2 ? 0x2a1c28 : 0x8a9634, 0x5a6420, r() * 0.3, c); })); return g; }
export function linen() {
  const weave = canvasTexture(128, 128, (c) => { c.fillStyle = '#888'; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 32; i++) { c.fillStyle = i % 2 ? '#bbb' : '#555'; c.fillRect(i * 4, 0, 2, 128); c.fillRect(0, i * 4, 128, 2); } }); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(30, 12);
  const g = new THREE.Group(); g.add(mesh(sculpt(new THREE.PlaneGeometry(6, 1.7, 160, 40), (p) => { const { x, y } = p; p.z = Math.sin(x * 1.3 + y * 0.8) * 0.34 + Math.sin(x * 3.1 - y * 2.2) * 0.12 + fbm(x * 0.9, y * 0.9, 1) * 0.22; p.y = y * (0.82 + 0.18 * Math.sin(x * 1.1)) + Math.sin(x * 0.75) * 0.42; }, false), std({ color: 0xe6d8bd, roughness: 0.95, side: D, bumpMap: weave, bumpScale: 1.2 }))); return g;
}
export function coffeePot() {
  const g = new THREE.Group(), m = std({ color: 0xc6a15b, metalness: 1, roughness: 0.24 });
  g.add(mesh(lathe([[0, -1], [0.42, -1], [0.46, -0.94], [0.3, -0.84], [0.62, -0.42], [0.6, -0.08], [0.3, 0.24], [0.24, 0.42], [0.34, 0.58], [0.3, 0.62], [0.12, 0.84], [0.05, 0.9], [0.08, 0.98], [0.02, 1.1], [0, 1.12]], 90, 120), m));
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.5, -0.2, 0], [0.78, 0.1, 0], [0.8, 0.45, 0], [1.12, 0.66, 0]].map((p) => new THREE.Vector3(...(p as [number, number, number])))), 40, 0.075, 14), m), mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.28, 0.46, 0], [-0.8, 0.5, 0], [-0.95, 0.05, 0], [-0.58, -0.4, 0]].map((p) => new THREE.Vector3(...(p as [number, number, number])))), 40, 0.05, 12), m)); return g;
}

export const MODELS = { bottle, pomegranate, pomHalf, oliveBranch, mint, cinnamon, anise, saffron, spiceBowl, pistachio, date, baklava, tea, lemon, tomato, olives: olivesGroup, coffeePot, linen, cardamom: () => { const g = new THREE.Group(), geo = cardamomGeo(), m = cardamomMat(), r = seeded(8); g.add(scatter(geo, m, 5, (o, i) => { o.position.set((i - 2) * 0.42, (r() - 0.5) * 0.7, (r() - 0.5) * 0.6); o.rotation.set(r() * 3, r() * 3, r() * 3); o.scale.setScalar(0.42); })); return g; } };
export type ModelName = keyof typeof MODELS;
export const make = (name: ModelName, o: Opts = {}) => (MODELS[name] as (o?: Opts) => THREE.Group)(o);
