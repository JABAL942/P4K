// Lightweight stand-in for assets/scene.js (no Three.js), used by the single-file preview so it
// stays small enough to open in the Claude mobile app. Same window.__bottle state, same choreography:
// positions the bottle photo, runs the pour, and draws the gold dust and warm backlight on a 2D canvas.
(() => {
  const canvas = document.getElementById('gl');
  const ctx = canvas.getContext('2d');
  const photo = document.querySelector('.hero-bottle');
  const tilt = photo.querySelector('.hero-bottle__tilt');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = window.__bottle = { x: 1.35, y: 0, z: 0, rotY: 0, scale: 1, fill: 0, opacity: 1, spin: 1 };

  const BOTTLE_H = 3.45, PHOTO_FRAC = 0.69, PHOTO_CY = 0.535, ASPECT = 1024 / 1536;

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
  const TAN = Math.tan((32 / 2) * Math.PI / 180); // same camera as the 3D version

  let W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / W) * 2 - 1;
    pointer.ty = (e.clientY / H) * 2 - 1;
  });


  // phones: tilt follows the device (iOS asks permission from the age-gate click, see main.js)
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null) return;
    pointer.tx = Math.max(-1, Math.min(1, e.gamma / 25));
    pointer.ty = Math.max(-1, Math.min(1, (e.beta - 50) / 30));
  });
  const dust = Array.from({ length: 140 }, () => ({
    x: Math.random(), y: Math.random(), s: Math.random(), r: 0.6 + Math.random() * 1.8,
  }));

  let last = performance.now(), sway = 0;
  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    const t = now / 1000;
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    if (!reduce) sway += dt * 0.35 * state.spin;

    const narrow = W < 760;
    const camZ = narrow ? 15 : 9.5;
    const ppu = (H / 2) / (TAN * camZ); // pixels per world unit on the bottle's plane
    const bx = narrow ? 0 : state.x;
    const by = state.y + (reduce ? 0 : Math.sin(t * 0.8) * 0.025) + (narrow ? 1.3 : 0);
    const cx = W / 2 + bx * ppu, cy = H / 2 - by * ppu;
    const bh = BOTTLE_H * state.scale * ppu;
    const dim = narrow && window.scrollY > H * 0.6 ? 0.22 : 1;
    const op = state.opacity * dim;

    // photo placement + tilt + pour
    const ph = bh / PHOTO_FRAC, pw = ph * ASPECT;
    photo.style.width = pw + 'px';
    photo.style.height = ph + 'px';
    photo.style.transform = `translate3d(${cx - pw / 2}px, ${cy - ph * PHOTO_CY}px, 0)`;
    photo.style.opacity = op;
    const rot = Math.sin(sway) * 0.32 + state.rotY + pointer.x * 0.3;
    tilt.style.transform = `rotateY(${rot * 24}deg) rotateX(${-pointer.y * 5}deg)`;
    const f = Math.min(1, Math.max(0, state.fill / 0.96));
    const slosh = f < 1 ? Math.sin(t * 11) * 0.35 * (1 - f) : 0;
    pourVars(tilt, f, slosh, rot);

    // canvas: warm backlight + gold dust
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    if (op > 0.01) {
      const r = bh * 0.95;
      const g = ctx.createRadialGradient(cx, cy + bh * 0.1, 0, cx, cy + bh * 0.1, r);
      g.addColorStop(0, `rgba(255,160,80,${0.32 * op})`);
      g.addColorStop(0.45, `rgba(190,90,30,${0.12 * op})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    const dOp = Math.max(op, 0.35);
    for (const p of dust) {
      const y = ((p.y - (reduce ? 0 : t * (0.01 + p.s * 0.02))) % 1 + 1) % 1;
      const x = p.x + Math.sin(t * 0.3 + p.s * 20) * 0.01;
      const tw = 0.55 + 0.45 * Math.sin(t * (1 + p.s * 3) + p.s * 40);
      ctx.fillStyle = `rgba(255,190,110,${0.55 * tw * dOp})`;
      ctx.beginPath();
      ctx.arc(x * W, y * H, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
