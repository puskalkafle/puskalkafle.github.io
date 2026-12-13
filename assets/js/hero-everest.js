/* ---------- hero: Everest at last light ----------
   Three levels, each one the fallback for the next:

     1. a plain <img>                       no JS, reduced motion, data saver
     2. + drifting mist (CSS) and a few     no WebGL2, software rendering,
        pixels of pointer / scroll            or a GPU that cannot keep up
        parallax (this file)
     3. the live scene (everest-scene.js)   everyone else: real 3D terrain,
                                            moving cloud, a camera that follows
                                            the pointer and the scroll

   The live scene is loaded after the page, starts on the exact frame of the
   picture and fades in over it, so there is never an empty hero.
   Which level is showing is written on the section as data-everest="still|live"
   (with the reason in data-everest-note), for CSS hooks and for debugging.
   To switch the live scene off for good, put data-scene="off" on the section.
   Debug: add ?hero=still to stay on the picture, ?hero=3d to force the scene. */
(() => {
  const hero = document.querySelector('.hero--everest');
  if (!hero) return;
  const here = document.currentScript ? document.currentScript.src : new URL('assets/js/hero-everest.js', location.href).href;
  let live = null;        // the 3D scene, once it is running
  let visible = true;
  const mark = (state, note) => {
    hero.dataset.everest = state;
    if (note) hero.dataset.everestNote = note; else delete hero.dataset.everestNote;
  };
  const showFallback = (why, immediate) => {
    mark('still', why);
    if (immediate) document.documentElement.classList.remove('everest-boot');
    hero.classList.add('hero--fallback');
  };
  mark('still');

  /* nothing moves while the hero is off screen */
  new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    hero.classList.toggle('is-offscreen', !visible);
    if (live) (visible ? live.start() : live.stop());
  }).observe(hero);

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return showFallback('reduced-motion', true);

  /* pointer: the camera in 3D, a few pixels of parallax on the picture otherwise */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const settle = () => {
      raf = 0;
      if (live) return;
      x += (tx - x) * 0.06;
      y += (ty - y) * 0.06;
      hero.style.setProperty('--hx', x.toFixed(4));
      hero.style.setProperty('--hy', y.toFixed(4));
      if (Math.abs(tx - x) + Math.abs(ty - y) > 0.002) raf = requestAnimationFrame(settle);
    };
    const aim = (nx, ny) => {
      tx = nx; ty = ny;
      if (live) live.setPointer(nx, ny);
      else if (!raf) raf = requestAnimationFrame(settle);
    };
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      aim(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    }, { passive: true });
    hero.addEventListener('pointerleave', () => aim(0, 0));
  }

  /* scroll: the camera sinks toward the cloud in 3D; the picture lags slightly otherwise */
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const p = Math.min(Math.max(scrollY / hero.offsetHeight, 0), 1);
      if (live) live.setScroll(p);
      else hero.style.setProperty('--hs', p.toFixed(4));
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---- the live scene ---- */
  const query = new URLSearchParams(location.search);
  const mode = query.get('hero');
  const saver = navigator.connection && navigator.connection.saveData;
  if (mode === 'still' || hero.dataset.scene === 'off') return showFallback('asked', true);
  if (saver && mode !== '3d') return showFallback('data-saver', true);
  if (!window.WebGL2RenderingContext) return showFallback('no-webgl2', true);

  const fallbackTimer = setTimeout(() => {
    if (!live) hero.classList.add('hero--fallback');
  }, 2500);

  const startScene = () => {
    const stage = hero.querySelector('.hero__scene');
    const poster = hero.querySelector('.hero__layer--peak img');
    if (!window.EverestScene || !stage || !poster) {
      clearTimeout(fallbackTimer);
      return showFallback('missing-stage');
    }
    const canvas = document.createElement('canvas');
    canvas.className = 'hero__live';
    canvas.setAttribute('aria-hidden', 'true');
    stage.insertBefore(canvas, stage.querySelector('.hero__shade'));

    /* back to the picture: GPU too slow, or the context was lost */
    const back = (why) => {
      clearTimeout(fallbackTimer);
      showFallback(why);
      hero.classList.remove('hero--live');
      if (live) { live.destroy(); live = null; }
      setTimeout(() => canvas.remove(), 2200);
      onScroll();
    };

    window.EverestScene.create(canvas, {
      base: new URL('../img/hero/3d/', here).href,
      force: mode === '3d',
      tier: query.has('tier') ? +query.get('tier') : undefined,
      getWindow: () => window.EverestScene.windowFromPoster(poster, canvas),
      onSlow: () => back('slow'),
      onLost: () => back('context-lost'),
    }).then((scene) => {
      clearTimeout(fallbackTimer);
      live = scene;
      if (mode === '3d') window.__everest = scene;
      new ResizeObserver(() => scene.resize()).observe(canvas);
      poster.addEventListener('load', () => { if (live) live.resize(); });   /* another crop came in at a breakpoint */
      onScroll();
      const initialScroll = Math.min(Math.max(scrollY / hero.offsetHeight, 0), 1);
      if (initialScroll > 0) scene.renderAt(0, { scroll: initialScroll });
      if (visible) scene.start();
      /* pre-warm 2 frames before revealing so shader/buffer setup never hitches mid-fade */
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!live) return;
        hero.classList.add('hero--live');
        mark('live', 'tier ' + scene.tier);
        setTimeout(() => {
          if (hero.classList.contains('hero--live')) {
            ['--hx', '--hy', '--hs'].forEach((v) => hero.style.setProperty(v, '0'));
          }
        }, 2100);
      }));
    }).catch((err) => {
      clearTimeout(fallbackTimer);
      canvas.remove();
      showFallback(String((err && err.message) || err));
    });
  };

  /* boot immediately on defer so the single 3D reveal arrives without waiting for below-the-fold images */
  const s = document.createElement('script');
  s.src = new URL('everest-scene.js', here).href;
  s.onload = startScene;
  s.onerror = () => { clearTimeout(fallbackTimer); showFallback('script-error'); };
  document.head.appendChild(s);
})();
