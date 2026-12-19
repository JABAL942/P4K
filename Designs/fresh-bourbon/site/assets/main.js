/* Fresh Bourbon concept: motion and interaction (GSAP + ScrollTrigger + SplitText + Lenis) */
(() => {
  gsap.registerPlugin(ScrollTrigger, SplitText);

  const body = document.body;
  const bottle = window.__bottle || { x: 0, y: 0, scale: 1, fill: 0.8, opacity: 1, rotY: 0, spin: 1 };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ---------- Smooth scroll ----------
  const lenis = new Lenis({ duration: 1.25, smoothWheel: !reduce });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();

  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const el = id === '#top' ? 0 : document.querySelector(id);
      if (el === null) return;
      e.preventDefault();
      lenis.scrollTo(el, { duration: 1.8 });
    });
  });

  // ---------- Text splitting ----------
  const heroTitle = new SplitText('.hero__title', { type: 'lines,words', mask: 'lines', linesClass: 'line' });
  const reserveTitle = new SplitText('.reserve__title', { type: 'lines,words', mask: 'lines', linesClass: 'line' });
  const lineTitles = gsap.utils.toArray('.split-lines').map((el) => new SplitText(el, { type: 'lines', mask: 'lines', linesClass: 'line' }));
  const storyWords = new SplitText('.scrub-words', { type: 'words', wordsClass: 'word' });

  gsap.set(heroTitle.words, { yPercent: 110 });
  gsap.set('.reveal-up', { y: 30, autoAlpha: 0 });
  gsap.set('.nav', { y: -30, autoAlpha: 0 });

  // ---------- Loader → age gate → intro ----------
  const counter = { v: 0 };
  const num = document.querySelector('.loader__num');
  const fill = document.querySelector('.loader__fill');
  const loadTl = gsap.timeline({ paused: true });
  loadTl.to(counter, {
    v: 100, duration: reduce ? 0.3 : 1.8, ease: 'power2.inOut',
    onUpdate: () => { num.textContent = Math.round(counter.v); fill.style.height = counter.v + '%'; },
  });

  Promise.all([document.fonts.ready, new Promise((r) => setTimeout(r, 200))]).then(() => {
    loadTl.play().then(() => {
      gsap.to('.loader', {
        yPercent: -100, duration: 1.1, ease: 'expo.inOut',
        onComplete: () => {
          document.querySelector('.loader').remove();
          body.classList.remove('is-loading');
          if (sessionStorage.getItem('fb-age') === 'ok') intro();
          else openGate();
        },
      });
    });
  });

  function openGate() {
    body.classList.add('is-gated');
    gsap.set(bottle, { fill: 0, scale: 0.7, opacity: 0.35 });
    gsap.to('.gate', { autoAlpha: 1, duration: 0.8 });
    gsap.from('.gate__inner > *', { y: 30, autoAlpha: 0, stagger: 0.08, duration: 1, ease: 'expo.out', delay: 0.1 });
  }
  document.querySelector('[data-gate="yes"]').addEventListener('click', () => {
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') DeviceOrientationEvent.requestPermission().catch(() => {});
    sessionStorage.setItem('fb-age', 'ok');
    gsap.to('.gate', { autoAlpha: 0, duration: 0.7, onComplete: () => { document.querySelector('.gate').remove(); body.classList.remove('is-gated'); } });
    intro();
  });
  document.querySelector('[data-gate="no"]').addEventListener('click', () => {
    document.querySelector('.gate__title').innerHTML = 'Come back <em>when you’re 21.</em>';
    document.querySelector('.gate__actions').remove();
  });

  function intro() {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, onComplete: () => lenis.start() });
    tl.fromTo(bottle, { scale: 0.6, opacity: 0, y: -0.6 }, { scale: 1, opacity: 1, y: 0, duration: 2.2, ease: 'power3.out' }, 0)
      .fromTo(bottle, { fill: 0 }, { fill: 0.96, duration: 3.4, ease: 'power1.inOut' }, 0.5)
      .fromTo(bottle, { rotY: -0.9 }, { rotY: 0, duration: 2.8, ease: 'power3.out' }, 0)
      .to('.nav', { y: 0, autoAlpha: 1, duration: 1.2 }, 0.4)
      .to(heroTitle.words, { yPercent: 0, duration: 1.6, stagger: 0.08 }, 0.5)
      .to('.reveal-up', { y: 0, autoAlpha: 1, duration: 1.4, stagger: 0.1 }, 0.9);
    lenis.start();
  }

  // ---------- Nav state ----------
  ScrollTrigger.create({ start: 60, onUpdate: (s) => document.querySelector('.nav').classList.toggle('is-scrolled', s.scroll() > 60) });

  // Hero copy drifts up as you leave
  gsap.to('.hero__copy', { yPercent: -18, autoAlpha: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  // ---------- Story: words light up ----------
  gsap.to(storyWords.words, {
    opacity: 1, stagger: 0.1, ease: 'none',
    scrollTrigger: { trigger: '.story__text', start: 'top 80%', end: 'bottom 45%', scrub: true },
  });
  gsap.from('.story__sign', { y: 40, autoAlpha: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.story__sign', start: 'top 90%' } });

  // ---------- Craft: pinned horizontal scroll ----------
  const track = document.querySelector('.craft__track');
  const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
  const craftTween = gsap.to(track, {
    x: () => -distance(), ease: 'none',
    scrollTrigger: {
      trigger: '.craft', start: 'top top', end: () => '+=' + distance(), pin: '.craft__pin', scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
    },
  });
  gsap.to('.craft__progress span', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.craft', start: 'top top', end: () => '+=' + distance(), scrub: true } });

  document.querySelectorAll('.panel').forEach((panel) => {
    const paths = panel.querySelectorAll('.draw path, .draw circle, .draw ellipse');
    paths.forEach((p) => { const l = p.getTotalLength(); p.style.strokeDasharray = l; p.style.strokeDashoffset = l; });
    const st = { trigger: panel, containerAnimation: craftTween, start: 'left 95%' };
    gsap.to(paths, { strokeDashoffset: 0, duration: 2.2, stagger: 0.06, ease: 'power2.inOut', scrollTrigger: st });
    gsap.from(panel.querySelectorAll('h3, p'), { y: 30, autoAlpha: 0, duration: 1.2, stagger: 0.1, ease: 'expo.out', scrollTrigger: st });
  });

  // ---------- Bottle choreography across sections ----------
  // Each stage is a fromTo with explicit values, so jumping around the page always lands on the right pose.
  const stage = (selector, from, to, start = 'top bottom', end = 'top top') =>
    gsap.fromTo(bottle, from, { ...to, ease: 'none', immediateRender: false, scrollTrigger: { trigger: selector, start, end, scrub: 1.2 } });

  stage('.story', { x: 1.35, scale: 1, rotY: 0 }, { x: -2.9, scale: 0.85, rotY: 0.35 });
  stage('.craft', { x: -2.9, scale: 0.85, rotY: 0.35 }, { x: 0, scale: 0.7, rotY: -0.3 });
  stage('.craft', { opacity: 1 }, { opacity: 0.14 }, 'top bottom', 'top 55%');
  stage('.numbers', { opacity: 0.14 }, { opacity: 0 }, 'top bottom', 'top 40%');
  stage('.reserve', { x: 0, y: 0, scale: 0.7, opacity: 0, rotY: -0.3 }, { x: 0, y: 1.5, scale: 0.5, opacity: 1, rotY: 0 }, 'top 70%', 'top top');
  stage('.footer', { y: 1.5 }, { y: 5 }, 'top bottom', 'top top');

  // ---------- Counters ----------
  document.querySelectorAll('[data-count]').forEach((el) => {
    const end = +el.dataset.count;
    const o = { v: end > 1000 ? end - 60 : 0 };
    el.textContent = Math.round(o.v);
    gsap.to(o, {
      v: end, duration: 2.4, ease: 'power3.out',
      onUpdate: () => { el.textContent = Math.round(o.v); },
      scrollTrigger: { trigger: el, start: 'top 85%' },
    });
  });
  gsap.from('.stat', { y: 50, autoAlpha: 0, stagger: 0.12, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.numbers', start: 'top 75%' } });

  // ---------- Line reveals ----------
  lineTitles.forEach((s) => {
    gsap.from(s.lines, { yPercent: 105, duration: 1.4, stagger: 0.12, ease: 'expo.out', scrollTrigger: { trigger: s.lines[0].parentNode, start: 'top 85%' } });
  });
  gsap.from(reserveTitle.words, { yPercent: 110, duration: 1.6, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: '.reserve__title', start: 'top 88%' } });
  gsap.from('.product', { y: 90, autoAlpha: 0, duration: 1.5, stagger: 0.12, ease: 'expo.out', scrollTrigger: { trigger: '.collection__grid', start: 'top 85%' } });
  gsap.from('.collection__intro', { y: 30, autoAlpha: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.collection__intro', start: 'top 90%' } });
  gsap.from('.cocktail', { y: 90, autoAlpha: 0, duration: 1.5, stagger: 0.14, ease: 'expo.out', scrollTrigger: { trigger: '.cocktails__grid', start: 'top 85%' } });
  gsap.from('.cocktail__media img', { scale: 1.25, duration: 2.2, stagger: 0.14, ease: 'expo.out', scrollTrigger: { trigger: '.cocktails__grid', start: 'top 85%' } });
  gsap.utils.toArray('.experiences .card').forEach((c, i) => {
    gsap.from(c, { y: 80, autoAlpha: 0, duration: 1.4, delay: i * 0.1, ease: 'expo.out', scrollTrigger: { trigger: '.exp__grid', start: 'top 85%' } });
  });
  gsap.utils.toArray('.visit__copy > *, .reserve__form, .accolade__ring').forEach((el) => {
    gsap.from(el, { y: 40, autoAlpha: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
  });
  gsap.from('.visit__map', { scale: 0.85, autoAlpha: 0, rotate: -8, duration: 1.8, ease: 'expo.out', scrollTrigger: { trigger: '.visit__map', start: 'top 85%' } });
  gsap.from('.footer__brand', { yPercent: 40, autoAlpha: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.footer', start: 'top 85%' } });

  // ---------- Pointer niceties ----------
  if (fine && !reduce) {
    const cursor = document.querySelector('.cursor');
    const dot = cursor.querySelector('.cursor__dot');
    const ring = cursor.querySelector('.cursor__ring');
    const dx = gsap.quickTo(dot, 'x', { duration: 0.1 }), dy = gsap.quickTo(dot, 'y', { duration: 0.1 });
    const rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' }), ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
    window.addEventListener('pointermove', (e) => { dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); });
    document.querySelectorAll('[data-tilt]').forEach((el) => {
      el.addEventListener('pointerenter', () => cursor.classList.add('is-hover'));
      el.addEventListener('pointerleave', () => cursor.classList.remove('is-hover'));
    });

    // Magnetic buttons
    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      const mx = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1,0.4)' });
      const my = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1,0.4)' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - r.left - r.width / 2) * 0.3);
        my((e.clientY - r.top - r.height / 2) * 0.4);
      });
      el.addEventListener('pointerleave', () => { mx(0); my(0); });
    });

    // 3D tilt cards
    document.querySelectorAll('[data-tilt]').forEach((card) => {
      const rX = gsap.quickTo(card, 'rotationX', { duration: 0.8, ease: 'power3' });
      const rY = gsap.quickTo(card, 'rotationY', { duration: 0.8, ease: 'power3' });
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        rY((px - 0.5) * 14); rX((0.5 - py) * 12);
        card.style.setProperty('--mx', px * 100 + '%');
        card.style.setProperty('--my', py * 100 + '%');
      });
      card.addEventListener('pointerleave', () => { rX(0); rY(0); });
    });
  }

  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
