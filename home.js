'use strict';
/* Home page behaviour: the header line, the phone stage, scroll reveals and the copy button.
   The page reads fine without this file; it only adds movement. */
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onMotionChange = handler => {   // Safari before 14 only has addListener
    if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', handler);
    else if (reduceMotion.addListener) reduceMotion.addListener(handler);
  };

  /* What is already on screen stays as it is; only what comes later fades in. */
  const revealItems = document.querySelectorAll('[data-reveal]');
  revealItems.forEach(item => {
    if (item.getBoundingClientRect().top < window.innerHeight) item.classList.add('is-in');
  });
  document.documentElement.classList.add('js');

  /* ── Header: draw its bottom line once the page has scrolled ── */
  const header = document.querySelector('[data-header]');
  if (header) {
    const mark = () => header.classList.toggle('is-stuck', window.scrollY > 4);
    window.addEventListener('scroll', mark, { passive: true });
    mark();
  }

  /* ── Scroll reveal ── */
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const observer = new IntersectionObserver(entries => {
      let order = 0;
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.style.setProperty('--reveal-delay', `${Math.min(order, 8) * 70}ms`);
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
        order += 1;
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    revealItems.forEach(item => { if (!item.classList.contains('is-in')) observer.observe(item); });
  } else {
    revealItems.forEach(item => item.classList.add('is-in'));
  }

  /* ── Phone stage ── */
  const stage = document.querySelector('[data-stage]');
  if (stage) {
    const slides = [...stage.querySelectorAll('.device__screen img')];
    const name = stage.querySelector('[data-stage-name]');
    const index = stage.querySelector('[data-stage-index]');
    const live = stage.querySelector('[data-stage-live]');
    const toggle = stage.querySelector('[data-stage-toggle]');
    const interval = 5000;
    let current = 0;
    let timer = null;
    let userPaused = reduceMotion.matches;
    let visible = true;

    stage.style.setProperty('--stage-interval', `${interval}ms`);

    const load = slide => {
      if (!slide.dataset.src) return;
      slide.src = slide.dataset.src;
      delete slide.dataset.src;
    };

    const show = (next, announce) => {
      next = (next + slides.length) % slides.length;
      load(slides[next]);
      load(slides[(next + 1) % slides.length]);
      load(slides[(next - 1 + slides.length) % slides.length]);
      slides.forEach((slide, i) => {
        slide.classList.toggle('is-active', i === next);
        if (i === next) slide.removeAttribute('aria-hidden');
        else slide.setAttribute('aria-hidden', 'true');
      });
      current = next;
      name.textContent = slides[next].dataset.name;
      index.textContent = String(next + 1).padStart(2, '0');
      // Screen readers hear a change only when the visitor asked for it, not on every automatic step.
      if (live) live.textContent = announce ? `${slides[next].dataset.name}, ${next + 1} / ${slides.length}` : '';
    };

    const stop = () => {
      window.clearTimeout(timer);
      timer = null;
      stage.classList.remove('is-playing');
    };

    const play = () => {
      stop();
      if (userPaused || !visible || document.hidden) return;
      void stage.offsetWidth;   // restart the progress line
      stage.classList.add('is-playing');
      timer = window.setTimeout(() => { show(current + 1, false); play(); }, interval);
    };

    const setPaused = paused => {
      userPaused = paused;
      stage.classList.toggle('is-paused', paused);
      toggle.setAttribute('aria-label', paused ? stage.dataset.labelPlay : stage.dataset.labelPause);
      play();
    };

    stage.querySelector('[data-stage-prev]').addEventListener('click', () => { show(current - 1, true); play(); });
    stage.querySelector('[data-stage-next]').addEventListener('click', () => { show(current + 1, true); play(); });
    toggle.addEventListener('click', () => setPaused(!userPaused));

    // Swipe sideways on the phone to change screens.
    let startX = null;
    const screen = stage.querySelector('.device__screen');
    screen.addEventListener('pointerdown', event => { startX = event.clientX; });
    screen.addEventListener('pointerup', event => {
      if (startX === null) return;
      const moved = event.clientX - startX;
      startX = null;
      if (Math.abs(moved) < 40) return;
      show(current + (moved < 0 ? 1 : -1), true);
      play();
    });
    screen.addEventListener('pointercancel', () => { startX = null; });

    document.addEventListener('visibilitychange', play);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; play(); }).observe(stage);
    }
    onMotionChange(event => setPaused(event.matches));

    load(slides[1 % slides.length]);
    // The last screen is what "previous" shows first, so fetch it once the page has settled.
    const loadLast = () => load(slides[slides.length - 1]);
    if (document.readyState === 'complete') loadLast();
    else window.addEventListener('load', loadLast, { once: true });
    setPaused(userPaused);
  }

  /* ── Copy the email address ── */
  document.querySelectorAll('[data-copy]').forEach(button => {
    const status = (button.closest('section') || document).querySelector('[data-copy-status]');
    let reset = null;
    button.addEventListener('click', async () => {
      let message = button.dataset.copied;
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
      } catch (_) {
        message = button.dataset.copyFailed;
      }
      if (!status) return;
      status.textContent = message;
      window.clearTimeout(reset);
      reset = window.setTimeout(() => { status.textContent = ''; }, 4000);
    });
  });
})();
