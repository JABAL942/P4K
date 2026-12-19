// Joe Rosenberg concept (editorial edition): loader, smooth scroll, reveals, pinned collection rail.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasG = window.gsap && window.ScrollTrigger;
  const body = document.body;

  // wrap hero lines for the mask reveal
  document.querySelectorAll('.hero-title .line').forEach((l) => { l.innerHTML = '<span>' + l.innerHTML + '</span>'; });
  // mark generic reveal targets
  document.querySelectorAll('.kicker:not(.hero-in), section h2, .split-copy p, .facts, .split-copy .btn, .her-copy p, .her-photo, .her-line li, .atelier p, .atelier-list, .atelier .btn, .row, .appt-left p, .appt-form, .visit address, .hours, .visit-cta, .brands, .statement-sign')
    .forEach((el) => el.classList.add('rv'));
  if (hasG && !reduce) document.documentElement.classList.add('js');

  // nav
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // drawer
  const burger = document.querySelector('.burger'), drawer = document.getElementById('drawer');
  const setDrawer = (o) => { burger.setAttribute('aria-expanded', o); drawer.classList.toggle('open', o); drawer.setAttribute('aria-hidden', !o); };
  burger.addEventListener('click', () => setDrawer(burger.getAttribute('aria-expanded') !== 'true'));
  drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setDrawer(false)));

  // demo form
  const form = document.getElementById('apptForm');
  form.addEventListener('submit', (e) => {
    e.preventDefault(); const note = form.querySelector('.form-note');
    const name = form.name.value.trim();
    if (!name || !form.contact.value.trim()) { note.textContent = 'Please share your name and a way to reach you.'; return; }
    note.textContent = `Thank you, ${name.split(' ')[0]}. We will call to confirm your ${form.topic.value.toLowerCase()} appointment.`;
    form.reset();
  });

  // cursor
  const cur = document.querySelector('.cursor');
  if (matchMedia('(hover:hover) and (pointer:fine)').matches && cur) {
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
    addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; });
    (function loop() { cx += (x - cx) * 0.18; cy += (y - cy) * 0.18; cur.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(loop); })();
    document.querySelectorAll('a,button,.pcard,.chips label').forEach((el) => {
      el.addEventListener('pointerenter', () => cur.classList.add('big')); el.addEventListener('pointerleave', () => cur.classList.remove('big'));
    });
  }

  const loader = document.querySelector('.loader');
  if (!hasG || reduce) { loader.remove(); body.classList.remove('loading'); return; }
  gsap.registerPlugin(ScrollTrigger);

  // smooth scroll
  let lenis;
  if (window.Lenis) {
    lenis = new Lenis({ duration: 1.25, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const t = document.querySelector(a.getAttribute('href')); if (!t) return; e.preventDefault(); lenis.scrollTo(t, { offset: 0, duration: 1.6 });
    }));
  }

  // loader -> hero
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.to('.loader-logo', { opacity: 1, duration: 1 })
    .to('.loader-line i', { scaleX: 1, duration: 1.1, ease: 'power3.inOut' }, '-=.6')
    .to('.loader-text', { opacity: 1, duration: .8 }, '-=.8')
    .to('.loader', { yPercent: -100, duration: 1.2, ease: 'expo.inOut', onComplete: () => { loader.remove(); body.classList.remove('loading'); } }, '+=.2')
    .to('.hero-media img', { scale: 1, duration: 2.6, ease: 'power3.out' }, '-=1')
    .to('.hero-title .line>span', { y: 0, duration: 1.4, stagger: .1 }, '-=2.2')
    .to('.hero-in', { opacity: 1, y: 0, duration: 1.2, stagger: .12 }, '-=1.4');

  // hero parallax on scroll
  gsap.to('.hero-media', { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero-copy', { yPercent: -12, opacity: .2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  // statement: words light up as you read
  if (window.SplitText) {
    const st = new SplitText('.statement-text', { type: 'words' });
    gsap.set(st.words, { opacity: .14 });
    gsap.to(st.words, { opacity: 1, stagger: .05, ease: 'none', scrollTrigger: { trigger: '.statement', start: 'top 70%', end: 'bottom 75%', scrub: true } });
  }

  // reveals
  gsap.utils.toArray('.rv').forEach((el) => gsap.to(el, { opacity: 1, y: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } }));

  // image parallax
  gsap.utils.toArray('.split-img .par, .atelier-media').forEach((el) => gsap.fromTo(el, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
  gsap.utils.toArray('.visit-img img').forEach((el) => gsap.fromTo(el, { scale: 1.15 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } }));
  gsap.to('.her-year', { yPercent: 25, ease: 'none', scrollTrigger: { trigger: '.heritage', start: 'top bottom', end: 'bottom top', scrub: true } });

  // pinned horizontal collection rail on wide screens
  ScrollTrigger.matchMedia({
    '(min-width: 861px)': () => {
      const track = document.querySelector('.htrack');
      const dist = () => track.scrollWidth - innerWidth;
      gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '.collections', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true } });
    },
  });

  // footer wordmark rises
  gsap.from('.foot-word', { yPercent: 40, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.footer', start: 'top 85%' } });
})();
