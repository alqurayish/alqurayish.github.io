(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Scroll reveals. Below-the-fold items are tied to scroll position with a CSS
  // scroll-driven animation where supported; everything else (items already in
  // view, older browsers) fades in once via IntersectionObserver.
  root.classList.add('reveal-ready'); // cancels the CSS failsafe
  const reveals = [...document.querySelectorAll('.reveal')];
  const belowFold = (el) => el.getBoundingClientRect().top >= window.innerHeight;
  if (!reduceMotion && window.CSS && CSS.supports('animation-timeline: view()')) {
    const linked = reveals.filter((el) => {
      if (!belowFold(el)) return false;
      const cs = getComputedStyle(el);
      return cs.animationName === 'none' && cs.translate === 'none';
    });
    linked.forEach((el) => { el.style.transition = 'none'; el.classList.add('is-visible', 'reveal-scroll'); });
    if (linked.length) void document.body.offsetHeight;
    linked.forEach((el) => { el.style.transition = ''; });
  }
  const pending = reveals.filter((el) => !el.classList.contains('is-visible'));
  if ('IntersectionObserver' in window) {
    const groups = new Map();
    pending.forEach((el) => {
      const i = groups.get(el.parentElement) || 0;
      el.style.setProperty('--stagger', `${Math.min(i, 2) * 100}ms`);
      groups.set(el.parentElement, i + 1);
    });
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -40px 0px', threshold: 0.12 });
    pending.forEach((el) => io.observe(el));
  } else {
    pending.forEach((el) => el.classList.add('is-visible'));
  }

  // Smooth (inertia) scrolling with Lenis. Wheel input only: touch keeps native
  // scrolling. One instance for the page, driven by Lenis' own single frame loop.
  // A fixed-length ease-out makes every scroll finish cleanly instead of
  // creeping the last few pixels.
  if (!reduceMotion && typeof window.Lenis === 'function' && !window.__lenis) {
    const lenis = new window.Lenis({
      autoRaf: true,
      duration: 1,
      easing: (t) => 1 - Math.pow(1 - t, 4), // easeOutQuart
      smoothWheel: true,
      syncTouch: false,
      allowNestedScroll: true,
    });
    window.__lenis = lenis;
    window.addEventListener('pagehide', (e) => { if (!e.persisted) lenis.destroy(); });

    // In-page anchor links glide to their section, keeping the scroll-padding offset
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target.closest && e.target.closest('a[href*="#"]');
      if (!link || link.classList.contains('skip-link') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search) return;
      const id = decodeURIComponent(url.hash.slice(1));
      const target = id && document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      const offset = (parseFloat(getComputedStyle(root).scrollPaddingTop) || 0)
        + (parseFloat(getComputedStyle(target).scrollMarginTop) || 0);
      lenis.scrollTo(target, { offset: -offset, force: true });
      if (location.hash !== url.hash) history.pushState(null, '', url.hash);
    });
  }

  // Approach stepper: steps light up in sequence once when the section is in view.
  // CSS only dims steps under prefers-reduced-motion: no-preference, so with reduced
  // motion (or no JS) all steps simply show lit.
  document.querySelectorAll('[data-stepper]').forEach((stepper) => {
    const light = () => stepper.classList.add('is-lit');
    if (reduceMotion || !('IntersectionObserver' in window)) { light(); return; }
    const io = new IntersectionObserver((entries, obs) => {
      if (entries.some((e) => e.isIntersecting)) { light(); obs.disconnect(); }
    }, { threshold: 0.5 });
    io.observe(stepper);
  });

  // Print: expand case studies so they appear on paper
  const opened = [];
  window.addEventListener('beforeprint', () => {
    document.querySelectorAll('details.case:not([open])').forEach((d) => { d.open = true; opened.push(d); });
  });
  window.addEventListener('afterprint', () => {
    opened.splice(0).forEach((d) => { d.open = false; });
  });
  document.querySelectorAll('[data-print]').forEach((btn) => btn.addEventListener('click', () => window.print()));

  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Pointer spotlight on glass cards
  if (finePointer) {
    document.querySelectorAll('.pillar, .role-body, .product, .work-card, .skill-card, .cred-block, .glance, .contact-inner, .hero-card').forEach((card) => {
      card.classList.add('spot');
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    });
  }

  // Subtle 3D tilt on the portrait
  const frame = document.querySelector('.portrait-frame');
  if (frame && finePointer && !reduceMotion) {
    frame.addEventListener('pointermove', (e) => {
      const r = frame.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      frame.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg)`;
    });
    frame.addEventListener('pointerleave', () => { frame.style.transform = ''; });
  }
})();
