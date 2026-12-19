// Joe Rosenberg concept: nav, drawer, reveals, counters, demo form.
(() => {
  const doc = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = window.gsap && window.ScrollTrigger;
  if (hasGsap && !reduce) doc.classList.add('js');

  // nav state
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 30);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // drawer
  const burger = document.querySelector('.burger');
  const drawer = document.getElementById('drawer');
  const setDrawer = (open) => {
    burger.setAttribute('aria-expanded', open); drawer.classList.toggle('open', open);
    drawer.setAttribute('aria-hidden', !open); document.body.style.overflow = open ? 'hidden' : '';
  };
  burger.addEventListener('click', () => setDrawer(burger.getAttribute('aria-expanded') !== 'true'));
  drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setDrawer(false)));

  // iOS motion permission for the tilt effect, asked on first tap
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    addEventListener('touchend', function ask() {
      DeviceOrientationEvent.requestPermission().catch(() => {}); removeEventListener('touchend', ask);
    }, { once: true });
  }

  // demo form
  const form = document.getElementById('apptForm');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const note = form.querySelector('.form-note');
    if (!form.name.value.trim() || !form.contact.value.trim()) { note.textContent = 'Please add your name and a way to reach you.'; return; }
    note.textContent = `Thank you, ${form.name.value.trim().split(' ')[0]}. We will be in touch to confirm your visit.`;
    form.reset();
  });

  if (!hasGsap || reduce) return;
  gsap.registerPlugin(ScrollTrigger);

  // hero intro
  gsap.to('.hero .reveal', { opacity: 1, y: 0, duration: 1.4, ease: 'expo.out', stagger: 0.12, delay: 0.2 });

  // section reveals
  gsap.utils.toArray('.reveal').forEach((el) => {
    if (el.closest('.hero')) return;
    gsap.to(el, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
  });

  // big 1896 drifts
  gsap.to('.year-big', { yPercent: 30, ease: 'none', scrollTrigger: { trigger: '.heritage', start: 'top bottom', end: 'bottom top', scrub: true } });

  // counters
  document.querySelectorAll('[data-count]').forEach((el) => {
    const end = +el.dataset.count; const suffix = el.textContent.replace(/[0-9]/g, '');
    const o = { v: 0 };
    gsap.to(o, { v: end, duration: 2, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 90%' }, onUpdate: () => { el.textContent = Math.round(o.v) + suffix; } });
  });

  // atelier dial turns with scroll
  gsap.to('.dial-ring', { rotate: 120, ease: 'none', scrollTrigger: { trigger: '.atelier', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.fromTo('.atelier-img img', { scale: 1.4 }, { scale: 1.2, ease: 'none', scrollTrigger: { trigger: '.atelier', start: 'top bottom', end: 'bottom top', scrub: true } });
})();
