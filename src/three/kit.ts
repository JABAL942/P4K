import * as THREE from 'three';

/** Deterministic random numbers, so the scene looks the same on every visit. */
export function seeded(seed = 7) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const hash = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x: number, y: number, z: number) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k);
  const c = (a: number, b: number, d: number) => hash(i + a, j + b, k + d);
  return mix(mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v), mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}
export const fbm = (x: number, y: number, z: number) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15;
export type P2 = [number, number];
export const spline = (pts: P2[], n = 70) => new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(n);
export const lathe = (pts: P2[], seg = 72, n = 70) => new THREE.LatheGeometry(spline(pts, n), seg);

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, color = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; if (color) t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function grain(size = 256, spread = 200, repeat = 4) {
  const rand = seeded(11);
  const t = canvasTexture(size, size, (g) => {
    const d = g.createImageData(size, size);
    for (let i = 0; i < d.data.length; i += 4) { const v = 150 + (rand() - 0.5) * spread; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); return t;
}
/** Moves every vertex of a geometry and optionally colours it. */
export function sculpt(geo: THREE.BufferGeometry, fn: (p: THREE.Vector3, c: THREE.Color) => void, colored = true) {
  const pos = geo.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3(), c = new THREE.Color(), col: number[] = [];
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); c.set(0xffffff); fn(v, c); pos.setXYZ(i, v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
  if (colored) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals(); return geo;
}
export function scatter(geo: THREE.BufferGeometry, mat: THREE.Material, n: number, place: (o: THREE.Object3D, i: number, c: THREE.Color) => void) {
  const m = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); c.set(0xffffff); place(o, i, c); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c); }
  return m;
}
export function dispose(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh; m.geometry?.dispose();
    for (const mat of ([] as THREE.Material[]).concat(m.material ?? [])) { for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose(); mat.dispose(); }
    (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).dispose();
  });
}
