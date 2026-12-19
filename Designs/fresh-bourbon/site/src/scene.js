// 3D hero bottle: glass decanter, amber liquid, wood stopper, gold dust.
// Bundled to assets/scene.js (IIFE) with esbuild so the site opens from file://.
import * as THREE from 'three';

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

// Studio reflections: a dark room with three warm softboxes, like a product photo shoot.
// Gives the glass crisp vertical highlights instead of a grey sheen.
const pmrem = new THREE.PMREMGenerator(renderer);
function studioEnv() {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x050302);
  const box = (w, h, color, intensity, pos, rotY) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos); m.rotation.y = rotY; m.lookAt(0, pos[1] * 0.5, 0);
    env.add(m);
  };
  box(2.2, 9, 0xffe2b8, 6, [-6, 1, 3], 0);    // tall key strip, front-left
  box(1.4, 9, 0xffb46a, 4, [6, 0.5, 1], 0);    // warm strip, right
  box(6, 2.5, 0xfff0dc, 3, [0, 7, 2], 0);      // top softbox
  box(5, 5, 0xff8a30, 2.2, [0, 1, -7], 0);     // back glow
  return pmrem.fromScene(env, 0.02).texture;
}
scene.environment = studioEnv();
scene.environmentIntensity = 1;

const key = new THREE.DirectionalLight(0xffe0b0, 2.2);
key.position.set(-4, 4, 5);
scene.add(key);
const rim = new THREE.PointLight(0xff9a3c, 14, 20);
rim.position.set(-3.5, 1.5, -2.5);
scene.add(rim);
const rim2 = new THREE.PointLight(0xffc27a, 9, 20);
rim2.position.set(3.5, -1, -2);
scene.add(rim2);
scene.add(new THREE.AmbientLight(0x3a2614, 0.5));

// ---------- Bottle ----------
const bottle = new THREE.Group();
const pivot = new THREE.Group(); // pivot centred on the bottle
pivot.add(bottle);
scene.add(pivot);
bottle.position.y = -1.75;

function lathe(points, segments = 160) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments);
}
function radialTexture(stops, size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => r.addColorStop(o, col));
  g.fillStyle = r; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Heavy decanter profile (radius, height)
const outer = [
  [0.0, 0.0], [0.70, 0.0], [0.80, 0.03], [0.84, 0.10], [0.85, 0.25],
  [0.85, 1.55], [0.83, 1.72], [0.76, 1.88], [0.62, 2.02], [0.44, 2.12],
  [0.31, 2.20], [0.27, 2.30], [0.26, 2.75], [0.30, 2.80], [0.30, 2.90], [0.0, 2.90],
];
// Glass = reflections only, added on top of what is behind it (clear, never grey).
// Inner back faces give the wall thickness / double reflections real glass has.
const glassShell = new THREE.MeshPhysicalMaterial({
  color: 0x000000, metalness: 0, roughness: 0.03,
  clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.25, specularIntensity: 0.8,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
});
const glassInner = glassShell.clone();
glassInner.side = THREE.BackSide;
glassInner.envMapIntensity = 0.45;
const glassGeo = lathe(outer);
const glass = new THREE.Mesh(glassGeo, glassShell);
glass.renderOrder = 3;
const glassBack = new THREE.Mesh(glassGeo, glassInner);
glassBack.scale.set(0.965, 1, 0.965);
glassBack.renderOrder = 2;
bottle.add(glassBack, glass);

// Thick glass base: faint warm edge so it reads as solid glass
const base = new THREE.Mesh(
  new THREE.CylinderGeometry(0.83, 0.8, 0.13, 128),
  new THREE.MeshPhysicalMaterial({ color: 0x2a1406, roughness: 0.05, clearcoat: 1, envMapIntensity: 2, transparent: true, opacity: 0.55, depthWrite: false })
);
base.position.y = 0.075;
bottle.add(base);

// Amber bourbon: real transmission + absorption, lit from behind by the backlight below
const liquidProfile = [
  [0.0, 0.0], [0.80, 0.0], [0.81, 0.05], [0.81, 1.42], [0.77, 1.56], [0.68, 1.66], [0.0, 1.66],
];
const liquidMat = new THREE.MeshPhysicalMaterial({
  color: 0xffd2a0,
  metalness: 0,
  roughness: 0.03,
  transmission: 1,
  thickness: 1.5,
  ior: 1.34,
  attenuationColor: new THREE.Color(0xb5500f),
  attenuationDistance: 0.85,
  specularIntensity: 0.7,
  envMapIntensity: 1.2,
  emissive: new THREE.Color(0x2a0b00),
  emissiveIntensity: 0.6,
});
const liquid = new THREE.Mesh(lathe(liquidProfile), liquidMat);
liquid.position.y = 0.14;
liquid.scale.y = 0.001;
bottle.add(liquid);

// Label: flat-reading front label, like a studio product shot
function makeLabel() {
  const c = document.createElement('canvas');
  c.width = 1400; c.height = 700;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, c.width, 0);
  grad.addColorStop(0, '#e9dcc4');
  grad.addColorStop(0.5, '#f6eee0');
  grad.addColorStop(1, '#e9dcc4');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  // paper grain
  const img = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 10;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const gold = '#a8782f';
  g.strokeStyle = gold;
  g.lineWidth = 3; g.strokeRect(56, 56, c.width - 112, c.height - 112);
  g.lineWidth = 1.5; g.strokeRect(74, 74, c.width - 148, c.height - 148);
  g.textAlign = 'center';
  g.fillStyle = '#2b1d10';
  g.font = '500 50px "Manrope", sans-serif';
  g.letterSpacing = '14px';
  g.fillText('LEXINGTON, KY', c.width / 2, 210);
  g.font = 'italic 400 230px "Cormorant Garamond", serif';
  g.letterSpacing = '0px';
  g.fillStyle = '#6e4a1c';
  g.fillText('Fresh', c.width / 2, 430);
  g.font = '500 82px "Cormorant Garamond", serif';
  g.letterSpacing = '22px';
  g.fillStyle = gold;
  g.fillText('BOURBON', c.width / 2, 545);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const labelArc = Math.PI * 0.62;
const label = new THREE.Mesh(
  new THREE.CylinderGeometry(0.858, 0.858, 0.86, 128, 1, true, -labelArc / 2, labelArc),
  new THREE.MeshPhysicalMaterial({ roughness: 0.62, metalness: 0, sheen: 0.3, sheenColor: new THREE.Color(0xfff2dc), envMapIntensity: 0.6 })
);
label.position.y = 0.76;
bottle.add(label);

// Stopper: leather-brown top, polished gold rims
const wood = new THREE.MeshPhysicalMaterial({ color: 0x6e3b1e, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.8 });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xe0ad5a, roughness: 0.16, metalness: 1, envMapIntensity: 1.6 });
const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 96), goldMat);
collar.position.y = 2.88;
bottle.add(collar);
const stopper = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.36, 0.44, 96), wood);
stopper.position.y = 3.2;
bottle.add(stopper);
const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 96), goldMat);
cap.position.y = 3.44;
bottle.add(cap);

// ---------- Light behind and below the bottle (follows position, not rotation) ----------
const follow = new THREE.Group();
scene.add(follow);
// Backlight: additive but opaque-listed, so the bourbon's transmission pass "sees" it and glows amber
const backlight = new THREE.Mesh(
  new THREE.PlaneGeometry(6.5, 7.5),
  new THREE.MeshBasicMaterial({
    map: radialTexture([[0, 'rgba(255,170,90,0.85)'], [0.25, 'rgba(200,100,32,0.5)'], [0.6, 'rgba(70,30,8,0.15)'], [1, 'rgba(0,0,0,0)']]),
    blending: THREE.AdditiveBlending, depthWrite: false,
  })
);
backlight.position.set(0.1, -0.5, -1.6);
follow.add(backlight);
// Warm pool of light on the surface + soft contact shadow
const floorGlow = new THREE.Mesh(
  new THREE.PlaneGeometry(4.2, 4.2),
  new THREE.MeshBasicMaterial({ map: radialTexture([[0, 'rgba(255,150,70,0.55)'], [0.5, 'rgba(140,60,15,0.18)'], [1, 'rgba(0,0,0,0)']]), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })
);
floorGlow.rotation.x = -Math.PI / 2;
floorGlow.position.set(0.2, -1.76, 0.2);
follow.add(floorGlow);
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(2.6, 2.6),
  new THREE.MeshBasicMaterial({ map: radialTexture([[0, 'rgba(0,0,0,0.85)'], [0.45, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.set(0, -1.745, 0);
follow.add(shadow);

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

// phones: tilt follows the device (iOS asks permission from the age-gate click, see main.js)
window.addEventListener('deviceorientation', (e) => {
  if (e.gamma == null) return;
  pointer.tx = Math.max(-1, Math.min(1, e.gamma / 25));
  pointer.ty = Math.max(-1, Math.min(1, (e.beta - 50) / 30));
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

// ---------- Photo bottle ----------
// The bottle is the studio photo (assets/bottle-hero.jpg). The 3D rig stays invisible and only
// drives where the photo sits, so the scroll choreography keeps working.
const photo = document.querySelector('.hero-bottle');
const photoTilt = photo && photo.querySelector('.hero-bottle__tilt');
if (photo) {
  bottle.visible = false;
  shadow.visible = false;
  floorGlow.visible = false;
}
const BOTTLE_H = 3.45;           // world height of the bottle (base to cap)
const PHOTO_BOTTLE_FRAC = 0.69;  // share of the photo's height the bottle fills
const PHOTO_CENTER_Y = 0.535;    // bottle centre, from the photo's top
const PHOTO_ASPECT = 1024 / 1536;

// Pour geometry for the Single Barrel photo (% of the photo): the surface is narrow in the neck
// and widens to the body below the shoulder.
const LIQUID_EMPTY = 73.5, LIQUID_FULL = 32.5, SHOULDER = 35.9;
const NECK = [46.4, 55.1], BODY = [33.6, 66.3];
function pourVars(el, f, slosh, rot) {
  const top = LIQUID_EMPTY - (LIQUID_EMPTY - LIQUID_FULL) * f + slosh;
  const k = Math.min(1, Math.max(0, (top - SHOULDER) / 2.5));
  const l = NECK[0] + (BODY[0] - NECK[0]) * k, r = NECK[1] + (BODY[1] - NECK[1]) * k;
  el.style.setProperty('--top', top + '%');
  el.style.setProperty('--sl', l + '%');
  el.style.setProperty('--sw', (r - l) + '%');
  el.style.setProperty('--surface', f > 0.02 && f < 0.995 ? 1 : 0);
  el.style.setProperty('--gx', (50 - rot * 160) + '%');
  el.style.setProperty('--ga', (0.35 + Math.min(0.5, Math.abs(rot) * 0.9)).toFixed(3));
}
const vA = new THREE.Vector3(), vB = new THREE.Vector3();
function placePhoto(rotY) {
  if (!photo) return;
  const w = window.innerWidth, h = window.innerHeight;
  vA.copy(pivot.position).add(new THREE.Vector3(0, -BOTTLE_H / 2 * pivot.scale.y, 0)).project(camera);
  vB.copy(pivot.position).add(new THREE.Vector3(0, BOTTLE_H / 2 * pivot.scale.y, 0)).project(camera);
  const yBottom = (1 - vA.y) / 2 * h, yTop = (1 - vB.y) / 2 * h;
  const cx = (vA.x + 1) / 2 * w, cy = (yBottom + yTop) / 2;
  const ph = (yBottom - yTop) / PHOTO_BOTTLE_FRAC, pw = ph * PHOTO_ASPECT;
  photo.style.width = pw + 'px';
  photo.style.height = ph + 'px';
  photo.style.transform = `translate3d(${cx - pw / 2}px, ${cy - ph * PHOTO_CENTER_Y}px, 0)`;
  photoTilt.style.transform = `rotateY(${rotY * 24}deg) rotateX(${-pointer.y * 5}deg)`;
  // pour: surface rises with state.fill, with a little slosh while it is still filling
  const f = Math.min(1, Math.max(0, state.fill / 0.96));
  const slosh = f < 1 ? Math.sin(timer.getElapsed() * 11) * 0.35 * (1 - f) : 0;
  pourVars(photoTilt, f, slosh, rotY);
}

const timer = new THREE.Timer();
let spinAngle = 0;
function tick() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  const t = timer.getElapsed();
  pointer.x += (pointer.tx - pointer.x) * 0.05;
  pointer.y += (pointer.ty - pointer.y) * 0.05;

  if (!reduceMotion) spinAngle += dt * 0.35 * state.spin;
  const narrow = window.innerWidth < 760;
  pivot.position.set(narrow ? 0 : state.x, state.y + (reduceMotion ? 0 : Math.sin(t * 0.8) * 0.025) + (narrow ? 1.3 : 0), state.z);
  pivot.rotation.y = Math.sin(spinAngle) * 0.32 + state.rotY + pointer.x * 0.3;
  pivot.rotation.x = pointer.y * 0.08;
  pivot.rotation.z = 0;
  pivot.scale.setScalar(state.scale);
  follow.position.copy(pivot.position);
  follow.scale.setScalar(state.scale);

  liquid.scale.y = Math.max(0.001, state.fill);
  // liquid surface wobble
  liquid.rotation.z = Math.sin(t * 1.4) * 0.008;

  dustMat.uniforms.uTime.value = t;
  // On phones the bottle sits behind the copy once you leave the hero, so keep it subtle there
  const dim = narrow && window.scrollY > window.innerHeight * 0.6 ? 0.22 : 1;
  canvas.style.opacity = photo ? Math.max(state.opacity * dim, 0) : state.opacity * dim;
  if (photo) { photo.style.opacity = state.opacity * dim; placePhoto(pivot.rotation.y); }

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();
window.dispatchEvent(new Event('scene:ready'));
