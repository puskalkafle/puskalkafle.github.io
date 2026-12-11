/* Puskal Kafle — Portfolio 2026 */
document.documentElement.classList.add('js');

(() => {
  /* ---------- lazy media: fade in + clear placeholder on load ---------- */
  document.querySelectorAll('.ph').forEach((el) => {
    const isVideo = el.tagName === 'VIDEO';
    const done = () => {
      el.classList.add('is-loaded');
      const box = el.closest('.media-ph');
      if (box) box.classList.add('is-loaded');
    };
    const ready = isVideo ? el.readyState >= 2 : el.complete && el.naturalWidth > 0;
    if (ready) { done(); return; }
    el.addEventListener(isVideo ? 'loadeddata' : 'load', done, { once: true });
    el.addEventListener('error', done, { once: true });
  });
})();

(() => {
  /* ---------- mobile menu ---------- */
  const nav = document.querySelector('.nav');
  const toggle = document.querySelector('.nav__toggle');
  if (nav && toggle) {
    const setOpen = (open) => {
      nav.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.style.overflow = open ? 'hidden' : '';
      document.documentElement.style.overflow = open ? 'hidden' : '';
    };
    toggle.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
    nav.querySelectorAll('.nav__links a').forEach((a) => {
      a.addEventListener('click', () => setOpen(false));
    });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        setOpen(false);
        toggle.focus(); /* return focus to the trigger, not lost to <body> */
      }
    });
  }

  /* ---------- nav: frosted when scrolled + active section tracking ---------- */
  if (nav) {
    const sectionLinks = Array.from(nav.querySelectorAll('.nav__links a[href^="#"]'))
      .map((link) => {
        const target = document.querySelector(link.getAttribute('href'));
        return target ? { link, target } : null;
      })
      .filter(Boolean);

    const onScroll = () => {
      nav.classList.toggle('scrolled', scrollY > 40);
      if (!sectionLinks.length) return;
      const probe = scrollY + innerHeight * 0.32;
      let current = null;
      for (const item of sectionLinks) {
        if (item.target.offsetTop <= probe) current = item;
      }
      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 40) {
        current = sectionLinks[sectionLinks.length - 1];
      }
      sectionLinks.forEach(({ link }) => {
        const active = current && link === current.link;
        link.classList.toggle('is-active', Boolean(active));
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Kathmandu clock ---------- */
  const clocks = document.querySelectorAll('[data-clock]');
  if (clocks.length) {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kathmandu', hour: '2-digit', minute: '2-digit', hour12: true,
    });
    const update = () => {
      clocks.forEach((c) => { c.textContent = `Kathmandu ${fmt.format(new Date())}`; });
    };
    update();
    setInterval(update, 30000);
  }

  /* ---------- year ---------- */
  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = new Date().getFullYear();
  });

  /* ---------- scroll reveals ---------- */
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('in-view'); io.unobserve(en.target); }
    }),
    { threshold: 0.04, rootMargin: '0px 0px 20px 0px' }
  );
  document.querySelectorAll('.reveal, .fade, .clip-reveal').forEach((el) => io.observe(el));

  /* ---------- before / after compare slider (drag + keyboard) ---------- */
  const compare = document.querySelector('.compare');
  if (compare) {
    const afterWrap = compare.querySelector('.compare__after-wrap');
    const handle = compare.querySelector('.compare__handle');
    let pos = 50;
    const set = (p) => {
      pos = Math.max(2, Math.min(98, p));
      afterWrap.style.clipPath = `inset(0 0 0 ${pos}%)`;
      handle.style.left = `${pos}%`;
      const rounded = Math.round(pos);
      compare.setAttribute('aria-valuenow', rounded);
      compare.setAttribute('aria-valuetext', `Enhanced image ${rounded}% revealed`);
    };
    const setFromX = (clientX) => {
      const r = compare.getBoundingClientRect();
      set(((clientX - r.left) / r.width) * 100);
    };
    let down = false;
    compare.addEventListener('pointerdown', (e) => { down = true; compare.setPointerCapture(e.pointerId); setFromX(e.clientX); });
    compare.addEventListener('pointermove', (e) => { if (down) setFromX(e.clientX); });
    addEventListener('pointerup', () => { down = false; });
    compare.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); set(pos - 3); }
      if (e.key === 'ArrowRight') { e.preventDefault(); set(pos + 3); }
      if (e.key === 'Home') { e.preventDefault(); set(2); }
      if (e.key === 'End') { e.preventDefault(); set(98); }
    });
  }

  /* ---------- archive: drag, arrow controls, and scrollability hints ---------- */
  const rail = document.querySelector('.archive__rail');
  const prevBtn = document.querySelector('[data-archive-prev]');
  const nextBtn = document.querySelector('[data-archive-next]');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const needsFadeFallback = !CSS.supports('animation-timeline', 'scroll()');

  const syncArchiveRail = () => {
    if (!rail) return;
    const maxScroll = Math.max(0, rail.scrollWidth - rail.clientWidth);
    const hasMoreStart = rail.scrollLeft > 4;
    const hasMoreEnd = rail.scrollLeft < maxScroll - 4;
    if (prevBtn) prevBtn.disabled = !hasMoreStart;
    if (nextBtn) nextBtn.disabled = !hasMoreEnd;
    if (needsFadeFallback) {
      rail.classList.toggle('more-start', hasMoreStart);
      rail.classList.toggle('more-end', hasMoreEnd);
    }
  };

  if (rail) {
    let isDown = false, startX = 0, startScroll = 0, moved = false;
    rail.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      isDown = true; moved = false;
      startX = e.clientX; startScroll = rail.scrollLeft;
      rail.classList.add('dragging');
    });
    addEventListener('pointermove', (e) => {
      if (!isDown) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      rail.scrollLeft = startScroll - dx;
    });
    addEventListener('pointerup', () => { isDown = false; rail.classList.remove('dragging'); });
    rail.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);

    const scrollStep = (dir) => {
      const behavior = reduceMotion ? 'auto' : 'smooth';
      rail.scrollBy({ left: dir * rail.clientWidth * 0.75, behavior });
    };
    if (prevBtn) prevBtn.addEventListener('click', () => scrollStep(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => scrollStep(1));

    /* keyboard: the rail is focusable (tabindex=0) so keyboard-only users can
       reach and scroll it — horizontal arrow scrolling isn't reliable natively */
    rail.addEventListener('keydown', (e) => {
      const behavior = reduceMotion ? 'auto' : 'smooth';
      const step = rail.clientWidth * 0.8;
      if (e.key === 'ArrowRight') { e.preventDefault(); rail.scrollBy({ left: step, behavior }); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); rail.scrollBy({ left: -step, behavior }); }
      else if (e.key === 'Home') { e.preventDefault(); rail.scrollTo({ left: 0, behavior }); }
      else if (e.key === 'End') { e.preventDefault(); rail.scrollTo({ left: rail.scrollWidth, behavior }); }
    });

    rail.addEventListener('scroll', syncArchiveRail, { passive: true });
    addEventListener('resize', syncArchiveRail, { passive: true });
    syncArchiveRail();
  }

  /* ---------- archive: filter chips ---------- */
  const chips = document.querySelectorAll('.chip[data-filter]');
  if (chips.length && rail) {
    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const filter = chip.dataset.filter;
        chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
        rail.querySelectorAll('.archive-card').forEach((card) => {
          const show = filter === 'all' || card.dataset.cat === filter;
          card.classList.toggle('hidden', !show);
          if (show) card.classList.add('in-view');
        });
        rail.scrollLeft = 0;
        syncArchiveRail();
      });
    });
  }

  /* ---------- contact email (assembled on interaction only; hidden from crawlers) ---------- */
  const EMAIL_CODES = [117, 122, 120, 112, 102, 113, 100, 112, 102, 107, 113, 106, 69, 126, 102, 109, 116, 116, 51, 104, 116, 114];
  const getEmail = () => EMAIL_CODES.map((c) => String.fromCharCode(c - 5)).join('');
  const openEmailBtn = document.querySelector('[data-email-open]');
  const copyEmailBtn = document.querySelector('[data-email-copy]');
  const revealEmailBtn = document.querySelector('[data-email-reveal]');
  const emailSlot = document.querySelector('[data-email-slot]');
  const copyStatus = document.querySelector('[data-copy-status]');

  const showAddress = () => {
    if (!emailSlot || emailSlot.dataset.revealed) return;
    const addr = getEmail();
    const link = document.createElement('a');
    link.className = 'footer__revealed';
    link.href = `mai` + `lto:${addr}`;
    link.textContent = addr;
    emailSlot.replaceChildren(link);
    emailSlot.dataset.revealed = 'true';
  };

  if (openEmailBtn) {
    openEmailBtn.addEventListener('click', () => {
      location.href = `mai` + `lto:${getEmail()}`;
    });
  }
  if (revealEmailBtn) {
    revealEmailBtn.addEventListener('click', showAddress);
  }
  if (copyEmailBtn) {
    const defaultLabel = copyEmailBtn.textContent.trim();
    let timer = 0;
    copyEmailBtn.addEventListener('click', async () => {
      const addr = getEmail();
      showAddress();
      try {
        await navigator.clipboard.writeText(addr);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = addr;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      copyEmailBtn.textContent = 'Copied ✓';
      if (copyStatus) copyStatus.textContent = `Copied ${addr} to clipboard`;
      clearTimeout(timer);
      timer = setTimeout(() => {
        copyEmailBtn.textContent = defaultLabel;
        if (copyStatus) copyStatus.textContent = '';
      }, 2400);
    });
  }

  /* ---------- reduced motion: freeze autoplaying archive videos ----------
     CSS can't halt <video> playback, so honor prefers-reduced-motion here.
     Autoplay is kept so the first frame still loads and paints (and the
     placeholder fade clears), but we stop looping and freeze on frame 0 —
     a still image, no ongoing motion. (WCAG 2.2.2 / 2.3.3) */
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('video[autoplay]').forEach((v) => {
      v.loop = false;
      const freeze = () => { try { v.pause(); v.currentTime = 0; } catch (e) { /* not seekable yet */ } };
      if (v.readyState >= 2) freeze();
      v.addEventListener('loadeddata', freeze, { once: true });
    });
  }
})();

/* ---------- portrait: WebGL hover displacement (lazy) ----------
   The effect module (and its texture download) only loads when the
   portrait scrolls near the viewport, and only for desktop pointers
   without reduced-motion. */
(() => {
  const fig = document.querySelector('.about__portrait');
  if (!fig) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const s = document.createElement('script');
    s.src = 'assets/js/portrait-gl.js';
    s.defer = true;
    document.head.appendChild(s);
  }, { rootMargin: '600px' });
  io.observe(fig);
})();

(() => {
  /* ---------- native modal lightbox (certificates + archive images) ---------- */
  const box = document.getElementById('cert-lightbox');
  if (!box || typeof box.showModal !== 'function') return;

  const img = box.querySelector('.lightbox__img');
  const stage = box.querySelector('.lightbox__stage');
  const titleEl = box.querySelector('.lightbox__title');
  const metaEl = box.querySelector('.lightbox__meta');
  const verifyEl = box.querySelector('.lightbox__verify');
  const closeBtn = box.querySelector('.lightbox__close');

  const openModal = ({ src, alt, title, meta, verifyHref, scrollable }) => {
    box.classList.toggle('is-scrollable', Boolean(scrollable));
    img.src = src;
    img.alt = alt || '';
    if (stage) stage.scrollTop = 0;
    if (titleEl) titleEl.textContent = title || 'Preview';
    if (metaEl) metaEl.textContent = meta || '';
    if (verifyEl) {
      if (verifyHref) {
        verifyEl.href = verifyHref;
        verifyEl.hidden = false;
      } else {
        verifyEl.removeAttribute('href');
        verifyEl.hidden = true;
      }
    }
    box.showModal();
  };

  document.querySelectorAll('.cert__view').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const card = trigger.closest('.cert');
      const name = card && card.querySelector('.cert__name');
      const issuer = card && card.querySelector('.cert__issuer');
      const verify = card && card.querySelector('.cert__verify');
      openModal({
        src: trigger.dataset.cert,
        alt: trigger.dataset.certAlt,
        title: name ? name.textContent.trim() : 'Certificate',
        meta: issuer ? issuer.textContent.trim() : '',
        verifyHref: verify ? verify.href : '',
        scrollable: false,
      });
    });
  });

  document.querySelectorAll('.archive-card__trigger').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      openModal({
        src: trigger.dataset.lightboxSrc,
        alt: trigger.dataset.lightboxAlt,
        title: trigger.dataset.lightboxTitle,
        meta: trigger.dataset.lightboxMeta,
        verifyHref: '',
        scrollable: trigger.dataset.lightboxScroll === 'true',
      });
    });
  });

  closeBtn.addEventListener('click', () => box.close());
  box.addEventListener('close', () => {
    box.classList.remove('is-scrollable');
    img.removeAttribute('src');
  });

  /* Fallback for browsers without <dialog closedby="any"> (e.g. Safari) */
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e) => {
      const r = box.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    box.addEventListener('pointerdown', (e) => { pressedOutside = outside(e); });
    box.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e)) box.close(); });
  }
})();
