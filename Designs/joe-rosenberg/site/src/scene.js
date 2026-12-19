// Joe Rosenberg Jewelers concept: 3D jewellery built in code (no photos).
// Hero: a brilliant-cut solitaire on a champagne-gold band that turns slowly,
// follows the pointer / phone tilt and throws sparkles.
// ?still=ring|band|watch|pendant renders one piece on a studio backdrop
// (used offline to make the collection images).
import * as THREE from 'three';

const params = new URLSearchParams(location.search);
const still = params.get('still');
const canvas = document.getElementById('gl');
if (canvas) init();

function init() {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!still });
  renderer.setPixelRatio(still ? 1 : Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  // high-contrast studio: dark room, hard softboxes, one warm card, so facets flash black and white
  const envScene = new THREE.Scene();
  const roomGeo = new THREE.SphereGeometry(20, 32, 16);
  const roomC = document.createElement('canvas'); roomC.width = 64; roomC.height = 256;
  const rg0 = roomC.getContext('2d'); const lg = rg0.createLinearGradient(0, 0, 0, 256);
  lg.addColorStop(0, '#c9cede'); lg.addColorStop(0.35, '#5a6078'); lg.addColorStop(0.6, '#1a1e30'); lg.addColorStop(1, '#3b3428');
  rg0.fillStyle = lg; rg0.fillRect(0, 0, 64, 256);
  const roomTex = new THREE.CanvasTexture(roomC); roomTex.colorSpace = THREE.SRGBColorSpace;
  envScene.add(new THREE.Mesh(roomGeo, new THREE.MeshBasicMaterial({ map: roomTex, side: THREE.BackSide })));
  const panel = (x, y, z, w, h, c, k) => {
    const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }); m.color.multiplyScalar(k);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.lookAt(0, 0, 0); envScene.add(p);
  };
  panel(-6, 7, 4, 6, 1.2, 0xffffff, 9);
  panel(7, 3, 3, 1.4, 7, 0xffffff, 7);
  panel(0, 9, -5, 9, 1, 0xffffff, 5);
  panel(-8, -1, -3, 1.2, 5, 0xffffff, 5);
  panel(4, -6, 5, 5, 0.8, 0xffe2b8, 4);
  panel(0, 2, 9, 2.5, 2.5, 0xffffff, 3);
  panel(2.5, 4, 8, 3, 1.2, 0xffffff, 6);
  panel(-3, -2, 8, 1.5, 2.5, 0xffffff, 5);
  // a field of small hot spots so every facet catches something
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) {
    const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    panel(Math.cos(th) * r * 13, u * 13, Math.sin(th) * r * 13, 0.35 + rnd() * 0.6, 0.35 + rnd() * 0.6, 0xffffff, 6 + rnd() * 10);
  }
  scene.environment = pmrem.fromScene(envScene, 0.01).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0.35, 7.2);

  if (still) scene.background = studio();

  // ---------- materials ----------
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xf0c987, metalness: 1, roughness: 0.14, clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 1.4 });
  const platinum = new THREE.MeshPhysicalMaterial({ color: 0xf2f4f8, metalness: 1, roughness: 0.1, envMapIntensity: 1.6 });
  const diamond = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0.95, roughness: 0, envMapIntensity: 6, flatShading: true,
    iridescence: 0.85, iridescenceIOR: 1.9, iridescenceThicknessRange: [180, 900], clearcoat: 1, clearcoatRoughness: 0,
  });

  const sapphire = new THREE.MeshPhysicalMaterial({ color: 0x3557e0, metalness: 0.7, roughness: 0.02, envMapIntensity: 3.2, flatShading: true, clearcoat: 1, clearcoatRoughness: 0, sheen: 0.4, sheenColor: 0x6d8cff });

  // ---------- pieces ----------
  function brilliant(r = 0.5) {
    // round brilliant profile: table, crown, girdle, pavilion, culet
    const p = [
      [0.0001, 0.21], [0.56, 0.21], [0.82, 0.12], [1, 0.02], [1, -0.02], [0.72, -0.28], [0.36, -0.58], [0.0001, -0.86],
    ].map(([x, y]) => new THREE.Vector2(x * r, y * r));
    const g = new THREE.LatheGeometry(p, 16);
    g.computeVertexNormals();
    return new THREE.Mesh(g, diamond);
  }

  function band(radius = 1, tube = 0.13, mat = gold) {
    const g = new THREE.TorusGeometry(radius, tube, 40, 160);
    const m = new THREE.Mesh(g, mat);
    m.scale.set(1, 1, 1.45); // comfort-fit: flatter, wider band
    return m;
  }

  function solitaire() {
    const g = new THREE.Group();
    g.add(band(1, 0.12));
    const head = new THREE.Group();
    head.position.y = 1.16;
    const stone = brilliant(0.5);
    stone.position.y = 0.36;
    head.add(stone);
    // six claws: from under the girdle, leaning out, tipping over the crown
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const ca = Math.cos(a), sa = Math.sin(a);
      const b = new THREE.Vector3(ca * 0.17, -0.06, sa * 0.17), top = new THREE.Vector3(ca * 0.5, 0.43, sa * 0.5);
      const dir = top.clone().sub(b); const len = dir.length();
      const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, len, 4, 10), gold);
      c.position.copy(b).add(top).multiplyScalar(0.5);
      c.quaternion.setFromUnitVectors(up, dir.normalize());
      head.add(c);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), gold);
      tip.position.set(ca * 0.47, 0.465, sa * 0.47); tip.scale.set(1, 0.7, 1); head.add(tip);
    }
    // basket rings
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 12, 48), gold); r1.rotation.x = Math.PI / 2; r1.position.y = 0.12; head.add(r1);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 12, 48), gold); r2.rotation.x = Math.PI / 2; r2.position.y = -0.04; head.add(r2);
    g.add(head);
    // pavé shoulders
    for (let i = -5; i <= 5; i++) {
      if (Math.abs(i) < 1) continue;
      const a = Math.PI / 2 + i * 0.075;
      const s = brilliant(0.055);
      s.position.set(Math.cos(a) * 1.11, Math.sin(a) * 1.11, 0);
      s.rotation.z = a - Math.PI / 2;
      g.add(s);
    }
    g.userData.sparkAt = () => stone.getWorldPosition(new THREE.Vector3());
    return g;
  }

  function eternity() {
    const g = new THREE.Group();
    g.add(band(1, 0.1, platinum));
    const n = 28;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const s = brilliant(0.11);
      s.position.set(Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0);
      s.rotation.z = a - Math.PI / 2;
      g.add(s);
    }
    return g;
  }

  function pendant() {
    const outer = new THREE.Group();
    const g = new THREE.Group(); outer.add(g);
    const stone = brilliant(0.5); stone.material = sapphire; g.add(stone);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.035, 12, 64), gold); halo.rotation.x = Math.PI / 2; g.add(halo);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const s = brilliant(0.065); s.position.set(Math.cos(a) * 0.67, 0.02, Math.sin(a) * 0.67); g.add(s);
    }
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.03, 12, 80), gold); ring2.rotation.x = Math.PI / 2; g.add(ring2);
    g.rotation.x = -Math.PI / 2; // table faces the camera
    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 12, 32), gold); bail.position.set(0, 0.92, 0); bail.rotation.y = Math.PI / 2; outer.add(bail);
    for (const sd of [1, -1]) {
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.02, 0), new THREE.Vector3(sd * 0.7, 1.6, -0.1), new THREE.Vector3(sd * 1.5, 2.6, -0.3), new THREE.Vector3(sd * 2.1, 3.8, -0.5)]);
      const n = 70;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const l = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 6, 16), gold);
        l.position.copy(curve.getPoint(t)); const tan = curve.getTangent(t);
        l.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tan); l.rotateX(i % 2 ? Math.PI / 2 : 0);
        outer.add(l);
      }
    }
    outer.userData.sparkAt = () => stone.getWorldPosition(new THREE.Vector3());
    return outer;
  }

  function watch() {
    const g = new THREE.Group();
    const caseM = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.32, 96), platinum); caseM.rotation.x = Math.PI / 2; g.add(caseM);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.07, 16, 96), gold); bezel.position.z = 0.16; g.add(bezel);
    const dialC = document.createElement('canvas'); dialC.width = dialC.height = 512;
    const d = dialC.getContext('2d');
    const rg = d.createRadialGradient(256, 200, 20, 256, 256, 260); rg.addColorStop(0, '#22305e'); rg.addColorStop(1, '#0a1230');
    d.fillStyle = rg; d.fillRect(0, 0, 512, 512);
    for (let r = 30; r < 240; r += 3) { d.strokeStyle = `rgba(255,255,255,${0.012 + (r % 9 ? 0 : 0.01)})`; d.beginPath(); d.arc(256, 256, r, 0, 7); d.stroke(); }
    d.fillStyle = '#e8c89a'; d.font = '300 30px "Cormorant Garamond", Georgia, serif'; d.textAlign = 'center';
    d.fillText('JOE ROSENBERG', 256, 170); d.font = '300 18px Georgia, serif'; d.fillText('LEXINGTON · 1896', 256, 360);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.9, 96), new THREE.MeshPhysicalMaterial({ map: new THREE.CanvasTexture(dialC), roughness: 0.35, metalness: 0.2, clearcoat: 1 }));
    dial.material.map.colorSpace = THREE.SRGBColorSpace; dial.position.z = 0.161; g.add(dial);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2; const big = i % 3 === 0;
      const m = new THREE.Mesh(new THREE.BoxGeometry(big ? 0.05 : 0.03, big ? 0.17 : 0.1, 0.02), gold);
      m.position.set(Math.sin(a) * 0.74, Math.cos(a) * 0.74, 0.175); m.rotation.z = -a; g.add(m);
    }
    const hand = (len, w, a) => { const h = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.015), gold); h.geometry.translate(0, len / 2 - 0.06, 0); h.position.z = 0.19; h.rotation.z = a; g.add(h); return h; };
    hand(0.5, 0.045, -2.1); hand(0.7, 0.03, 0.9);
    const sec = hand(0.78, 0.01, 2.6); sec.material = new THREE.MeshStandardMaterial({ color: 0xc9a56b, metalness: 1, roughness: 0.2 });
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.92, 96), new THREE.MeshPhysicalMaterial({ transmission: 1, roughness: 0, thickness: 0.1, ior: 1.5, transparent: true, opacity: 1, envMapIntensity: 1.5 })); glass.position.z = 0.21; g.add(glass);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 24), gold); crown.rotation.z = Math.PI / 2; crown.position.x = 1.06; g.add(crown);
    // two-tone bracelet: steel outer links, gold centre links, curving away
    for (const sd of [1, -1]) {
      for (let i = 0; i < 8; i++) {
        const row = new THREE.Group();
        const y = sd * (1.02 + i * 0.25), z = -Math.pow(i * 0.25, 2) * 0.32;
        row.position.set(0, y, z); row.rotation.x = -sd * i * 0.15;
        [[-0.33, 0.3, platinum], [0, 0.32, gold], [0.33, 0.3, platinum]].forEach(([x, w, m]) => {
          const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, w - 0.12, 4, 12), m);
          l.rotation.z = Math.PI / 2; l.scale.set(1.08, 1, 0.75); l.position.x = x; row.add(l);
        });
        g.add(row);
      }
    }
    g.userData.sec = sec;
    return g;
  }

  const pieces = { ring: solitaire, band: eternity, pendant, watch };
  const piece = (pieces[still] || solitaire)();
  const pivot = new THREE.Group(); pivot.add(piece); scene.add(pivot);

  // ---------- sparkles ----------
  const sparkTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.15, 'rgba(255,248,235,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = r; x.fillRect(0, 0, 128, 128);
    x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(255,255,255,.9)';
    x.fillRect(62, 0, 4, 128); x.fillRect(0, 62, 128, 4);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const sparks = [];
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    s.userData = { phase: Math.random() * 10, speed: 0.6 + Math.random() * 0.9, off: new THREE.Vector3((Math.random() - .5) * .55, (Math.random() - .2) * .45, (Math.random() - .5) * .55) };
    scene.add(s); sparks.push(s);
  }

  // champagne dust
  const dustN = still ? 0 : 160;
  const dg = new THREE.BufferGeometry(); const dp = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) { dp[i * 3] = (Math.random() - .5) * 9; dp[i * 3 + 1] = (Math.random() - .5) * 6; dp[i * 3 + 2] = (Math.random() - .5) * 4 - 1; }
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.025, color: 0xe8c89a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // ---------- poses ----------
  const pose = {
    ring: { rx: still ? 0.55 : 0.32, ry: 0.5, y: -0.3, s: 1 },
    band: { rx: 1.0, ry: 0.25, y: 0, s: 1.05 },
    pendant: { rx: 0.42, ry: 0.3, y: -0.5, s: 1.15 },
    watch: { rx: -0.3, ry: -0.4, y: 0, s: 0.72 },
  }[still || 'ring'];
  pivot.rotation.set(pose.rx, pose.ry, 0); pivot.position.y = pose.y; pivot.scale.setScalar(pose.s);

  // ---------- interaction ----------
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => { pointer.tx = e.clientX / innerWidth * 2 - 1; pointer.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  addEventListener('deviceorientation', (e) => {
    if (e.gamma == null) return;
    pointer.tx = Math.max(-1, Math.min(1, e.gamma / 30)); pointer.ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
  }, { passive: true });
  let scrollF = 0;
  addEventListener('scroll', () => { scrollF = Math.min(1, scrollY / innerHeight); }, { passive: true });

  let base = { x: 0, y: pose.y, s: pose.s };
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // keep the piece framed on narrow phones
    camera.position.z = still ? 7.4 : (w / h < 0.8 ? 9.6 : 7.2);
    camera.updateProjectionMatrix();
    // hero framing: right of the headline on wide screens, above it on phones
    const a = w / h;
    if (still) base = { x: 0, y: pose.y, s: pose.s };
    else if (a < 0.8) base = { x: 0, y: 1.12, s: 0.5 };
    else if (a < 1.25) base = { x: 0.9, y: 0.35, s: 0.7 };
    else base = { x: Math.min(1.55, 0.55 + a * 0.55), y: pose.y, s: 0.86 };
  }
  addEventListener('resize', resize); resize();

  if (still) {
    pivot.updateMatrixWorld(true);
    sparks.forEach((s, i) => { s.visible = i < 3; });
    renderer.render(scene, camera);
    window.__ready = true;
    return;
  }

  const clock = new THREE.Clock();
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  const tmp = new THREE.Vector3();
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const t = clock.getElapsedTime();
    pointer.x += (pointer.tx - pointer.x) * 0.05; pointer.y += (pointer.ty - pointer.y) * 0.05;
    const spin = reduceMotion ? 0 : t * 0.28;
    pivot.rotation.y = pose.ry + spin + pointer.x * 0.5;
    pivot.rotation.x = pose.rx + pointer.y * 0.22 + Math.sin(t * 0.6) * 0.03;
    pivot.position.set(base.x, base.y + Math.sin(t * 0.9) * 0.05 + scrollF * 1.1, 0);
    pivot.scale.setScalar(base.s * (1 - scrollF * 0.25));
    const at = piece.userData.sparkAt ? piece.userData.sparkAt() : tmp.set(0, 0, 0);
    sparks.forEach((s) => {
      const u = s.userData; const k = Math.max(0, Math.sin(t * u.speed * 2.2 + u.phase));
      const f = Math.pow(k, 14);
      s.material.opacity = f * (1 - scrollF);
      s.scale.setScalar(0.12 + f * 0.55);
      s.position.copy(at).add(tmp.copy(u.off).applyAxisAngle(new THREE.Vector3(0, 1, 0), pivot.rotation.y));
      s.material.rotation = t * 0.3 + u.phase;
    });
    dust.rotation.y = t * 0.02; dust.position.y = Math.sin(t * 0.2) * 0.1;
    renderer.render(scene, camera);
  }
  frame();
}

function studio() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d');
  const r = g.createRadialGradient(512, 420, 0, 512, 520, 760);
  r.addColorStop(0, '#26315c'); r.addColorStop(0.45, '#121a3a'); r.addColorStop(1, '#070b1e');
  g.fillStyle = r; g.fillRect(0, 0, 1024, 1024);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
