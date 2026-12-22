import { smoke } from './smoke.js';
import TRACK from './track.json';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get: () => { try { return sessionStorage.seen; } catch { return 1; } }, set: () => { try { sessionStorage.seen = 1; } catch {} } };

// opening curtain, once per visit
const cur = $('.curtain'); if (still || store.get()) cur.remove(); else { store.set(); setTimeout(() => cur.classList.add('up'), 1700); setTimeout(() => cur.remove(), 2900); }

// free Netlify plan shows a badge bottom right: keep the buttons clear of it. Does nothing on other hosting.
if ($('script[data-account-tier=free]')) document.body.classList.add('badge');

// header, mobile menu
const head = $('header'), burger = $('.burger'), drawer = $('.drawer'), dock = $('.dock');
const setMenu = o => { drawer.classList.toggle('open', o); drawer.inert = !o; burger.setAttribute('aria-expanded', o); document.body.classList.toggle('lock', o); };
setMenu(false); burger.onclick = () => setMenu(!drawer.classList.contains('open'));
$$('a', drawer).forEach(a => a.addEventListener('click', () => setMenu(false))); addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

// ---- photoreal hookah: frames rendered in Blender, scrubbed by scroll
{
  const cv = $('#film'), ctx = cv.getContext('2d'), sec = $('.film'), stops = $$('.stop'), N = TRACK.wide.length, sm = smoke($('#smoke'), still);
  let set, imgs = [], p = 0, shown = 0, raf = 0;
  const pick = () => innerWidth / innerHeight < 1 ? 'tall' : 'wide';
  const load = () => { // keyframes first, then fill the gaps so scrubbing works early
    set = pick(); imgs = Array(N); const mine = set, order = []; for (let st = 16; st >= 1; st >>= 1) for (let i = 0; i < N; i += st) if (!order.includes(i)) order.push(i);
    let k = 0; const next = () => { if (k >= order.length || mine !== set) return; const i = order[k++], im = new Image(); im.onload = () => { if (mine === set) { imgs[i] = im; go(); } next(); }; im.onerror = next; im.src = `film/${mine}${String(i).padStart(2, '0')}.webp?v=${N}`; }; for (let c = 0; c < 6; c++) next();
  };
  const near = i => { for (let d = 0; d < N; d++) { if (imgs[i - d]) return i - d; if (imgs[i + d]) return i + d; } return -1; };
  const draw = () => {
    raf = 0; const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(devicePixelRatio, 2); if (!W) return; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    shown += (p - shown) * (still ? 1 : .16); if (Math.abs(p - shown) < .0008) shown = p; const x = shown * (N - 1), n = near(Math.round(x)); if (n >= 0) {
      // nudge the nearest frame toward the exact scroll position, so motion stays smooth between frames
      const im = imgs[n], a = TRACK[set], i = Math.min(N - 2, Math.floor(x)), f = x - i, T = a[i].map((v, j) => v + (a[i + 1][j] - v) * f), z = Math.max(.97, Math.min(1.06, T[2] / a[n][2])), side = set === 'wide' ? .8 : .5;
      const s = Math.max(cv.width / im.width, cv.height / im.height) * 1.035, w = im.width * s, h = im.height * s, w2 = w * z, h2 = h * z, fit = (v, size, full) => Math.min(0, Math.max(full - size, v));
      const ox = fit((cv.width - w) * side + T[0] * w - a[n][0] * w2, w2, cv.width), oy = fit((cv.height - h) * (set === 'tall' ? 0 : .5) + T[1] * h - a[n][1] * h2, h2, cv.height); const drop = set === 'tall' ? cv.height * Math.max(0, .085 * (1 - shown * 7)) : 0; // phones: room for the coals under the header
      if (drop) ctx.drawImage(im, 0, 0, im.width, 1, ox, 0, w2, drop + 1); ctx.drawImage(im, ox, oy + drop, w2, h2);
      if (sm) { sm.x = (ox + a[n][0] * w2) / cv.width; sm.y = 1 - (oy + drop + a[n][1] * h2) / cv.height; sm.k = T[2] * h / cv.height * 1.9; }
    }
    if (shown !== p) go();
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const calc = () => { const m = sec.offsetHeight - innerHeight; p = Math.max(0, Math.min(1, scrollY / m)); stops.forEach((s, i) => s.classList.toggle('on', Math.abs(p * (stops.length - 1) - i) < .4)); head.classList.toggle('solid', scrollY > m + innerHeight - 100); dock.classList.toggle('show', scrollY > innerHeight * .6); go(); };
  addEventListener('scroll', calc, { passive: true }); addEventListener('resize', () => { if (pick() !== set) load(); calc(); }); load(); calc();
}

// ---- flavor mixer: up to three flavors colour the smoke, then travel into the booking
const FL = { 'Cane Mint': '#1fd0a4', 'Double Apple': '#d0182c', 'Love 66': '#ff5a7a', 'Grape Mint': '#7a2be0', 'Blue Mist': '#2f7bff', 'Watermelon Mint': '#ff4568', 'Lemon Mint': '#d8e63a', 'Lady Killer': '#e0359a', Peach: '#ff9566', Blueberry: '#4a55f0', Mango: '#ffa31f', Strawberry: '#ff2346', Pineapple: '#ffcf2e', 'Pink Lemonade': '#ff7fb0', 'White Gummi Bear': '#efe3cf' };
const picks = []; {
  const box = $('.chips'), sm = smoke($('#mix'), still), name = $('.mix-name'), btn = $('.mix-go'), clear = $('.mix-clear'); if (sm) { sm.x = .5; sm.y = .02; sm.k = .62; }
  box.innerHTML = Object.entries(FL).map(([n, c]) => `<button type="button" aria-pressed="false" style="--c:${c}">${n}</button>`).join('');
  const show = () => {
    const c = picks.map(n => FL[n]); if (sm) sm.colors(c.length ? [c[0], c[1] || c[0], c[2] || c[1] || c[0]] : ['#8a22b8', '#c04ae0', '#5a18a8']);
    name.textContent = picks.length ? picks.join(' + ') : 'Pick up to three'; btn.hidden = clear.hidden = !picks.length; $('#flavors-in').value = picks.join(' + '); $('.flavor-row').hidden = !picks.length; $('.flavor-out').textContent = picks.join(' + ');
    $$('button', box).forEach(b => { b.setAttribute('aria-pressed', picks.includes(b.textContent)); b.disabled = picks.length === 3 && !picks.includes(b.textContent); });
  };
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; const n = b.textContent, i = picks.indexOf(n); i < 0 ? picks.push(n) : picks.splice(i, 1); show(); };
  clear.onclick = $('.flavor-x').onclick = () => { picks.length = 0; show(); };
  if (sm) picks.push('Blue Mist', 'Grape Mint'); show();
}

// ---- Lexington clock: open state, today's row, upcoming events
const now = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value])), today = `${now.year}-${now.month}-${now.day}`;
{
  const H = JSON.parse($('.hours').dataset.hours), D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], d = D.findIndex(x => x.startsWith(now.weekday)), h = +now.hour + now.minute / 60, y = (d + 6) % 7, fmt = n => `${(n % 12) || 12} ${n % 24 < 12 ? 'AM' : 'PM'}`; let msg = '', open = false;
  if (H[y] && H[y][1] > 24 && h < H[y][1] - 24) { open = true; msg = `Open now until ${fmt(H[y][1])}`; }
  else if (H[d] && h >= H[d][0] && h < H[d][1]) { open = true; msg = `Open now until ${fmt(H[d][1])}`; }
  else for (let i = 0; i < 8; i++) { const k = (d + i) % 7; if (H[k] && (i || h < H[k][0])) { msg = `Opens ${i === 0 ? 'today' : i === 1 ? 'tomorrow' : D[k]} at ${fmt(H[k][0])}`; break; } }
  $$('.status').forEach(e => { e.textContent = msg; e.classList.toggle('live', open); }); $(`[data-day="${d}"]`)?.classList.add('today');
  $$('.ev').forEach(e => { if (e.dataset.date < today) e.remove(); }); $$('.ev').slice(4).forEach(e => e.remove()); $('.ev')?.classList.add('next'); if (!$('.ev')) $('.evs').remove();
}

// ---- the same menu wears green and says Christmas through December 26
if (today.slice(5) >= '12-01' && today.slice(5) <= '12-26') { $('.menu').classList.add('xmas'); $('.menu h2').textContent = 'Christmas menu'; }

// ---- reveal, soft parallax
if (!still) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }); $$('.rv').forEach(e => { e.classList.add('wait'); io.observe(e); });
  const par = $$('.par img'); let q = 0; addEventListener('scroll', () => { if (!q) q = requestAnimationFrame(() => { q = 0; par.forEach(i => { const r = i.parentElement.getBoundingClientRect(); if (r.bottom > -50 && r.top < innerHeight + 50) i.style.transform = `translateY(${((r.top + r.height / 2) / innerHeight - .5) * -7}%) scale(1.16)`; }); }); }, { passive: true });
}

// ---- film reel: loads and plays only while on screen
{
  const v = $('.reel video'); if (still) { v.src = v.dataset.src; v.controls = true; } else new IntersectionObserver(e => { if (e[0].isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => { v.controls = true; }); } else v.pause(); }, { rootMargin: '200px 0px' }).observe(v);
}

// ---- booking request (Netlify Forms)
{
  const f = $('#book form'); f.date.min = today; $$('[data-occasion]').forEach(a => a.addEventListener('click', () => { f.occasion.value = a.dataset.occasion; if (a.dataset.on) { f.date.value = a.dataset.on; f.date.dispatchEvent(new Event('input')); } }));
  $$('[data-step]', f).forEach(b => b.onclick = () => { f.guests.value = Math.max(1, Math.min(80, (+f.guests.value || 2) + +b.dataset.step)); });
  const chk = () => { const day = f.date.value && new Date(f.date.value + 'T12:00').getDay(); f.date.setCustomValidity(day === 0 && f.date.value !== '2027-02-14' ? 'We are closed on Sundays. Pick another night.' : ''); const n = $('.cover-note'); n.hidden = !(day >= 4); n.textContent = day === 4 ? 'Cover charge that night: $10.' : 'Cover charge that night: $10 before 2 AM, $20 after.'; }; f.date.oninput = chk;
  f.onsubmit = async e => { e.preventDefault(); const o = $('.form-msg'), b = $('[type=submit]', f); b.disabled = true; o.textContent = 'Sending…';
    try { const r = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(f)) }); if (!r.ok) throw 0; o.textContent = 'Request received. Your table is confirmed once we reply.'; b.hidden = true; } catch { o.innerHTML = 'That did not go through. Call us at <a href="tel:+15022493070">(502) 249-3070</a>.'; b.disabled = false; } };
}
