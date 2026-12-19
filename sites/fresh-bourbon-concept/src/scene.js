// 3D hero bottle: glass decanter, amber liquid, wood stopper, gold dust.
// Bundled to assets/scene.js (IIFE) with esbuild so the site opens from file://.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const canvas = document.getElementById('gl');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
// Opaque backdrop matching the CSS gradient, so glass transmission refracts warm oak tones
function backdrop() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 640;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(720, 70, 0, 720, 70, 900);
  r.addColorStop(0, '#2a1a0d');
  r.addColorStop(0.55, '#0c0906');
  r.addColorStop(1, '#0a0705');
  g.fillStyle = r; g.fillRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
scene.background = backdrop();
const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0.2, 9.5);

// Warm studio reflections
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new RoomEnvironment();
scene.environment = pmrem.fromScene(envScene, 0.04).texture;
scene.environmentIntensity = 0.55;

const key = new THREE.DirectionalLight(0xffd7a0, 2.6);
key.position.set(3, 4, 5);
scene.add(key);
const rim = new THREE.PointLight(0xff9a3c, 40, 20);
rim.position.set(-3.5, 1.5, -2.5);
scene.add(rim);
const rim2 = new THREE.PointLight(0xffc27a, 24, 20);
rim2.position.set(3.5, -1, -2);
scene.add(rim2);
scene.add(new THREE.AmbientLight(0x3a2614, 0.6));

// ---------- Bottle ----------
const bottle = new THREE.Group();
const pivot = new THREE.Group(); // pivot centred on the bottle
pivot.add(bottle);
scene.add(pivot);
bottle.position.y = -1.75;

function lathe(points, segments = 128) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments);
}

// Squat, heavy decanter profile (radius, height)
const outer = [
  [0.0, 0.0], [0.70, 0.0], [0.80, 0.03], [0.84, 0.10], [0.85, 0.25],
  [0.85, 1.55], [0.83, 1.72], [0.76, 1.88], [0.62, 2.02], [0.44, 2.12],
  [0.31, 2.20], [0.27, 2.30], [0.26, 2.75], [0.30, 2.80], [0.30, 2.90], [0.0, 2.90],
];
const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  metalness: 0,
  roughness: 0.04,
  transmission: 1,
  thickness: 0.35,
  ior: 1.5,
  envMapIntensity: 1.4,
  clearcoat: 1,
  clearcoatRoughness: 0.03,
  attenuationColor: new THREE.Color(0xfff4e0),
  attenuationDistance: 3,
  specularIntensity: 1,
});
const glass = new THREE.Mesh(lathe(outer), glassMat);
bottle.add(glass);

// Thick glass base (slightly frosted punt)
const base = new THREE.Mesh(
  new THREE.CylinderGeometry(0.82, 0.8, 0.12, 96),
  new THREE.MeshPhysicalMaterial({ color: 0xfff1dc, roughness: 0.08, transmission: 1, thickness: 0.6, ior: 1.5 })
);
base.position.y = 0.07;
bottle.add(base);

// Amber liquid (scaled on Y to animate the pour)
const liquidProfile = [
  [0.0, 0.0], [0.78, 0.0], [0.79, 0.05], [0.79, 1.42], [0.75, 1.56], [0.66, 1.66], [0.0, 1.66],
];
// Opaque (non-transmissive) so it is captured in the glass's transmission pass and glows through it
const liquidMat = new THREE.MeshPhysicalMaterial({
  color: 0x8a3c0c,
  metalness: 0,
  roughness: 0.22,
  emissive: new THREE.Color(0x6b2a06),
  emissiveIntensity: 0.5,
  clearcoat: 0.4,
});
const liquid = new THREE.Mesh(lathe(liquidProfile), liquidMat);
liquid.position.y = 0.13;
liquid.scale.y = 0.001;
bottle.add(liquid);
const glow = new THREE.PointLight(0xff9a40, 6, 3.5);
glow.position.set(0, 0.9, 1.4);
bottle.add(glow);

// Label (canvas texture, wraps the front of the body)
function makeLabel() {
  const c = document.createElement('canvas');
  c.width = 1400; c.height = 660;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, '#f4ead7');
  grad.addColorStop(1, '#e7d7b9');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  // paper grain
  const img = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 14;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const gold = '#9a6a24';
  g.strokeStyle = gold;
  g.lineWidth = 6; g.strokeRect(40, 40, c.width - 80, c.height - 80);
  g.lineWidth = 2; g.strokeRect(62, 62, c.width - 124, c.height - 124);
  g.fillStyle = '#2a1a0c';
  g.textAlign = 'center';
  g.font = '500 44px "Manrope", sans-serif';
  g.letterSpacing = '18px';
  g.fillText('LEXINGTON · KENTUCKY', c.width / 2, 140);
  g.font = 'italic 300 210px "Cormorant Garamond", serif';
  g.letterSpacing = '0px';
  g.fillStyle = '#1c1108';
  g.fillText('Fresh', c.width / 2, 350);
  g.font = '500 70px "Cormorant Garamond", serif';
  g.letterSpacing = '30px';
  g.fillStyle = gold;
  g.fillText('BOURBON', c.width / 2, 448);
  g.beginPath(); g.moveTo(c.width / 2 - 160, 495); g.lineTo(c.width / 2 + 160, 495);
  g.lineWidth = 2; g.stroke();
  g.font = '500 36px "Manrope", sans-serif';
  g.letterSpacing = '14px';
  g.fillStyle = '#3b2814';
  g.fillText('EST. 2017', c.width / 2, 565);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const labelArc = Math.PI * 0.95;
const label = new THREE.Mesh(
  new THREE.CylinderGeometry(0.862, 0.862, 0.78, 96, 1, true, -labelArc / 2, labelArc),
  new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, side: THREE.FrontSide })
);
label.position.y = 0.72;
bottle.add(label);

// Wood stopper + gold collar
const wood = new THREE.MeshStandardMaterial({ color: 0x5a341a, roughness: 0.55, metalness: 0.05 });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a04e, roughness: 0.22, metalness: 1 });
const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.16, 64), goldMat);
collar.position.y = 2.86;
bottle.add(collar);
const stopper = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.40, 0.42, 64), wood);
stopper.position.y = 3.14;
bottle.add(stopper);
const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.05, 64), goldMat);
cap.position.y = 3.37;
bottle.add(cap);

// Halo behind the bottle
function haloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  r.addColorStop(0, 'rgba(255,170,80,0.55)');
  r.addColorStop(0.35, 'rgba(200,110,40,0.18)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
halo.scale.set(7.5, 7.5, 1);
halo.position.set(0, 0, -2.5);
pivot.add(halo);

// ---------- Gold dust ----------
const DUST = 900;
const dustGeo = new THREE.BufferGeometry();
const pos = new Float32Array(DUST * 3);
const seed = new Float32Array(DUST);
for (let i = 0; i < DUST; i++) {
  pos[i * 3] = (Math.random() - 0.5) * 16;
  pos[i * 3 + 1] = (Math.random() - 0.5) * 10;
  pos[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1;
  seed[i] = Math.random();
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
dustGeo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
const dustMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uPixel: { value: renderer.getPixelRatio() }, uOpacity: { value: 1 } },
  vertexShader: /* glsl */`
    attribute float seed;
    uniform float uTime; uniform float uPixel;
    varying float vSeed;
    void main(){
      vec3 p = position;
      p.y += mod(uTime * (0.05 + seed * 0.12) + seed * 10.0, 10.0) - 5.0;
      p.x += sin(uTime * 0.3 + seed * 20.0) * 0.25;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = (6.0 + seed * 16.0) * uPixel / -mv.z;
      vSeed = seed;
    }`,
  fragmentShader: /* glsl */`
    uniform float uTime; uniform float uOpacity;
    varying float vSeed;
    void main(){
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.0, d);
      float tw = 0.55 + 0.45 * sin(uTime * (1.0 + vSeed * 3.0) + vSeed * 40.0);
      gl_FragColor = vec4(1.0, 0.72, 0.38, a * tw * 0.75 * uOpacity);
    }`,
});
scene.add(new THREE.Points(dustGeo, dustMat));

// ---------- Shared state driven by GSAP (main.js) ----------
const state = window.__bottle = {
  x: 1.35, y: 0, z: 0, rotY: 0, scale: 1, fill: 0, opacity: 1, spin: 1,
};

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (e) => {
  pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
});

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  // keep the bottle framed on narrow screens
  camera.position.z = w < 760 ? 15 : 9.5;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// Label waits for webfonts so the canvas text uses them
document.fonts.ready.then(() => {
  label.material.map = makeLabel();
  label.material.needsUpdate = true;
});

const timer = new THREE.Timer();
let spinAngle = 0;
function tick() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  const t = timer.getElapsed();
  pointer.x += (pointer.tx - pointer.x) * 0.05;
  pointer.y += (pointer.ty - pointer.y) * 0.05;

  if (!reduceMotion) spinAngle += dt * 0.18 * state.spin;
  const narrow = window.innerWidth < 760;
  pivot.position.set(narrow ? 0 : state.x, state.y + (reduceMotion ? 0 : Math.sin(t * 0.8) * 0.06) + (narrow ? 1.3 : 0), state.z);
  pivot.rotation.y = spinAngle + state.rotY + pointer.x * 0.35;
  pivot.rotation.x = pointer.y * 0.08;
  pivot.rotation.z = Math.sin(t * 0.5) * 0.02;
  pivot.scale.setScalar(state.scale);

  liquid.scale.y = Math.max(0.001, state.fill);
  // liquid surface wobble
  liquid.rotation.z = Math.sin(t * 1.4) * 0.008;

  dustMat.uniforms.uTime.value = t;
  // On phones the bottle sits behind the copy once you leave the hero, so keep it subtle there
  const dim = narrow && window.scrollY > window.innerHeight * 0.6 ? 0.22 : 1;
  canvas.style.opacity = state.opacity * dim;

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();
window.dispatchEvent(new Event('scene:ready'));
