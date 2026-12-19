// Joe Rosenberg Jewelers · concept by Vito Design Studio
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, body = document.body;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const G = window.gsap && window.ScrollTrigger && !reduce;
  const PIECES = window.JR_PIECES || [], CATS = window.JR_CATS || {};
  const byId = (id) => PIECES.find((p) => p.id === id);
  const params = new URLSearchParams(location.search);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const srcset = (p) => p.w.map((w) => `assets/img/${p.img}-${w}.jpg ${w}w`).join(', ');
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.3A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.8c0 5.7-7.5 10.3-7.5 10.3z"/></svg>';

  /* ---------- heading lines ---------- */
  $$('.lines .ln').forEach((l) => { l.innerHTML = '<span>' + l.innerHTML + '</span>'; });
  if (G) root.classList.add('js');

  /* ---------- store hours (Lexington time) ---------- */
  (() => {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false });
    const p = Object.fromEntries(f.formatToParts(new Date()).map((x) => [x.type, x.value]));
    const day = p.weekday, mins = (+p.hour % 24) * 60 + +p.minute;
    const weekday = !['Sat', 'Sun'].includes(day);
    const open = weekday && mins >= 600 && mins < 1020;
    $$('.open-now').forEach((el) => {
      el.classList.toggle('is-open', open);
      el.querySelector('span').textContent = open ? 'Open now · until 5 pm' : weekday && mins < 600 ? 'Opens today at 10 am' : 'Closed now · opens ' + (day === 'Fri' || day === 'Sat' ? 'Monday' : 'tomorrow') + ' at 10 am';
    });
    $$('.hours [data-days]').forEach((row) => row.classList.toggle('today', row.dataset.days === (weekday ? 'wk' : 'we')));
  })();

  /* ---------- nav ---------- */
  const nav = $('#nav');
  let lastY = 0;
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle('scrolled', y > 30);
    if (y > 700 && y > lastY + 4 && !body.classList.contains('drawer-open')) nav.classList.add('hide');
    else if (y < lastY - 4 || y < 700) nav.classList.remove('hide');
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const burger = $('.burger'), drawer = $('#drawer');
  const setDrawer = (o) => {
    if (o === drawer.classList.contains('open')) return;
    burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Close menu' : 'Open menu');
    drawer.classList.toggle('open', o); drawer.setAttribute('aria-hidden', !o); body.classList.toggle('drawer-open', o);
    if (window.__lenis) o ? __lenis.stop() : __lenis.start();
  };
  burger.addEventListener('click', () => setDrawer(burger.getAttribute('aria-expanded') !== 'true'));

  /* ---------- viewing list ---------- */
  const VL_KEY = 'jr-viewing';
  const vlGet = () => { try { return JSON.parse(localStorage.getItem(VL_KEY)) || []; } catch { return []; } };
  const vlSet = (a) => { try { localStorage.setItem(VL_KEY, JSON.stringify(a)); } catch {} vlRender(); };
  const vlHas = (id) => vlGet().includes(id);
  const vlToggle = (id) => {
    const a = vlGet(); const i = a.indexOf(id); i < 0 ? a.push(id) : a.splice(i, 1); vlSet(a);
    if (i < 0) $$('.vl-btn').forEach((b) => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); });
    return i < 0;
  };
  const panel = $('#vlPanel');
  function vlRender() {
    const items = vlGet().map(byId).filter(Boolean);
    $$('.vl-count').forEach((c) => { c.textContent = items.length; c.hidden = !items.length; });
    $$('.vl-count-txt').forEach((c) => { c.textContent = items.length; });
    panel.classList.toggle('has-items', items.length > 0);
    $('.vl-list', panel).innerHTML = items.map((p) => `<li><img src="assets/img/${p.img}-${p.w[0]}.jpg" alt=""><div><h3>${esc(p.name)}</h3><p>${esc(p.metal)} · ${esc(CATS[p.cat])}</p></div><button type="button" data-vl-remove="${p.id}">Remove</button></li>`).join('');
    $$('.heart[data-id]').forEach((h) => { const on = vlHas(h.dataset.id); h.setAttribute('aria-pressed', on); h.setAttribute('aria-label', (on ? 'Remove from' : 'Save to') + ' viewing list'); });
    $$('[data-qv-save]').forEach((b) => { b.querySelector('span').textContent = vlHas(b.dataset.qvSave) ? 'Saved to your viewing list' : 'Save to viewing list'; });
    document.dispatchEvent(new CustomEvent('vl:change'));
  }
  let lastFocus = null;
  const setPanel = (o) => {
    if (o === panel.classList.contains('open')) return;
    if (o) lastFocus = document.activeElement;
    panel.classList.toggle('open', o); panel.setAttribute('aria-hidden', !o);
    if (o) { setDrawer(false); setTimeout(() => $('.x', panel).focus(), 50); } else if (lastFocus) lastFocus.focus();
    if (window.__lenis) o ? __lenis.stop() : __lenis.start();
  };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open-vl],[data-close-vl],[data-vl-remove],.heart[data-id]');
    if (!t) return;
    if (t.matches('[data-open-vl]')) setPanel(true);
    else if (t.matches('[data-close-vl]')) setPanel(false);
    else if (t.matches('[data-vl-remove]')) vlToggle(t.dataset.vlRemove);
    else { e.preventDefault(); vlToggle(t.dataset.id); }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { setPanel(false); closeQV(); setDrawer(false); } });
  addEventListener('storage', (e) => { if (e.key === VL_KEY) vlRender(); });

  /* ---------- product cards + quick view ---------- */
  const cardHTML = (p, sizes = '(max-width:560px) 90vw, (max-width:900px) 45vw, 30vw') => `
    <article class="card" data-cat="${p.cat}" data-metal="${esc(p.metal)}" data-id="${p.id}" data-cursor="View">
      <div class="card-img"><img src="assets/img/${p.img}-${p.w[p.w.length - 1]}.jpg" srcset="${srcset(p)}" sizes="${sizes}" alt="${esc(p.name)}, ${esc(p.metal.toLowerCase())}" loading="lazy" decoding="async">
        <button class="card-open" type="button" data-qv="${p.id}" aria-label="View ${esc(p.name)}"></button>
        <button class="heart" type="button" data-id="${p.id}" aria-pressed="false">${HEART}</button>
        <button class="card-quick" type="button" data-qv="${p.id}" tabindex="-1">Quick view</button>
      </div>
      <div class="card-meta"><div><h3>${esc(p.name)}</h3><p>${esc(p.metal)}</p></div><span>${esc(CATS[p.cat])}</span></div>
    </article>`;

  let qv = null;
  function buildQV() {
    qv = document.createElement('div'); qv.className = 'qv'; qv.setAttribute('aria-hidden', 'true');
    qv.innerHTML = `<div class="qv-scrim" data-qv-close></div><div class="qv-box" role="dialog" aria-modal="true" aria-labelledby="qvTitle"><button class="x" type="button" aria-label="Close" data-qv-close></button><div class="qv-img" data-cursor="Zoom"><img alt=""></div><div class="qv-copy"><p class="kicker"></p><h2 class="h-display" id="qvTitle"></h2><p class="qv-note"></p><dl class="spec"></dl><div class="qv-price">Price<b>Available on request</b></div><div class="qv-actions"><a class="btn btn-dark qv-ask" href="#">Arrange a private viewing <i class="arr"></i></a><button class="btn btn-line" type="button" data-qv-save><span>Save to viewing list</span></button></div></div></div>`;
    body.appendChild(qv);
    qv.addEventListener('click', (e) => {
      if (e.target.closest('[data-qv-close]')) closeQV();
      const s = e.target.closest('[data-qv-save]'); if (s) vlToggle(s.dataset.qvSave);
    });
    const box = $('.qv-img', qv), im = $('img', box);
    box.addEventListener('click', () => box.classList.toggle('zoom'));
    box.addEventListener('mousemove', (e) => { const r = box.getBoundingClientRect(); im.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`; });
    box.addEventListener('mouseleave', () => box.classList.remove('zoom'));
  }
  function openQV(id) {
    const p = byId(id); if (!p) return; if (!qv) buildQV();
    lastFocus = document.activeElement;
    const im = $('.qv-img img', qv); im.src = `assets/img/${p.img}-${p.w[p.w.length - 1]}.jpg`; im.alt = p.name;
    $('.qv-img', qv).classList.remove('zoom');
    $('.kicker', qv).textContent = CATS[p.cat] + ' · Ref. ' + p.id.toUpperCase();
    $('#qvTitle', qv).textContent = p.name; $('.qv-note', qv).textContent = p.note;
    $('.spec', qv).innerHTML = p.spec.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    $('.qv-ask', qv).href = 'appointment.html?piece=' + p.id;
    $('[data-qv-save]', qv).dataset.qvSave = p.id;
    vlRender();
    qv.classList.add('open'); qv.setAttribute('aria-hidden', 'false'); setTimeout(() => $('.x', qv).focus(), 60);
    if (window.__lenis) __lenis.stop();
  }
  function closeQV() { if (!qv || !qv.classList.contains('open')) return; qv.classList.remove('open'); qv.setAttribute('aria-hidden', 'true'); if (window.__lenis) __lenis.start(); if (lastFocus) lastFocus.focus(); }
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-qv]'); if (t) openQV(t.dataset.qv); });

  // home rail
  $$('[data-ids]').forEach((el) => { el.innerHTML = el.dataset.ids.split(',').map(byId).filter(Boolean).map((p) => cardHTML(p, el.id === 'featuredRail' ? '(max-width:900px) 78vw, 26vw' : undefined)).join(''); });

  /* ---------- collections ---------- */
  const grid = $('#grid');
  if (grid) {
    const note = grid.innerHTML; // the in-grid note card
    grid.innerHTML = PIECES.map((p) => cardHTML(p)).join('') + note + '<p class="empty-note" hidden>No pieces match. Try another category, or ask us: much of our stock is best seen in person.</p>';
    const chips = $$('.chip'), metal = $('#metal'), sort = $('#sort'), count = $('.count');
    chips.forEach((c) => { const n = c.dataset.cat === 'all' ? PIECES.length : PIECES.filter((p) => p.cat === c.dataset.cat).length; c.insertAdjacentHTML('beforeend', `<sup>${n}</sup>`); });
    let cat = CATS[params.get('cat')] ? params.get('cat') : 'all';
    const order0 = PIECES.map((p) => p.id);
    const apply = () => {
      chips.forEach((c) => c.setAttribute('aria-pressed', c.dataset.cat === cat));
      const cards = $$('.card', grid); let n = 0;
      cards.forEach((c) => { const ok = (cat === 'all' || c.dataset.cat === cat) && (metal.value === 'all' || c.dataset.metal.toLowerCase().includes(metal.value)); c.classList.toggle('out', !ok); if (ok) n++; });
      const sorted = [...cards].sort(sort.value === 'name' ? (a, b) => a.querySelector('h3').textContent.localeCompare(b.querySelector('h3').textContent) : (a, b) => order0.indexOf(a.dataset.id) - order0.indexOf(b.dataset.id));
      const noteEl = $('.grid-note', grid); sorted.forEach((c) => grid.insertBefore(c, noteEl));
      count.textContent = n + (n === 1 ? ' piece' : ' pieces');
      $('.empty-note', grid).hidden = n > 0;
      const u = new URL(location); cat === 'all' ? u.searchParams.delete('cat') : u.searchParams.set('cat', cat); history.replaceState(null, '', u);
      if (window.ScrollTrigger) ScrollTrigger.refresh();
    };
    chips.forEach((c) => c.addEventListener('click', () => { cat = c.dataset.cat; apply(); }));
    metal.addEventListener('change', apply); sort.addEventListener('change', apply);
    apply();
  }
  vlRender();

  /* ---------- engagement: shapes, 4Cs, ring sizer ---------- */
  const shapeWrap = $('#shapes');
  if (shapeWrap) {
    const poly = (n, r, rot = 0) => Array.from({ length: n }, (_, i) => { const a = rot + (i * 2 * Math.PI) / n; return (30 + r * Math.cos(a)).toFixed(1) + ',' + (30 + r * Math.sin(a)).toFixed(1); }).join(' ');
    const SH = {
      round: { t: 'Round Brilliant', d: 'The most brilliant of all cuts, with 57 or 58 facets arranged to return the most light. Timeless, and the most chosen.', s: `<circle cx="30" cy="30" r="26"/><polygon points="${poly(8, 12, Math.PI / 8)}"/><path d="M30 4 L30 18 M30 42 L30 56 M4 30 L18 30 M42 30 L56 30 M11.6 11.6 L21.5 21.5 M38.5 38.5 L48.4 48.4 M48.4 11.6 L38.5 21.5 M21.5 38.5 L11.6 48.4"/>` },
      oval: { t: 'Oval', d: 'Brilliant like a round, with an elongated outline that flatters the hand and can look larger for its weight.', s: `<ellipse cx="30" cy="30" rx="18" ry="27"/><ellipse cx="30" cy="30" rx="8" ry="13"/><path d="M30 3 L30 17 M30 43 L30 57 M12 30 L22 30 M38 30 L48 30"/>` },
      cushion: { t: 'Cushion', d: 'A softened square with rounded corners and large facets. Romantic, with a vintage glow.', s: `<rect x="6" y="6" width="48" height="48" rx="14"/><rect x="18" y="18" width="24" height="24" rx="6"/><path d="M10 10 L20 20 M50 10 L40 20 M10 50 L20 40 M50 50 L40 40"/>` },
      princess: { t: 'Princess', d: 'A crisp square with pointed corners and brilliant faceting. Modern, sharp and full of fire.', s: `<rect x="7" y="7" width="46" height="46"/><path d="M7 7 L53 53 M53 7 L7 53"/><rect x="19" y="19" width="22" height="22" transform="rotate(45 30 30)"/>` },
      emerald: { t: 'Emerald', d: 'A step cut with long, open facets like a hall of mirrors. Quiet, architectural and clear.', s: `<polygon points="18,4 42,4 50,12 50,48 42,56 18,56 10,48 10,12"/><polygon points="21,11 39,11 43,15 43,45 39,49 21,49 17,45 17,15"/><polygon points="24,18 36,18 36,42 24,42"/>` },
      pear: { t: 'Pear', d: 'Half round, half marquise: a teardrop that is graceful and distinctive, often worn point up.', s: `<path d="M30 4 C30 4 49 26 49 39 A19 19 0 0 1 11 39 C11 26 30 4 30 4 Z"/><path d="M30 18 C34 26 39 32 39 39 A9 9 0 0 1 21 39 C21 32 26 26 30 18 Z"/>` },
      marquise: { t: 'Marquise', d: 'A boat shape with pointed ends that makes the most of its carat weight. Bold and elegant.', s: `<path d="M30 3 C47 18 47 42 30 57 C13 42 13 18 30 3 Z"/><path d="M30 16 C37 24 37 36 30 44 C23 36 23 24 30 16 Z"/>` },
      radiant: { t: 'Radiant', d: 'The outline of an emerald with the sparkle of a brilliant. Lively, with trimmed corners.', s: `<polygon points="16,4 44,4 52,12 52,48 44,56 16,56 8,48 8,12"/><path d="M16 4 L30 30 L44 4 M8 30 L52 30 M16 56 L30 30 L44 56"/>` },
    };
    shapeWrap.innerHTML = Object.entries(SH).map(([k, v], i) => `<button class="shape" type="button" data-shape="${k}" aria-pressed="${i === 0}"><svg viewBox="0 0 60 60" aria-hidden="true">${v.s}</svg><span>${v.t.replace(' Brilliant', '')}</span></button>`).join('');
    const det = $('#shapeDetail');
    const show = (k, anim) => {
      $$('.shape', shapeWrap).forEach((b) => b.setAttribute('aria-pressed', b.dataset.shape === k));
      $('.shape-big', det).innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true">${SH[k].s}</svg>`;
      $('h3', det).textContent = SH[k].t; $('.shape-desc', det).textContent = SH[k].d;
      if (G && anim) gsap.fromTo(det.children, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .8, stagger: .06, ease: 'expo.out' });
    };
    shapeWrap.addEventListener('click', (e) => { const b = e.target.closest('.shape'); if (b) show(b.dataset.shape, true); });
    show('round');
  }
  const cs = $('#cs');
  if (cs) {
    const tabs = $$('.cs-tab', cs), panels = $$('.cs-panel', cs);
    const sel = (i) => { tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; }); panels.forEach((p, k) => { p.classList.toggle('on', k === i); p.hidden = k !== i; }); };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => sel(i));
      t.addEventListener('keydown', (e) => {
        const d = ['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : ['ArrowUp', 'ArrowLeft'].includes(e.key) ? -1 : 0; if (!d) return;
        e.preventDefault(); const j = (i + d + tabs.length) % tabs.length; sel(j); tabs[j].focus();
      });
    });
    sel(0);
    // carat: approximate round brilliant diameters
    const CT = [[.25, 4.1], [.5, 5.1], [.75, 5.8], [1, 6.5], [1.25, 6.9], [1.5, 7.4], [2, 8.2], [2.5, 8.8], [3, 9.4]];
    const cr = $('#caratRange'), stone = $('#caratStone');
    const upCt = () => { const [c, mm] = CT[cr.value]; stone.style.width = stone.style.height = mm * 2.6 + '%'; $('#caratVal').textContent = c.toFixed(2) + ' ct'; $('#caratMm').textContent = 'About ' + mm.toFixed(1) + ' mm across'; };
    cr.addEventListener('input', upCt); upCt();
    // colour
    const COL = ['D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'];
    const COLT = { D: 'Colourless', E: 'Colourless', F: 'Colourless', G: 'Near colourless', H: 'Near colourless', I: 'Near colourless', J: 'Near colourless', K: 'Faint colour', L: 'Faint colour', M: 'Faint colour', N: 'Very light colour' };
    const colScale = $('#colScale'), colR = $('#colRange'), colStone = $('#colStone');
    colScale.innerHTML = COL.map((c, i) => `<i style="background:hsl(46,${Math.round(i * 7)}%,${96 - i * 2.2}%)"></i>`).join('');
    const upCol = () => { const i = +colR.value; $$('i', colScale).forEach((el, k) => el.classList.toggle('on', k === i)); $('#colVal').textContent = COL[i] + ' · ' + COLT[COL[i]]; colStone.style.filter = `sepia(${i * .07}) saturate(${1 + i * .15})`; };
    colR.addEventListener('input', upCol); upCol();
    // clarity
    const CL = [['FL / IF', 'Flawless or internally flawless: nothing visible, even at ten times magnification.'], ['VVS1 / VVS2', 'Very, very slightly included: extremely hard to find at 10x.'], ['VS1 / VS2', 'Very slightly included: invisible to the eye, minor under a loupe.'], ['SI1 / SI2', 'Slightly included: visible at 10x, often clean to the eye. A smart value.'], ['I1 / I2', 'Included: may be visible to the eye. We will show you exactly where.']];
    const clR = $('#clRange');
    const upCl = () => { const [g, d] = CL[clR.value]; $('#clVal').textContent = g; $('#clDesc').textContent = d; $$('#clDots i').forEach((el, k) => { el.style.opacity = k < clR.value * 2 ? 1 : 0; }); };
    clR.addEventListener('input', upCl); upCl();
  }
  const sizer = $('#sizer');
  if (sizer) {
    // US ring sizes: inside circumference (mm)
    const SIZES = [[3, 44.2], [3.5, 45.5], [4, 46.8], [4.5, 48.0], [5, 49.3], [5.5, 50.6], [6, 51.9], [6.5, 53.1], [7, 54.4], [7.5, 55.7], [8, 57.0], [8.5, 58.3], [9, 59.5], [9.5, 60.8], [10, 62.1], [10.5, 63.4], [11, 64.6], [11.5, 65.9], [12, 67.2], [12.5, 68.5], [13, 69.7]];
    const tb = $('#sizeTable tbody'), inp = $('#circ');
    tb.innerHTML = SIZES.filter((_, i) => i % 2 === 0).map(([s, c]) => `<tr data-s="${s}"><td>${s}</td><td>${c.toFixed(1)} mm</td><td>${(c / Math.PI).toFixed(1)} mm</td></tr>`).join('');
    const up = () => {
      const c = parseFloat(inp.value); const ok = c >= 40 && c <= 75;
      let best = SIZES[0]; SIZES.forEach((s) => { if (Math.abs(s[1] - c) < Math.abs(best[1] - c)) best = s; });
      $('#sizeOut').textContent = ok ? best[0] : '–';
      $('#ringVis').style.width = $('#ringVis').style.height = (ok ? (c / Math.PI) * 6.4 : 110) + 'px';
      $$('tr', tb).forEach((r) => r.classList.toggle('hit', ok && Math.abs(+r.dataset.s - best[0]) <= .25));
    };
    inp.addEventListener('input', up); up();
  }

  /* ---------- watch repair tracker (demo) ---------- */
  const tf = $('#trackForm');
  if (tf) {
    const STAGES = [['Received', 'Checked in at the counter and photographed.'], ['Inspected', 'Opened and assessed at the bench.'], ['Estimate approved', 'You approved the estimate by phone.'], ['In service', 'Movement cleaned, oiled and regulated.'], ['Testing', 'Timed in several positions over several days.'], ['Ready for pickup', 'Polished, sealed and waiting for you.']];
    const out = $('#trackOut');
    tf.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = tf.ticket.value.trim().toUpperCase();
      if (!/^[A-Z]{0,3}-?\d{3,6}$/.test(v)) { $('.hint', tf.parentElement).textContent = 'Ticket numbers look like JR-1896. Try that one to see a sample.'; return; }
      const n = [...v].reduce((a, c) => a + c.charCodeAt(0), 0); const at = v.endsWith('1896') ? 3 : n % STAGES.length;
      out.innerHTML = `<p class="kicker">Ticket ${esc(v)}</p><h3 class="h-serif">${at === STAGES.length - 1 ? 'Your watch is <em>ready.</em>' : 'Your watch is <em>with us.</em>'}</h3><p>A sample status for this concept. The live site would read from the store’s repair book.</p><ol class="track-steps">${STAGES.map(([t, d], i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><b>${t}</b><span>${d}</span></li>`).join('')}</ol>`;
      if (G) gsap.from($$('.track-steps li', out), { opacity: 0, x: -20, stagger: .08, duration: .8, ease: 'expo.out' });
    });
  }

  /* ---------- file drop (sell to us) ---------- */
  $$('.drop').forEach((d) => {
    const input = $('input[type=file]', d), th = d.parentElement.querySelector('.thumbs');
    const show = (files) => { th.innerHTML = ''; [...files].slice(0, 6).forEach((f) => { if (!f.type.startsWith('image/')) return; const im = new Image(); im.alt = ''; im.src = URL.createObjectURL(f); th.appendChild(im); }); };
    input.addEventListener('change', () => show(input.files));
    ['dragenter', 'dragover'].forEach((ev) => d.addEventListener(ev, (e) => { e.preventDefault(); d.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => d.addEventListener(ev, (e) => { e.preventDefault(); d.classList.remove('over'); }));
    d.addEventListener('drop', (e) => { try { input.files = e.dataTransfer.files; } catch {} show(e.dataTransfer.files); });
  });

  /* ---------- demo forms ---------- */
  $$('form[data-demo-form]').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const note = $('.form-note', f); let bad = false;
    $$('[required]', f).forEach((el) => { const ok = el.type === 'email' ? /\S+@\S+\.\S+/.test(el.value) : el.value.trim(); const fl = el.closest('.field'); if (fl) fl.classList.toggle('bad', !ok); if (!ok) bad = true; });
    if (bad) { note.textContent = 'Please complete the highlighted fields.'; return; }
    const name = (f.elements.name && f.elements.name.value.trim().split(' ')[0]) || '';
    note.textContent = f.dataset.thanks ? f.dataset.thanks.replace('{name}', name) : 'Thank you. You are on the list.';
    f.reset(); $$('.thumbs', f).forEach((t) => { t.innerHTML = ''; });
  }));

  /* ---------- appointment wizard ---------- */
  const wiz = $('#wizard');
  if (wiz) {
    const st = { reason: '', date: null, time: '', name: '', phone: '', email: '', notes: '' };
    const steps = $$('.step', wiz), prog = $$('.progress button', wiz);
    let at = 0, ready = false;
    const REASONS = { engagement: 'Engagement & bridal', jewelry: 'Fine jewelry', watch: 'Watch service', repair: 'Jewelry repair', appraisal: 'Appraisal', sell: 'Selling to us' };
    const fmtDate = (d) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    const sum = () => {
      const set = (k, v) => { const dd = $(`[data-sum=${k}]`); dd.textContent = v || 'Not chosen yet'; dd.classList.toggle('empty', !v); };
      set('reason', REASONS[st.reason]); set('date', st.date && fmtDate(st.date)); set('time', st.time); set('name', st.name);
      const items = vlGet().map(byId).filter(Boolean); const row = $('[data-sum=pieces]');
      row.textContent = items.length ? items.map((p) => p.name).join(', ') : 'None saved'; row.classList.toggle('empty', !items.length);
    };
    const mini = () => { const m = $('.vl-mini', wiz); const items = vlGet().map(byId).filter(Boolean); m.innerHTML = items.map((p) => `<img src="assets/img/${p.img}-${p.w[0]}.jpg" alt="${esc(p.name)}" title="${esc(p.name)}">`).join(''); m.previousElementSibling.hidden = !items.length; };
    document.addEventListener('vl:change', () => { sum(); mini(); });
    const go = (i) => {
      at = i; steps.forEach((s, k) => s.classList.toggle('on', k === i));
      prog.forEach((b, k) => { b.classList.toggle('done', k < i); b.classList.toggle('now', k === i); b.disabled = k >= i || i === steps.length - 1; });
      $$('.back', wiz).forEach((b) => { b.disabled = i === 0; });
      if (i === 3) review();
      if (ready) {
        const top = wiz.getBoundingClientRect().top + scrollY - 110;
        if (Math.abs(scrollY - top) > 160) window.__lenis ? __lenis.scrollTo(top, { duration: 1 }) : scrollTo({ top, behavior: 'smooth' });
      }
      sum();
    };
    prog.forEach((b, k) => b.addEventListener('click', () => { if (k < at) go(k); }));
    $$('.back', wiz).forEach((b) => b.addEventListener('click', () => go(Math.max(0, at - 1))));
    // 1 reason
    $$('input[name=reason]', wiz).forEach((r) => r.addEventListener('change', () => { st.reason = r.value; $('.step-err', steps[0]).textContent = ''; sum(); }));
    const piece = byId(params.get('piece') || '');
    const pre = params.get('topic') || (piece ? (['engagement', 'bands'].includes(piece.cat) ? 'engagement' : piece.cat === 'watches' ? 'jewelry' : 'jewelry') : params.get('from') === 'viewing' ? 'jewelry' : '');
    if (piece && !vlHas(piece.id)) vlToggle(piece.id);
    if (REASONS[pre]) { $(`input[name=reason][value=${pre}]`, wiz).checked = true; st.reason = pre; }
    $('[data-next="1"]', wiz).addEventListener('click', () => { if (!st.reason) { $('.step-err', steps[0]).textContent = 'Choose what your visit is for.'; return; } go(1); });
    // 2 calendar
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const first = new Date(today); first.setDate(first.getDate() + 1);
    const last = new Date(today); last.setDate(last.getDate() + 60);
    let view = new Date(first.getFullYear(), first.getMonth(), 1);
    const cal = $('.cal', wiz), slotsEl = $('.slots', wiz);
    const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const drawCal = () => {
      $('.cal-head b', wiz).textContent = view.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const [prev, next] = $$('.cal-nav button', wiz);
      prev.disabled = view <= new Date(first.getFullYear(), first.getMonth(), 1);
      next.disabled = new Date(view.getFullYear(), view.getMonth() + 1, 1) > last;
      const startPad = (new Date(view.getFullYear(), view.getMonth(), 1).getDay() + 6) % 7; // Monday first
      const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
      let h = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => `<span class="dow">${d}</span>`).join('') + '<span></span>'.repeat(startPad);
      for (let d = 1; d <= days; d++) {
        const dt = new Date(view.getFullYear(), view.getMonth(), d); const wd = dt.getDay();
        const ok = dt >= first && dt <= last && wd !== 0 && wd !== 6;
        const sel = st.date && dt.getTime() === st.date.getTime();
        h += `<button type="button" data-d="${dt.getTime()}" ${ok ? '' : 'disabled'} class="${dt.getTime() === today.getTime() ? 'today' : ''}" aria-pressed="${!!sel}" aria-label="${fmtDate(dt)}${ok ? '' : ', closed'}">${d}</button>`;
      }
      cal.innerHTML = h;
    };
    const drawSlots = () => {
      const title = $('.slots-title', wiz);
      if (!st.date) { slotsEl.innerHTML = ''; title.hidden = true; return; }
      title.hidden = false; title.textContent = 'Times on ' + fmtDate(st.date);
      const s = []; for (let m = 600; m <= 960; m += 30) s.push(m);
      const hh = hash(st.date.toDateString());
      slotsEl.innerHTML = s.map((m, i) => { const t = `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'am' : 'pm'}`; const taken = ((hh >> (i * 2)) & 7) === 0; return `<button type="button" ${taken ? 'disabled aria-label="' + t + ', taken"' : ''} aria-pressed="${st.time === t}">${t}</button>`; }).join('');
    };
    $$('.cal-nav button', wiz).forEach((b, k) => b.addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + (k ? 1 : -1), 1); drawCal(); }));
    cal.addEventListener('click', (e) => { const b = e.target.closest('button[data-d]'); if (!b || b.disabled) return; st.date = new Date(+b.dataset.d); st.time = ''; drawCal(); drawSlots(); sum(); });
    slotsEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; st.time = b.textContent; $('.step-err', steps[1]).textContent = ''; drawSlots(); sum(); });
    drawCal(); drawSlots();
    $('[data-next="2"]', wiz).addEventListener('click', () => { if (!st.date || !st.time) { $('.step-err', steps[1]).textContent = 'Choose a day and a time.'; return; } go(2); });
    // 3 details
    const df = $('#details');
    df.addEventListener('submit', (e) => e.preventDefault());
    ['name', 'phone', 'email', 'notes'].forEach((k) => df.elements[k].addEventListener('input', () => { st[k] = df.elements[k].value.trim(); sum(); }));
    $('[data-next="3"]', wiz).addEventListener('click', () => {
      let ok = true;
      const chk = (k, test) => { const f = df.elements[k].closest('.field'); const good = test(df.elements[k].value.trim()); f.classList.toggle('bad', !good); if (!good) ok = false; };
      chk('name', (v) => v.length > 1); chk('phone', (v) => v.replace(/\D/g, '').length >= 10); chk('email', (v) => !v || /\S+@\S+\.\S+/.test(v));
      $('.step-err', steps[2]).textContent = ok ? '' : 'Please check the highlighted fields. We call to confirm every appointment.';
      if (ok) go(3);
    });
    // 4 review + 5 done
    const review = () => {
      const items = vlGet().map(byId).filter(Boolean);
      $('#review').innerHTML = [['Visit', REASONS[st.reason]], ['Day', fmtDate(st.date)], ['Time', st.time + ', about an hour'], ['Name', st.name], ['Phone', st.phone], ['Email', st.email || '–'], ['Pieces to prepare', items.length ? items.map((p) => p.name).join(', ') : 'None'], ['Notes', st.notes || '–']].map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
    };
    $('[data-confirm]', wiz).addEventListener('click', () => {
      const [t, ap] = st.time.split(' '); let [h, m] = t.split(':').map(Number); if (ap === 'pm' && h !== 12) h += 12;
      const s = new Date(st.date); s.setHours(h, m); const e = new Date(s.getTime() + 3600e3);
      const z = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00`;
      const loc = '163 E Main St, Suite 100, Lexington, KY 40507';
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Joe Rosenberg Jewelers//Appointments//EN', 'BEGIN:VEVENT', 'UID:' + Date.now() + '@joerosenberg.com', 'DTSTAMP:' + z(new Date()), 'DTSTART;TZID=America/New_York:' + z(s), 'DTEND;TZID=America/New_York:' + z(e), 'SUMMARY:Joe Rosenberg Jewelers · ' + REASONS[st.reason], 'LOCATION:' + loc.replace(/,/g, '\\,'), 'DESCRIPTION:Private appointment. Call (859) 255-6877 to change it.', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      $('#icsLink').href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
      $('#gcalLink').href = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('Joe Rosenberg Jewelers · ' + REASONS[st.reason]) + '&dates=' + z(s) + '/' + z(e) + '&ctz=America/New_York&location=' + encodeURIComponent(loc);
      $('#doneName').textContent = st.name.split(' ')[0];
      $('#doneWhen').textContent = fmtDate(st.date) + ' at ' + st.time;
      go(4);
    });
    mini(); go(0); ready = true;
  }

  /* ---------- cursor ---------- */
  const cur = $('.cursor');
  if (matchMedia('(hover:hover) and (pointer:fine)').matches && cur) {
    let x = -100, y = -100, cx = x, cy = y; const lbl = $('em', cur);
    addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; });
    (function loop() { cx += (x - cx) * .2; cy += (y - cy) * .2; cur.style.transform = `translate3d(${cx}px,${cy}px,0)`; requestAnimationFrame(loop); })();
    document.addEventListener('pointerover', (e) => {
      const l = e.target.closest('[data-cursor]'); const btn = e.target.closest('.heart,.card-quick');
      const h = e.target.closest('a,button,label,select,summary,input[type=range]');
      const showL = l && !btn;
      cur.classList.toggle('label', !!showL); if (showL) lbl.textContent = l.dataset.cursor;
      cur.classList.toggle('hover', !showL && !!h);
      cur.classList.toggle('on-dark', !!e.target.closest('.dark,.atelier,.phero:not(.light),.footer,.house,.owner-card,.announce'));
    });
  }

  /* ---------- curtain, smooth scroll, motion ---------- */
  const curtain = $('.curtain');
  if (!G) { curtain.remove(); body.classList.remove('loading'); return; }
  gsap.registerPlugin(ScrollTrigger);

  if (window.Lenis) {
    const lenis = window.__lenis = new Lenis({ duration: 1.2, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]'); if (!a || a.getAttribute('href') === '#') return;
      const t = document.querySelector(a.getAttribute('href')); if (!t) return; e.preventDefault(); lenis.scrollTo(t, { offset: -80, duration: 1.4 });
    });
  }

  const internal = (a) => a && a.href && a.origin === location.origin && !a.hasAttribute('download') && a.target !== '_blank' && !(a.getAttribute('href') || '').startsWith('#') && (a.pathname !== location.pathname || a.search !== location.search);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a'); if (!internal(a) || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); setDrawer(false); setPanel(false);
    gsap.timeline().set(curtain, { yPercent: 100, display: 'flex' }).set('.curtain img, .curtain-text', { opacity: 0 }).set('.curtain-line i', { scaleX: 0 })
      .to(curtain, { yPercent: 0, duration: .75, ease: 'expo.inOut' })
      .to('.curtain img', { opacity: 1, duration: .3 }, '-=.2')
      .add(() => { location.href = a.href; });
  });
  addEventListener('pageshow', (e) => { if (e.persisted) gsap.set(curtain, { display: 'none' }); });

  let first = true; try { first = !sessionStorage.getItem('jr-seen'); sessionStorage.setItem('jr-seen', '1'); } catch {}
  const intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
  if (first) {
    intro.to('.curtain img', { opacity: 1, duration: .9 })
      .to('.curtain-line i', { scaleX: 1, duration: 1, ease: 'power3.inOut' }, '-=.5')
      .to('.curtain-text', { opacity: 1, duration: .7 }, '-=.7')
      .to(curtain, { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, '+=.15');
  } else {
    intro.set('.curtain img', { opacity: 1 }).to(curtain, { yPercent: -100, duration: .9, ease: 'expo.inOut' }, '+=.05');
  }
  intro.add(() => {
    body.classList.remove('loading'); gsap.set(curtain, { display: 'none' });
    if (location.hash && window.__lenis) { const t = document.querySelector(location.hash); if (t) __lenis.scrollTo(t, { offset: -80, duration: 1.2 }); }
  });
  const T = '-=.55';
  if ($('.hero')) {
    intro.to('.hero-media img', { scale: 1.02, duration: 3, ease: 'power3.out' }, T)
      .to('.hero .lines .ln>span', { y: 0, duration: 1.5, stagger: .1 }, '<.1')
      .to('.hero .hero-in', { opacity: 1, y: 0, duration: 1.2, stagger: .1 }, '<.5');
    gsap.to('.hero-media', { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero-copy', { yPercent: -18, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: '25% top', end: 'bottom top', scrub: true } });
  }
  if ($('.phero')) {
    if ($('.phero-media img')) intro.to('.phero-media img', { scale: 1, duration: 2.6, ease: 'power3.out' }, T);
    intro.to('.phero .lines .ln>span', { y: 0, duration: 1.4, stagger: .09 }, $('.phero-media img') ? '<.1' : T)
      .to('.phero .hero-in', { opacity: 1, y: 0, duration: 1.1, stagger: .08 }, '<.4');
    if ($('.phero-media')) gsap.to('.phero-media', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.phero', start: 'top top', end: 'bottom top', scrub: true } });
  }
  if ($('.nf')) intro.to('.nf .lines .ln>span', { y: 0, duration: 1.4, stagger: .09 }, T).to('.nf .hero-in', { opacity: 1, y: 0, duration: 1, stagger: .08 }, '<.3');

  // line headings elsewhere
  $$('.lines').forEach((h) => { if (h.closest('.hero,.phero,.nf')) return; gsap.to($$('.ln>span', h), { y: 0, duration: 1.4, stagger: .08, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 88%' } }); });
  // reveals
  $$('main .kicker, main h2.h-display:not(.lines), main .h-serif:not(.lines), main .lead, .rv').forEach((el) => {
    if (el.closest('.hero,.phero,.nf,.qv,.vl-panel,.cs-panel,.track-out,.step,.hero-in') || el.classList.contains('hero-in')) { el.classList.remove('rv'); return; }
    el.classList.add('rv');
  });
  ScrollTrigger.batch('.js .rv', { start: 'top 92%', onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.3, stagger: .08, ease: 'expo.out', overwrite: true }) });
  $$('.rv-img').forEach((el) => {
    gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 88%' } })
      .to(el, { clipPath: 'inset(0% 0 0 0)', duration: 1.6, ease: 'expo.inOut' })
      .to($('img', el), { scale: 1, duration: 2, ease: 'expo.out' }, '<.1');
  });
  // parallax
  $$('[data-par]').forEach((el) => { const a = +el.dataset.par || 8; gsap.fromTo(el, { yPercent: -a }, { yPercent: a, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }); });
  // statement words
  if (window.SplitText && $('.intro-text')) {
    const sp = new SplitText('.intro-text', { type: 'words' });
    gsap.set(sp.words, { opacity: .13 });
    gsap.to(sp.words, { opacity: 1, stagger: .05, ease: 'none', scrollTrigger: { trigger: '.intro', start: 'top 72%', end: 'bottom 80%', scrub: true } });
  }
  // counters
  $$('[data-count]').forEach((el) => { const to = +el.dataset.count, o = { v: 0 }; el.textContent = '0' + (el.dataset.suffix || ''); gsap.to(o, { v: to, duration: 2.2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' }, onUpdate: () => { el.textContent = Math.round(o.v) + (el.dataset.suffix || ''); } }); });
  // outlined numerals drift
  $$('.her-num').forEach((el) => gsap.fromTo(el, { xPercent: 6 }, { xPercent: -10, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
  // timeline progress
  if ($('.timeline')) gsap.fromTo('.tl-progress', { height: 0 }, { height: '100%', ease: 'none', scrollTrigger: { trigger: '.timeline', start: 'top 60%', end: 'bottom 60%', scrub: true } });
  // footer wordmark
  gsap.from('.foot-word span, .foot-word em', { yPercent: 60, opacity: 0, duration: 1.6, stagger: .12, ease: 'expo.out', scrollTrigger: { trigger: '.foot-word', start: 'top 95%' } });
  // pinned featured rail
  ScrollTrigger.matchMedia({
    '(min-width: 901px)': () => {
      const r = $('.rail-sec #featuredRail'); if (!r) return;
      const dist = () => r.scrollWidth - innerWidth;
      gsap.to(r, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '.rail-sec', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true, onUpdate: (s) => gsap.set('.rail-progress i', { scaleX: s.progress }) } });
    },
  });
  addEventListener('load', () => ScrollTrigger.refresh());
})();
