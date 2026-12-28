/* =========================================================
   Kim Thu — Portfolio · interactions
   1. Smooth scrolling (mouse wheel / trackpad, desktop)
   2. Anchor links + "Back to top" use the same smooth scroll
   3. Live local time (Vietnam, GMT+7)
   4. Statement reveals word by word on scroll
   5. Portrait: tap to switch to the drawing on touch screens
   6. Project list: hover (desktop) / tap (touch) to open + preview
   7. Cursor dot over the project list
   8. Scan line draws in when the featured card enters the view
   9. Featured card: scroll-driven scan line (pinned, desktop)
   10. Cursor trail: grid dots bloom into pixel cells (desktop mouse)
   11. Hero butterfly: always flapping; on scroll it circles the portrait, grows, dissolves into About
   12. Project preview: opens whole, then shatters into pieces
   13. Hero drift: text and portrait float gently, with a soft parallax from the mouse
   14. About butterfly: flies round the statement in depth (far = small and faint), lands on the edge to Work
   15. Pixel edges between sections: cells drift loose and fade, more as you scroll
   16. Page text (not the project list): letters move out of the cursor's way and drift back
   17. Resume page: "Save as PDF" opens the print dialog
   18. Case studies: load the section images ahead of menu jumps
   19. Footer butterfly: builds itself, leans to the cursor, bursts into pixels on click
   ========================================================= */
(() => {
  document.documentElement.classList.add('js');

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  /* ---------- 1. Smooth scrolling ---------- */
  const smooth = (() => {
    const enabled = finePointer.matches && !reduceMotion;
    const LERP = 0.1; // lower = smoother / slower
    let target = window.scrollY;
    let current = target;
    let running = false;
    let last = 0;

    const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

    // A wheel event starts a new gesture after a pause, or when a fresh swipe
    // lands on top of trackpad inertia (deltas jump up after falling).
    let lastWheel = 0, recent = [];
    function freshGesture(d) {
      const now = performance.now(), a = Math.abs(d);
      const gap = now - lastWheel;
      lastWheel = now;
      const n = recent.length;
      const avg = n ? recent.reduce((s, v) => s + v, 0) / n : 0;
      const falling = n >= 3 && recent[n - 1] <= recent[n - 2] && recent[n - 2] <= recent[n - 3];
      const fresh = gap > 180 || (falling && a > avg * 1.6 + 4);
      recent = fresh ? [a] : recent.concat(a).slice(-6);
      return fresh;
    }
    // gate(prevTarget, nextTarget, delta, fresh) → target; lets a section hold or redirect the wheel
    let gate = null;

    function tick(now) {
      const dt = last ? Math.min(now - last, 64) : 16.7;
      last = now;
      const k = 1 - Math.pow(1 - LERP, dt / 16.7); // same feel at 60 Hz and 120 Hz
      current += (target - current) * k;
      if (Math.abs(target - current) < 0.4) {
        current = target;
        running = false;
      }
      window.scrollTo(0, current);
      if (running) requestAnimationFrame(tick);
    }

    function start() {
      if (running) return;
      running = true;
      last = 0;
      requestAnimationFrame(tick);
    }

    function to(y) {
      const dest = clamp(y, 0, maxScroll());
      // Far away: jump close first, then glide the last stretch (no rushing through every section)
      const far = dest - window.scrollY, near = window.innerHeight * 0.9;
      if (Math.abs(far) > window.innerHeight * 2.5) {
        running = false;
        window.scrollTo(0, dest - Math.sign(far) * near);
        current = window.scrollY;
      }
      if (!enabled) {
        window.scrollTo({ top: dest, behavior: reduceMotion ? 'auto' : 'smooth' });
        return;
      }
      if (!running) current = window.scrollY;
      target = dest;
      start();
    }

    if (enabled) {
      window.addEventListener('wheel', (e) => {
        if (e.ctrlKey || e.metaKey) return;                    // pinch / browser zoom
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;    // sideways swipe
        e.preventDefault();
        let d = e.deltaY;
        if (e.deltaMode === 1) d *= 40;                          // lines
        else if (e.deltaMode === 2) d *= window.innerHeight;     // pages
        const fresh = freshGesture(d);
        if (!running) current = target = window.scrollY;
        let next = clamp(target + d, 0, maxScroll());
        if (gate) next = clamp(gate(target, next, d, fresh), 0, maxScroll());
        if (next === target && !running) return;
        target = next;
        start();
      }, { passive: false });

      // Keyboard, scrollbar drag, find-in-page… → follow the real position
      window.addEventListener('scroll', () => {
        if (!running) target = current = window.scrollY;
      }, { passive: true });
    }

    return { to, enabled, setGate(fn) { gate = fn; } };
  })();

  /* ---------- 2. Anchor links ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const hash = a.getAttribute('href');
    e.preventDefault();
    if (hash === '#') return; // placeholder link (page not made yet)
    const el = hash === '#top' ? document.body : document.querySelector(hash);
    if (!el) return;
    let y = hash === '#top' ? 0 : el.getBoundingClientRect().top + window.scrollY;
    if (hash === '#work' && scan.restY() != null) y = scan.restY(); // land where the card is finished
    smooth.to(y);
    history.replaceState(null, '', hash);
  });

  /* ---------- 3. Local time (Vietnam) ---------- */
  const timeEl = document.querySelector('[data-local-time]');
  if (timeEl) {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false,
    });
    const update = () => { timeEl.textContent = fmt.format(new Date()); };
    update();
    setInterval(update, 10000);
  }

  /* ---------- 4. Statement: word-by-word reveal ---------- */
  const statement = document.querySelector('[data-reveal]');
  let words = [];
  if (statement) {
    const split = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              frag.appendChild(document.createTextNode(part));
            } else {
              const span = document.createElement('span');
              span.className = 'w';
              span.textContent = part;
              frag.appendChild(span);
              words.push(span);
            }
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          split(child);
        }
      });
    };
    split(statement);
  }

  const DIM = 0.22; // opacity of words not read yet
  function updateReveal() {
    if (!words.length) return;
    if (reduceMotion) { words.forEach((w) => { w.style.opacity = 1; }); return; }
    const r = statement.getBoundingClientRect();
    const vh = window.innerHeight;
    // 0 when the paragraph's top reaches 85% of the screen,
    // 1 when its bottom reaches the middle of the screen.
    const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0, 1);
    const lit = p * (words.length + 1);
    words.forEach((w, i) => {
      const o = DIM + (1 - DIM) * clamp(lit - i, 0, 1);
      const v = o.toFixed(3);
      if (w.style.opacity !== v) w.style.opacity = v;
    });
  }

  /* ---------- 8. Scan line in view ---------- */
  const fcard = document.querySelector('.fcard');
  if (fcard && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { fcard.classList.add('is-in'); io.disconnect(); }
      });
    }, { threshold: 0.25 });
    io.observe(fcard);
  } else if (fcard) {
    fcard.classList.add('is-in');
  }

  /* ---------- 9. Featured card: scroll-driven scan line ----------
     Idea from the "comparison section" reference (scrunch.com): content slides across a fixed line
     and changes state as it crosses. Here the card enters from the right as the raw brief, turns into
     the finished case left of the line, and comes to rest exactly like the Figma frame.
     Desktop only (≥ 1100px). Tablet / mobile show the finished card without the effect.          */
  const scan = (() => {
    const pinEl = document.querySelector('.work__pin');
    const stage = document.querySelector('.work__stage');
    const body = document.querySelector('.fcard__body');
    const canvas = document.querySelector('.fcard__fx');
    if (!pinEl || !stage || !body || !canvas) return { update() {}, restY: () => null };
    const cardEl = body.parentElement;
    const dotsImg = body.querySelector('.fcard__dots');
    const ctx = canvas.getContext('2d');
    const desktop = matchMedia('(min-width: 1100px)');

    const LEFT = 260;       // the canvas starts 260px left of the line …
    const TOP = 40;         // … and 40px above the card (see .fcard__fx)
    const CW = 480;         // canvas width in CSS px
    const ZONE = 130;       // design px before the line where the screen breaks into cells
    const DOT_CELL = 14;    // cell size inside featured-strip-dots.png (2x)
    const ROWS = 40;        // 280 / 7
    const INK = '#17181c', PAPER = '244,245,247', SOFT = '141,151,255';

    const MOVE = 0.5;       // share of the pinned scroll for the card to slide in
    const FINISH = 0.8;     // share of the pinned scroll the card needs to finish
    const REST = 0.84;      // the #work link lands here: the finished card, fully in view

    let on = false, pinned = false, inView = false, first = true, raf = 0, last = 0;
    let u = 1, split = 0, cut = 0, sweep = 0, sweepT = 0, cardW = 0, cell = 7, cardH = 0, stageTop = 0, travel = 1, dpr = 1, ch = 0;
    let tx = 0, target = 0, glow = 0;
    let field = [];
    const flyers = [];

    const hash = (a, b) => {
      let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    const smoothstep = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

    // Dots that spill across the line (same rules as featured_spill() in dissolve_dark.py)
    function buildField() {
      field = [];
      const step = 6 * u, stripTop = 24, stripBot = 24 + 280 * u, cols = Math.ceil(200 / step);
      let j = 0;
      for (let y = -20 + step / 2; y < cardH + 70; y += step, j++) {
        if (y > stripTop - 3 && y < stripBot + 3) continue;          // the strip breaks up on its own
        for (let k = -cols; k <= cols; k++) {
          const dx = k * step;                                        // from the line, + = right
          let p = dx < 0 ? 0.5 * Math.exp(dx / (23 * u)) : 0.36 * Math.exp(-dx / (20 * u));
          if (y > cardH) p *= Math.abs(dx) < 55 * u ? Math.exp(-(y - cardH) / (17 * u)) : 0;
          if (y < 0) p *= 0.25 * Math.exp(y / (8 * u));
          if (p < 0.012) continue;
          const near = Math.exp(-Math.abs(dx) / (45 * u));
          field.push({
            x: dx, y, p,
            rnd: hash(k + 999, j),
            r: (0.8 + 1.8 * near * (0.45 + 0.55 * hash(j, k + 77))) * u,
            ph: hash(k * 3 + 1, j * 7 + 2) * 6.283,
          });
        }
      }
    }

    function layout() {
      on = desktop.matches;
      cardEl.classList.toggle('scan-on', on);
      if (!on) {
        pinEl.classList.remove('is-pinned');
        body.style.removeProperty('--tx');
        stopLoop();
        return;
      }
      const W = body.clientWidth;
      u = (W - 48) / 1312; split = 24 + 771 * u; cell = 7 * u; cardW = W;
      cardH = body.offsetHeight;
      const vh = window.innerHeight;

      // Pin when the card and the label pill above it fit on screen (most laptops and up)
      pinned = !reduceMotion && vh >= cardH + 64;
      pinEl.classList.toggle('is-pinned', pinned);
      if (pinned) {
        const stageH = stage.offsetHeight;
        const cardTop = cardEl.getBoundingClientRect().top - stage.getBoundingClientRect().top;
        // Whole stage (title + card) when it fits; otherwise the card centred, title scrolled away
        const cardY = Math.max(56, Math.round((vh - cardH) / 2 + 8));
        stageTop = vh >= stageH + 24 ? Math.round((vh - stageH) / 2) : Math.round(cardY - cardTop);
        travel = Math.round(vh * 1.2);
        pinEl.style.setProperty('--stage-top', stageTop + 'px');
        pinEl.style.setProperty('--travel', travel + 'px');
      }

      dpr = Math.min(window.devicePixelRatio || 1, 2);
      ch = cardH + 120;
      canvas.width = Math.round(CW * dpr);
      canvas.height = Math.round(ch * dpr);
      buildField();
      first = true;
      update();
      if (!raf) draw(performance.now(), 0);
    }

    function progress() {
      if (reduceMotion) return 1;
      if (pinned) {
        const r = pinEl.getBoundingClientRect();
        return clamp((stageTop - r.top) / travel, 0, 1);
      }
      // Not pinned (very short screens): run while the card moves up, done once it is (almost) all in view
      const vh = window.innerHeight;
      const r = body.getBoundingClientRect();
      const from = vh * 0.9, to = Math.max(40, vh - cardH - 24);
      return clamp((from - r.top) / (from - to), 0, 1);
    }

    function apply() {
      cut = split + sweep;
      body.style.setProperty('--tx', tx.toFixed(2) + 'px');
      body.style.setProperty('--cut', cut.toFixed(2) + 'px');
      // line, labels and dots fade out once the line has crossed the whole card
      body.style.setProperty('--scan-o', (1 - smoothstep((sweep / Math.max(1, cardW - split) - 0.75) / 0.25)).toFixed(3));
    }

    // Scroll position where the card has come to rest (end of the scan), or null without the pin
    function restY() {
      if (!on || !pinned) return null;
      return pinEl.getBoundingClientRect().top + window.scrollY - stageTop + travel * REST;
    }

    function update() {
      if (!on) return;
      // 0 → card starts with its left edge on the line (all raw); FINISH → resting place (Figma)
      // 1) card slides in until it rests (0 → MOVE); 2) the line sweeps on over the rest of the card (MOVE → FINISH)
      const pr = progress();
      target = split * (1 - smoothstep(pr / MOVE));
      sweepT = (cardW - split + 4) * smoothstep((pr - MOVE) / (FINISH - MOVE));
      if (first) { tx = target; sweep = sweepT; first = false; apply(); }
      if (inView) startLoop();
    }

    function spawn(v, dt) {
      const n = Math.min(14, Math.abs(v) * 0.5) * dt;
      let count = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
      const stripBot = 24 + 280 * u;
      while (count-- > 0) {
        const inStrip = Math.random() < 0.45;
        const y = inStrip ? 24 + Math.random() * 280 * u : stripBot + Math.random() * (cardH - stripBot + 30);
        flyers.push({
          x: (Math.random() - 0.5) * 4 * u,
          y,
          vx: v * (0.35 + Math.random() * 0.75) + (Math.random() - 0.5) * 0.8,
          vy: (Math.random() - 0.5) * 0.6 + (y > cardH ? 0.5 : 0),
          life: 1,
          decay: 0.012 + Math.random() * 0.022,
          r: (0.9 + Math.random() * 2.2) * u,
          sq: inStrip && Math.random() < 0.6,
          c: Math.random() < 0.16 ? SOFT : PAPER,
        });
      }
      if (flyers.length > 400) flyers.splice(0, flyers.length - 400);
    }

    function draw(now, dt) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, CW, ch);
      const L = LEFT, oy = TOP, stripH = 280 * u;

      // 1. Screen strip breaking into cells before the line (finished side only)
      if (dotsImg.complete && dotsImg.naturalWidth) {
        ctx.save();
        ctx.beginPath(); ctx.rect(0, oy + 24, L, stripH); ctx.clip();
        const t = now * 0.003;
        const i0 = Math.max(0, Math.floor((cut - ZONE * u - tx - 24) / cell));
        const i1 = Math.min(186, Math.floor((cut - tx - 24) / cell));
        ctx.fillStyle = INK;
        for (let i = i0; i <= i1; i++) {
          const x0 = 24 + i * cell + tx;                   // card x, body coords
          const d = (cut - (x0 + cell / 2)) / u;         // design px left of the line
          for (let j = 0; j < ROWS; j++) {
            const vv = (j + 0.5) / ROWS;
            const w = 7 * Math.sin(vv * 8 + 0.6) + 3 * Math.sin(vv * 29);
            const m = 1 - smoothstep((120 - d + w) / 117);
            if (m > 0.93) continue;
            const rnd = hash(i, j);
            const jitter = reduceMotion ? 0 : 0.05 * Math.sin(t + rnd * 50);
            if (rnd + jitter < m * 0.95) continue;           // this cell stays sharp
            const cx = x0 - cut + L, cy = oy + 24 + j * cell;
            ctx.fillRect(cx, cy, cell + 0.5, cell + 0.5);
            ctx.drawImage(dotsImg, i * DOT_CELL, j * DOT_CELL, DOT_CELL, DOT_CELL, cx, cy, cell, cell);
          }
        }
        ctx.restore();
      }

      // 2. Dots spilling across the line (twinkle; denser while the card moves)
      const tw = now * 0.0012, boost = 1 + glow * 0.9;
      const cardLeft = L + tx - cut;                     // nothing spills left of the card itself
      ctx.fillStyle = `rgb(${PAPER})`;
      ctx.beginPath();
      for (const f of field) {
        const thr = f.p * boost * (reduceMotion ? 1 : 0.88 + 0.22 * Math.sin(tw + f.ph));
        if (f.rnd >= thr) continue;
        const x = L + f.x, y = oy + f.y;
        if (x < cardLeft + 4) continue;
        ctx.moveTo(x + f.r, y); ctx.arc(x, y, f.r, 0, 6.2832);
      }
      ctx.fill();

      // 3. Particles thrown off the line while the card moves, carried with it
      const g = 6 * u;
      for (let k = flyers.length - 1; k >= 0; k--) {
        const f = flyers[k];
        f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= Math.pow(0.965, dt); f.life -= f.decay * dt;
        if (f.life <= 0 || L + f.x < 0 || L + f.x > CW) { flyers.splice(k, 1); continue; }
        const sx = L + Math.round(f.x / g) * g, sy = oy + Math.round(f.y / g) * g;
        ctx.fillStyle = `rgba(${f.c},${Math.pow(f.life, 1.3).toFixed(3)})`;
        if (f.sq) ctx.fillRect(sx - f.r, sy - f.r, f.r * 2, f.r * 2);
        else { ctx.beginPath(); ctx.arc(sx, sy, f.r, 0, 6.2832); ctx.fill(); }
      }
    }

    function frame(now) {
      const dt = last ? clamp((now - last) / 16.7, 0.05, 3) : 1;
      last = now;
      const prev = tx;
      tx += (target - tx) * (1 - Math.pow(0.78, dt));
      sweep += (sweepT - sweep) * (1 - Math.pow(0.78, dt));
      if (Math.abs(sweepT - sweep) < 0.05) sweep = sweepT;
      if (Math.abs(target - tx) < 0.05) tx = target;
      const v = (tx - prev) / dt - Math.abs(sweepT - sweep) * 0.2;                          // px per frame; negative = moving left
      apply();
      glow += (clamp(Math.abs(v) / 6, 0, 1) - glow) * Math.min(1, 0.12 * dt);
      if (!Number.isFinite(glow)) glow = 0;
      body.style.setProperty('--glow', glow.toFixed(3));
      spawn(v, dt);
      draw(now, dt);
      raf = inView && on ? requestAnimationFrame(frame) : 0;
    }
    function startLoop() {
      if (raf || !on || reduceMotion) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    }
    function stopLoop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        inView = entries[0].isIntersecting;
        if (inView) update(); else stopLoop();
      }, { rootMargin: '120px 0px' }).observe(pinEl);
    } else {
      inView = true;
    }
    let pending = 0;
    const relayout = () => {
      if (pending) return;
      pending = requestAnimationFrame(() => { pending = 0; layout(); });
    };
    if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(body);
    window.addEventListener('resize', relayout);
    dotsImg.addEventListener('load', () => { if (!raf) draw(performance.now(), 0); });
    /* Wheel / trackpad: no hard stop or jump here. The card is tied to the scroll position,
       so it plays forward and backward with one continuous, smoothed scroll (→ 1).          */

    // Keyboard: tabbing to the case-study link scrolls on until the card is finished
    cardEl.addEventListener('focusin', () => {
      const y = restY();
      if (y != null && window.scrollY < y) smooth.to(y);
    });
    layout();

    return { update, restY };
  })();

  // One rAF-throttled scroll handler for scroll-linked effects
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { updateReveal(); scan.update(); ticking = false; });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  updateReveal();

  /* ---------- 5. Portrait on touch screens ---------- */
  const portrait = document.querySelector('.portrait');
  if (portrait) {
    portrait.addEventListener('click', () => {
      if (!finePointer.matches) portrait.classList.toggle('is-drawn');
    });
  }

  /* ---------- 6. Project list ---------- */
  const section = document.querySelector('.projects');
  const list = document.querySelector('.plist');
  if (list) {
    const rows = [...list.querySelectorAll('.prow[data-preview]')];
    const previews = [...list.querySelectorAll('.ppreview__img')];
    let active = null;
    let pending = null;

    const activate = (row) => {
      active = row;
      rows.forEach((r) => {
        const on = r === row;
        r.classList.toggle('is-active', on);
        r.querySelector('.prow__toggle').setAttribute('aria-expanded', String(on));
      });
      list.classList.toggle('has-active', !!row);
      section.classList.toggle('is-hovering', !!row);
      previews.forEach((img) => {
        img.classList.toggle('is-on', !!row && img.dataset.for === row.dataset.preview);
      });
      // Long list: the preview frame moves next to the open row, but stays inside the list
      if (row && pbox) {
        pbox.style.top = Math.round(clamp(row.offsetTop - pbox.offsetHeight * 0.3, -36, Math.max(-36, list.offsetHeight - pbox.offsetHeight))) + 'px';
      }
    };

    // Desktop: hover opens a row (short delay avoids flicker while the pointer passes over).
    // While the mouse is over the open preview, the project stays open (so you can play with its pixels).
    const pbox = list.querySelector('.ppreview');
    let pendingRow = null;
    const overPreview = (e) => {
      if (!pbox || !active) return false;
      const r = pbox.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    };
    const openSoon = (row) => {
      if (row === pendingRow) return;
      pendingRow = row;
      clearTimeout(pending);
      pending = setTimeout(() => { pendingRow = null; activate(row); }, 60);
    };
    rows.forEach((row) => {
      row.addEventListener('mouseenter', (e) => {
        if (!finePointer.matches || overPreview(e)) return;
        openSoon(row);
      });
    });
    list.addEventListener('pointermove', (e) => {
      if (!finePointer.matches || e.pointerType !== 'mouse' || overPreview(e)) return;
      const row = e.target.closest('.prow[data-preview]');
      if (row && row !== active) openSoon(row);
    });
    list.querySelector('.prow--archive')?.addEventListener('mouseenter', () => {
      if (!finePointer.matches) return;
      pendingRow = undefined;
      clearTimeout(pending);
      pending = setTimeout(() => activate(null), 60);
    });
    list.addEventListener('mouseleave', () => {
      if (!finePointer.matches) return;
      clearTimeout(pending);
      activate(null);
    });

    // Touch: tap the title to open / close. Keyboard: focus opens.
    rows.forEach((row) => {
      const btn = row.querySelector('.prow__toggle');
      btn.addEventListener('click', () => {
        if (finePointer.matches) return;
        activate(active === row ? null : row);
      });
      btn.addEventListener('focus', () => { if (finePointer.matches) activate(row); });
    });
    list.addEventListener('focusout', (e) => {
      if (finePointer.matches && !list.contains(e.relatedTarget)) activate(null);
    });

    /* ---------- 7. Cursor dot ---------- */
    const dot = document.querySelector('.cursor-dot');
    if (dot && !reduceMotion) {
      let x = 0, y = 0, cx = 0, cy = 0, raf = 0, inside = false;
      const render = () => {
        cx += (x - cx) * 0.35;
        cy += (y - cy) * 0.35;
        // the dot's centre is at (11, 10) inside the 26 × 26 svg
        dot.style.transform = `translate3d(${cx - 11}px, ${cy - 10}px, 0)`;
        raf = (inside && (Math.abs(x - cx) > 0.1 || Math.abs(y - cy) > 0.1)) ? requestAnimationFrame(render) : 0;
      };
      list.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || window.innerWidth < 1100) return;
        x = e.clientX; y = e.clientY;
        if (!inside) { cx = x; cy = y; inside = true; dot.classList.add('is-on'); }
        dot.classList.toggle('is-link', !!e.target.closest('a'));
        if (!raf) raf = requestAnimationFrame(render);
      });
      list.addEventListener('pointerleave', () => {
        inside = false;
        dot.classList.remove('is-on', 'is-link');
      });
    }
  }

  let bloomAt = null;   // set by 10: bloomAt(x, y, near) lights a grid dot at a screen point (used by the butterfly)

  /* ---------- 10. Cursor trail ----------
     Idea from a "flowery creative coding" reference: grid dots bloom where the mouse passes.
     Here the dots bloom into the concept's own pixel cells, the 4 glyphs of the butterflies
     (solid square · ring + centre · thin ring · centre square), then shrink back to a dot.
     Kept sparse and soft on purpose. Mouse only; off on touch screens and with reduced motion. */
  (() => {
    if (reduceMotion || !('animate' in Element.prototype)) return;
    const GRID = 12, OFF = 6;   // same grid as the hero dots: a dot at 6 + 12n
    const STEP = 18;            // px of mouse travel per new cell (higher = sparser)
    const SPREAD = 26;          // how far from the path a cell may bloom
    const MAX = 64;             // cells alive at once (the oldest gives way)
    const SURF = {              // one solid colour per surface: deep cobalt, white on the cobalt section
      paper:  { cols: ['#2f3cff', '#2f3cff'], a: [0.85, 1] },
      ink:    { cols: ['#2f3cff', '#2f3cff'], a: [0.9, 1] },
      cobalt: { cols: ['#ffffff', '#ffffff'], a: [0.85, 1] },
    };
    const zones = [['.hero', 'paper'], ['.about', 'ink'], ['.work', 'cobalt'], ['.projects', 'ink'], ['.footer', 'paper']]
      .map(([sel, surf]) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const layer = document.createElement('div');
        layer.className = 'trail';
        layer.setAttribute('aria-hidden', 'true');
        el.prepend(layer);
        return { el, layer, surf: SURF[surf] };
      })
      .filter(Boolean);

    // glyph, chance far from the path, chance right on it
    const TYPES = [['core', 0.44, 0.16], ['ring', 0.3, 0.26], ['ringcore', 0.19, 0.34], ['solid', 0.07, 0.24]];
    const pickType = (near) => {
      const r = Math.random();
      let acc = 0;
      for (const [t, far, on] of TYPES) { acc += far + (on - far) * near; if (r < acc) return t; }
      return 'core';
    };

    const pool = [], alive = new Map();
    const make = () => {
      const el = document.createElement('i');
      const ring = document.createElement('b'), core = document.createElement('b');
      ring.className = 'tg__ring'; core.className = 'tg__core';
      el.append(ring, core);
      return { el, ring, core, anims: [] };
    };

    function spawn(x, y, near) {
      let zi = -1, r = null;
      for (let k = 0; k < zones.length; k++) {
        r = zones[k].el.getBoundingClientRect();
        if (y >= r.top && y < r.bottom && x >= r.left && x < r.right) { zi = k; break; }
      }
      if (zi < 0) return;
      const z = zones[zi];
      const i = Math.round((x - r.left - OFF) / GRID), j = Math.round((y - r.top - OFF) / GRID);
      const key = zi + ':' + i + ':' + j;
      if (alive.has(key)) return;
      if (alive.size >= MAX) {                 // the oldest cell is almost gone by now: let it go
        const [, oldest] = alive.entries().next().value;
        oldest.anims.forEach((an) => an.finish());
      }

      const g = pool.pop() || make();
      g.anims.forEach((a) => a.cancel());
      const type = pickType(near);
      g.el.className = 'tg tg--' + type;
      g.el.style.transform = `translate3d(${OFF + i * GRID}px, ${OFF + j * GRID}px, 0)`;
      g.el.style.color = z.surf.cols[Math.random() < 0.72 ? 0 : 1];
      // mixed sizes: mostly 9–12px, now and then a bigger 15–20px cell (2 grid steps)
      const big = Math.random() < 0.18 + 0.12 * near;
      g.el.style.setProperty('--s', (big ? 15 + Math.round(Math.random() * 5) : 9 + Math.round(Math.random() * 3)) + 'px');
      g.ring.style.display = type === 'ring' || type === 'ringcore' ? '' : 'none';
      g.core.style.display = type === 'ring' ? 'none' : '';
      z.layer.appendChild(g.el);
      alive.set(key, g);

      const [a0, a1] = z.surf.a;
      const a = (a0 + (a1 - a0) * (0.3 + 0.7 * near)) * (0.75 + 0.25 * Math.random());
      const life = 1250 + Math.random() * 650 + near * 350;
      const out = 'cubic-bezier(0.16, 1, 0.3, 1)', inOut = 'cubic-bezier(0.45, 0, 0.55, 1)';
      g.anims = [];
      // the centre grows out of the dot, holds, then shrinks back into a dot and fades
      if (type !== 'ring') {
        g.anims.push(g.core.animate([
          { transform: 'scale(0.2)', opacity: 0, easing: out },
          { transform: 'scale(1)', opacity: a, offset: 0.2 },
          { transform: 'scale(1)', opacity: a, offset: 0.48, easing: inOut },
          { transform: 'scale(0.2)', opacity: a * 0.55, offset: 0.88 },
          { transform: 'scale(0.12)', opacity: 0 },
        ], { duration: life, fill: 'both' }));
      }
      // the ring opens a beat later and is the first to go
      if (type === 'ring' || type === 'ringcore') {
        g.anims.push(g.ring.animate([
          { transform: 'scale(0.45)', opacity: 0, easing: out },
          { transform: 'scale(1)', opacity: a * 0.9, offset: 0.24 },
          { transform: 'scale(1)', opacity: a * 0.9, offset: 0.4, easing: inOut },
          { transform: 'scale(0.7)', opacity: 0, offset: 0.78 },
          { transform: 'scale(0.7)', opacity: 0 },
        ], { duration: life, delay: 50, fill: 'both' }));
      }
      g.anims[g.anims.length - 1].onfinish = () => {
        if (alive.get(key) === g) alive.delete(key);
        g.el.remove();
        pool.push(g);
      };
    }

    bloomAt = spawn;
    if (!finePointer.matches) return;   // the mouse trail itself: mouse / pen only

    // The trail follows a softened copy of the mouse path, so fast flicks stay smooth
    let px = 0, py = 0, sx = 0, sy = 0, has = false, raf = 0, last = 0, acc = 0;
    function tick(now) {
      const dt = last ? Math.min((now - last) / 16.7, 3) : 1;
      last = now;
      const ox = sx, oy = sy;
      const k = 1 - Math.pow(0.7, dt);
      sx += (px - sx) * k; sy += (py - sy) * k;
      const dx = sx - ox, dy = sy - oy, d = Math.hypot(dx, dy);
      acc += d;
      const step = STEP * Math.max(1, d / dt / 12);   // fast flicks leave a sparser trail
      let n = 0;
      while (acc >= step && n < 3) {
        acc -= step; n++;
        const t = d ? clamp(1 - acc / d, 0, 1) : 1;
        const bx = ox + dx * t, by = oy + dy * t;
        const ang = Math.random() * Math.PI * 2, rad = SPREAD * Math.pow(Math.random(), 1.5);
        const near = 1 - rad / SPREAD;
        spawn(bx + Math.cos(ang) * rad, by + Math.sin(ang) * rad, near);
        // now and then a second cell next to it, like a little cluster of pixels
        if (Math.random() < 0.16) {
          const side = Math.random() < 0.5 ? -1 : 1, horiz = Math.random() < 0.5;
          spawn(bx + Math.cos(ang) * rad + (horiz ? side * GRID : 0), by + Math.sin(ang) * rad + (horiz ? 0 : side * GRID), near * 0.4);
        }
      }
      if (n === 3) acc = Math.min(acc, step);   // no backlog after a very fast flick
      raf = has && Math.hypot(px - sx, py - sy) > 0.5 ? requestAnimationFrame(tick) : 0;
    }
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      px = e.clientX; py = e.clientY;
      if (!has) { sx = px; sy = py; acc = 0; has = true; }
      if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
    }, { passive: true });
    // leaving the window: start fresh next time (no line drawn across the page)
    document.addEventListener('pointerout', (e) => { if (!e.relatedTarget) has = false; });
  })();

  /* ---------- 11. Hero butterfly: always alive; on scroll it circles the portrait, then becomes the scene change ----------
     The pixel butterfly on the hero / About edge is redrawn on a canvas from its cell data
     (assets/data/butterfly-hero.json, made by design/homepage-concept-v3/butterfly_frames.py).
     At rest it keeps flapping and hovering. On scroll the hero holds (pin) while the butterfly:
       1. takes off from the edge, up beside her shoulder
       2. circles her: behind the head (smaller, hidden by her hair), out on the right, back in front
       3. flies to the middle of the screen
       4. grows huge toward the viewer and breaks into cells while About scrolls in.
     Smooth by design: the wings fold continuously (cells slide toward the body and foreshorten along
     the wing axis, no frame steps); the flight is one curve walked at an even pace (no stops between
     take-off, orbit and the move to the centre); and the butterfly follows the scroll through a soft spring.
     Every cell takes the colour of the section under it (cobalt on paper, white on ink), like the PNG.
     Reduced motion, or no data: no pin, the static PNG stays.                                     */
  (() => {
    const img = document.querySelector('.bf--hero');
    const hero = document.querySelector('.hero');
    const pinEl = document.querySelector('.hero-pin');
    const stage = document.querySelector('.hero-stage');
    const portrait = document.querySelector('.portrait');
    const pImg = document.querySelector('.portrait__img--default');
    if (!img || !hero || !pinEl || !stage || !portrait || reduceMotion || !window.fetch) return;

    fetch('assets/data/butterfly-hero.json').then((r) => r.json()).then(start).catch(() => {});

    function start(data) {
      const canvas = document.createElement('canvas');
      canvas.className = 'bf-flight';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      const ctx = canvas.getContext('2d');

      // colour ramps (butterfly_pixel.py): cobalt texture on paper / white knockout on ink
      const lut = (stops) => Array.from({ length: 101 }, (_, i) => {
        const t = i / 100, n = stops.length - 1, k = Math.min(Math.floor(t * n), n - 1), f = t * n - k;
        const c = stops[k].map((v, j) => Math.round(v + (stops[k + 1][j] - v) * f));
        return `rgb(${c[0]},${c[1]},${c[2]})`;
      });
      const ON_PAPER = lut([[124, 133, 255], [47, 60, 255], [24, 32, 176]]);
      const ON_INK = lut([[244, 245, 247], [244, 245, 247]]);

      const [fw] = data.frame, [cx0, cy0] = data.center, [ox0, oy0] = data.origin, CELL = data.cell;
      const [hx, hy, HR, ac, as, BW] = data.axis;        // wing hinge: centre, wing radius, across-wing direction, body half-width
      const hash = (a, b) => {
        let h = Math.imul(a + 7919, 374761393) ^ Math.imul(b + 104729, 668265263);
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
      };
      // the open butterfly: each cell's offset from the centre (frame px), how far out on its wing it
      // sits (e, px along the wing axis; 0 on the body) and when it breaks away
      let maxD = 1;
      const cells = [];
      const flat = data.frames[0];
      for (let i = 0; i < flat.length; i += 3) {
        const px = ox0 + flat[i] * CELL + CELL / 2, py = oy0 + flat[i + 1] * CELL + CELL / 2;
        const u = ((px - hx) * ac + (py - hy) * as) / HR;
        const dx = px - cx0, dy = py - cy0;
        maxD = Math.max(maxD, Math.hypot(dx, dy));
        cells.push({ dx, dy, e: Math.abs(u) > BW ? Math.sign(u) * (Math.abs(u) - BW) * HR : 0, t: flat[i + 2] / 1000, h: hash(flat[i], flat[i + 1]) });
      }
      // wing tips break away first, the body last
      const minDx = Math.min(...cells.map((c) => c.dx));   // left wing tip, from the centre
      cells.forEach((c) => { c.h = 0.62 * c.h + 0.38 * (1 - Math.hypot(c.dx, c.dy) / maxD); });

      const smooth01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
      const lerp = (a, b, t) => a + (b - a) * t;
      const REST = 1.5;                                   // size at rest (×PNG), shrinks to 0.9 on take-off

      let dpr = 1, vw = 0, vh = 0, raf = 0, last = 0, phase = 0, clock = 0;
      let dirty = null, T = 1, E = 1, stageTop = 0, k = 1, path = null;
      let sSm = null, vS = 0;
      let glowAcc = 0, glowX = 0, glowY = 0;            // background dots lit around it                             // scroll progress as the butterfly feels it (spring)

      function layout() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        vw = window.innerWidth; vh = window.innerHeight;
        canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
        dirty = null;
        // hold the hero for 90% of a screen; a hero taller than the screen holds with its bottom edge in view
        pinEl.classList.add('is-pinned');
        stageTop = Math.min(0, vh - stage.offsetHeight);
        T = Math.round(vh * 0.6);
        pinEl.style.setProperty('--stage-top', stageTop + 'px');
        pinEl.style.setProperty('--travel', T + 'px');
        // then, while the hero leaves: until About's top is near the top of the screen
        E = Math.max(240, stageTop + hero.offsetHeight - vh * 0.1);
        buildPath();
      }

      // The flight, in hero-stage coordinates: take-off curve → orbit → curve to the centre, sampled,
      // with a running "cost" (distance + change of size) so it can be walked at an even pace.
      function buildPath() {
        const S = stage.getBoundingClientRect(), r = img.getBoundingClientRect(), P = portrait.getBoundingClientRect();
        k = r.width / fw;
        const pl = P.left - S.left, pt = P.top - S.top, W = P.width, H = P.height;
        // around her head and shoulders (y down: sin > 0 is in front of her and dips to her chest, sin < 0 behind)
        const orbit = (th) => {
          const sn = Math.sin(th);
          return [pl + W * (0.5 + 0.44 * Math.cos(th)), pt + H * (0.3 + (sn > 0 ? 0.27 : 0.19) * sn)];
        };
        const quad = (p0, p1, p2, t) => [
          (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
          (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1],
        ];
        // at rest: the left wing tip lines up with the left text column
        const col = document.querySelector('.hero__col--left');
        const ax = col ? col.getBoundingClientRect().left - S.left + (CELL / 2 - minDx) * REST * k : r.left - S.left + cx0 * k;
        const A = [ax, r.top - S.top + cy0 * k];
        const L = orbit(Math.PI), F = orbit(2.5 * Math.PI);
        const M = [vw / 2 - S.left, vh * 0.46 - stageTop];          // middle of the screen while the hero holds
        const pts = [];
        // 1. take off: the curve meets the orbit heading straight up, so there is no corner
        const up = Math.max(40 * k, 0.6 * Math.hypot(A[0] - L[0], A[1] - L[1]));
        for (let i = 0; i < 40; i++) { const t = i / 40; pts.push([...quad(A, [L[0], L[1] + up], L, t), lerp(REST, 0.9, t), 0]); }
        // 2. three quarters around her, from her left side, behind the head, to the front
        for (let i = 0; i < 140; i++) { const th = Math.PI + 1.5 * Math.PI * (i / 140), sn = Math.sin(th); pts.push([...orbit(th), 0.9 + 0.3 * sn, sn]); }
        // 3. leaves the front heading left (the orbit's direction), swings up to the middle
        const out = Math.max(40 * k, 0.5 * Math.hypot(M[0] - F[0], M[1] - F[1]));
        for (let i = 0; i <= 50; i++) { const t = i / 50; pts.push([...quad(F, [F[0] - out, F[1]], M, t), lerp(1.2, 2.4, t * t * (3 - 2 * t)), 1]); }
        const cost = [0];
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          cost.push(cost[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]) + 300 * k * Math.abs(b[2] - a[2]));
        }
        path = { pts, cost, total: cost[cost.length - 1] };
      }
      // point on the flight at q (0-1 of its cost): [x, y, scale, depth]
      function along(q) {
        const { pts, cost } = path, c = clamp(q, 0, 1) * path.total;
        let lo = 0, hi = cost.length - 1;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cost[mid] <= c) lo = mid; else hi = mid; }
        const f = cost[hi] > cost[lo] ? (c - cost[lo]) / (cost[hi] - cost[lo]) : 0;
        return pts[lo].map((v, j) => lerp(v, pts[hi][j], f));
      }
      // where the hero stage is when the scroll progress is s (it holds from 0 to T)
      const stageY = (s) => stageTop - Math.min(s, 0) - Math.max(0, s - T);

      function drawCell(X, Y, C, t, col) {
        ctx.fillStyle = col;
        const g = C * 0.07;
        if (t > 0.64) { ctx.fillRect(X + g, Y + g, C - 2 * g, C - 2 * g); return; }
        if (t > 0.2) {
          const w = t > 0.4 ? C * 0.238 : C * 0.143, L = C - 2 * g;
          ctx.fillRect(X + g, Y + g, L, w); ctx.fillRect(X + g, Y + C - g - w, L, w);
          ctx.fillRect(X + g, Y + g + w, w, L - 2 * w); ctx.fillRect(X + C - g - w, Y + g + w, w, L - 2 * w);
          if (t > 0.4) { const q = C * 0.15; ctx.fillRect(X + C / 2 - q, Y + C / 2 - q, 2 * q, 2 * q); }
          return;
        }
        const q = C * 0.14; ctx.fillRect(X + C / 2 - q, Y + C / 2 - q, 2 * q, 2 * q);
      }

      function frame(now) {
        const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
        last = now; clock += dt;

        // scroll progress since the hero started to hold, followed by a critically damped spring
        const s = stageTop - pinEl.getBoundingClientRect().top;
        if (sSm === null) sSm = s;
        const OM = 9;
        vS += (OM * OM * (s - sSm) - 2 * OM * vS) * dt;
        sSm += vS * dt;
        sSm = clamp(sSm, s - vh * 0.5, s + vh * 0.5);   // never trail far behind a jump
        const speed = Math.min(Math.abs(vS) / 1500, 1);

        const r = img.getBoundingClientRect();
        const seamY = hero.getBoundingClientRect().bottom;
        const S = stage.getBoundingClientRect();
        let x, y, sc, depth;
        if (sSm <= T) {                                    // 1–3: along the flight, evenly, easing in and out a little
          const p = clamp(sSm / T, 0, 1);
          [x, y, sc, depth] = along(0.7 * (0.5 - 0.5 * Math.cos(Math.PI * p)) + 0.3 * p);
          x += S.left; y += stageY(sSm);
        } else {                                           // 4. toward the viewer while About comes in
          const t = clamp((sSm - T) / (0.7 * E), 0, 1);
          x = vw / 2; y = vh * 0.46 - vh * 0.08 * t * t * (3 - 2 * t);
          sc = 2.4 + 8.6 * Math.pow(t, 1.5); depth = 1;
        }
        const drop = smooth01(T + 0.05 * E, T + 0.8 * E, sSm);   // share of cells already gone

        // always alive: flapping and a little hover; quicker in flight, slow and wide when huge
        const inFlight = smooth01(0, 0.08 * T, sSm);
        const huge = smooth01(T, T + 0.4 * E, sSm);
        phase += dt * Math.PI * 2 * (1 + 1.4 * inFlight - 0.9 * huge + 0.8 * speed);
        const amp = 0.3 + 0.32 * inFlight + 0.1 * Math.sin(clock * 0.7);
        const fold = 1 - amp * (0.5 - 0.5 * Math.cos(phase)); // 1 = wings open flat, smaller = raised
        const hover = 1 - huge;
        // at rest it wanders lazily around its spot (a slow loop), in flight only a small wobble
        const roam = 1 - inFlight;
        x += (Math.sin(clock * 0.9) * 4 + Math.sin(clock * 2.3) * 1.5) * k * hover
           + ((1 - Math.cos(clock * 0.37)) * 26 + (1 - Math.cos(clock * 0.83 + 1)) * 8) * k * roam;   // only to the right of the text line
        y += (Math.sin(clock * 1.4) * 3 + Math.sin(clock * 3.1) * 2 * inFlight) * k * hover
           // swoops up and drops back down, plus a little lift on every wing beat
           - ((1 - Math.cos(clock * 0.47)) * 55 + (1 - Math.cos(clock * 1.13 + 2)) * 16 + 18) * k * roam
           - Math.sin(phase) * 6 * k * roam;
        sc *= k;

        // the background dots light up where it flies: a few cells bloom around it, more when it moves
        if (bloomAt && drop < 0.3) {
          glowAcc += dt * (5 + Math.min(Math.hypot(x - glowX, y - glowY) / Math.max(dt, 0.001), 1200) / 40);
          glowX = x; glowY = y;
          const rad = Math.min(110 * sc, 260);
          for (let n = 0; glowAcc >= 1 && n < 4; n++, glowAcc -= 1) {
            const ang = Math.random() * Math.PI * 2, d = rad * Math.sqrt(Math.random());
            bloomAt(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 1 - d / rad);
          }
          glowAcc = Math.min(glowAcc, 1);
        }

        // raised wings look narrower across the wing axis: cells slide toward the body and foreshorten
        const fm = fold - 1;
        const m00 = 1 + fm * ac * ac, m01 = fm * ac * as, m11 = 1 + fm * as * as;
        const A = dpr * sc;
        // it sways: tilts one way, then the other (the art leans ~16° left, so the swing is centred on upright)
        const tilt = (0.28 + 0.42 * Math.sin(clock * 0.55) + 0.08 * Math.sin(clock * 1.3)) * hover;
        const cr = Math.cos(tilt), sr = Math.sin(tilt);
        const r00 = cr * m00 - sr * m01, r01 = cr * m01 - sr * m11, r10 = sr * m00 + cr * m01, r11 = sr * m01 + cr * m11;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (dirty) ctx.clearRect(dirty[0], dirty[1], dirty[2], dirty[3]);
        const pad = sc * CELL * 0.75 + 2;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const c of cells) {
          let a = 1;
          if (drop > 0) {
            a = clamp((c.h - drop) / 0.15, 0, 1);
            if (a <= 0) continue;
          }
          const spread = 1 + (1 - a) * 0.5;                 // a breaking cell drifts outward as it fades
          const lx = (c.dx + fm * c.e * ac) * sc * spread, ly = (c.dy + fm * c.e * as) * sc * spread;
          const X = x + lx * cr - ly * sr, Y = y + lx * sr + ly * cr;
          if (X - pad > vw || Y - pad > vh || X + pad < 0 || Y + pad < 0) continue;
          ctx.globalAlpha = a;
          ctx.setTransform(A * r00, A * r10, A * r01, A * r11, X * dpr, Y * dpr);
          drawCell(-CELL / 2, -CELL / 2, CELL, c.t, (Y < seamY ? ON_PAPER : ON_INK)[Math.round(c.t * 100)]);
          if (X < minX) minX = X; if (Y < minY) minY = Y;
          if (X > maxX) maxX = X; if (Y > maxY) maxY = Y;
        }
        ctx.globalAlpha = 1;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        // behind her: her silhouette (where it really is on screen) hides the butterfly
        if (depth < -0.02 && minX < Infinity && pImg.complete) {
          const P = portrait.getBoundingClientRect();
          ctx.save();
          ctx.beginPath(); ctx.rect(minX - pad, minY - pad, maxX - minX + 2 * pad, maxY - minY + 2 * pad); ctx.clip();
          ctx.globalCompositeOperation = 'destination-out';
          ctx.drawImage(pImg, P.left, P.top, P.width, P.height);
          ctx.restore();
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        dirty = minX < Infinity
          ? [Math.floor((minX - pad) * dpr), Math.floor((minY - pad) * dpr), Math.ceil((maxX - minX + 2 * pad) * dpr), Math.ceil((maxY - minY + 2 * pad) * dpr)]
          : null;

        // keep going while it is visible or still catching up with the scroll; the scroll listener wakes it again
        const busy = (drop < 1 || Math.abs(s - sSm) > 0.5 || Math.abs(vS) > 1) && r.top < vh + 200;
        raf = busy ? requestAnimationFrame(frame) : 0;
        if (!busy && dirty) { ctx.clearRect(0, 0, canvas.width, canvas.height); dirty = null; }
      }
      const wake = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };

      layout();
      img.classList.add('is-flying');                        // the canvas takes over from the PNG
      window.addEventListener('scroll', wake, { passive: true });
      window.addEventListener('resize', () => { layout(); wake(); });
      // late fonts / images can move the portrait: measure the flight again
      window.addEventListener('load', () => { layout(); wake(); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { layout(); wake(); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
      wake();
    }
  })();

  /* ---------- 12. Project preview: the image opens, then shatters ----------
     The open preview is cut into 8 px tiles (the cursor no longer pushes them: that moved to the text, see 16).
     When a project opens, its dissolved pixels fly in from the project names.
     Every screenshot sits in the same fixed box (BOX_W, BOX_RATIO), tilted (data-tilt) and gently bobbing, opens whole and sharp, and after
     a moment (WAIT) shatters completely (SHATTER), from the left: each tile flies off as a piece (block → ring → dot) and fades.
     Desktop mouse only (the preview is hidden below 1100 px); reduced motion keeps the images.  */
  (() => {
    const box = document.querySelector('.ppreview');
    const projects = document.querySelector('.projects');
    if (!box || !projects || reduceMotion || !finePointer.matches) return;
    const imgs = [...box.querySelectorAll('.ppreview__img')];
    const canvas = document.createElement('canvas');
    canvas.className = 'ppreview__px';
    box.appendChild(canvas);
    box.classList.add('has-px');
    const ctx = canvas.getContext('2d');

    const TILE = 8;      // px per tile
    let W = 0, H = 0, dpr = 1, cur = null, shown = null, startT = 0, raf = 0, last = 0, seq = 0;
    const cache = new Map();
    const hash = (a, b) => {
      let h = Math.imul((a | 0) + 7919, 374761393) ^ Math.imul((b | 0) + 104729, 668265263);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    const smooth01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

    function size() {
      const r = box.getBoundingClientRect();
      const w = Math.round(r.width), h = Math.round(r.height);
      if (w === W && h === H) return;
      W = w; H = h; dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      cache.clear();
    }

    const SHATTER = true;    // false = the preview stays whole and sharp (no shatter)
    const WAIT = 600;    // ms the full screenshot stays sharp before it starts to shatter
    const MELT = 1400;   // ms for the break to sweep across the image, left → right
    const SPARKS = [];   // pieces that broke off: they drift left, turn into rings, then dots, and fade

    // Every screenshot gets the same box: BOX_W of the frame wide, BOX_RATIO wide:high, right-aligned,
    // vertically centred, on the tile grid. The image fills it (cropped to fit, from the centre).
    const BOX_W = 0.66, BOX_RATIO = 1.45;
    function fitRect() {
      const bw = Math.floor(W * BOX_W / TILE) * TILE, bh = Math.floor(bw / BOX_RATIO / TILE) * TILE;
      return [Math.floor((W - bw) / TILE - 3) * TILE, Math.round((H - bh) / 2 / TILE) * TILE, bw, bh];   // 3 tiles in from the right: room to tilt
    }
    // The screenshot, sharp, with rounded corners, cropped to the box and tilted like a card
    // dropped on a table: each image has its own angle (data-tilt on the <img>, in degrees).
    function drawSharp(g, img, [bx, by, bw, bh]) {
      const iw = img.naturalWidth, ih = img.naturalHeight, s = Math.max(bw / iw, bh / ih);
      const sw = bw / s, sh = bh / s;
      const tilt = (parseFloat(img.dataset.tilt) || 0) * Math.PI / 180;
      g.save();
      g.translate(bx + bw / 2, by + bh / 2); g.rotate(tilt); g.translate(-(bx + bw / 2), -(by + bh / 2));
      g.beginPath();
      if (g.roundRect) g.roundRect(bx, by, bw, bh, 8); else g.rect(bx, by, bw, bh);
      g.clip();
      g.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, bx, by, bw, bh);
      g.restore();
    }

    // Offscreen picture of one preview at canvas resolution, and its tiles.
    // Plain screenshots: "sharp" is the full image, "mix" is what is on screen; while it shatters,
    // tiles are cut out of "mix" one by one and fly off as pieces in their own colour.
    function build(img) {
      if (cache.has(img)) return cache.get(img);
      const layer = () => {
        const c = document.createElement('canvas');
        c.width = canvas.width; c.height = canvas.height;
        const g = c.getContext('2d'); g.scale(dpr, dpr);
        return [c, g];
      };
      const plain = img.classList.contains('ppreview__img--plain');
      const [sharp, sg] = layer();
      let mix = sharp;
      if (plain) { drawSharp(sg, img, fitRect()); [mix] = layer(); }
      else {
        const s = Math.min(W / img.naturalWidth, H / img.naturalHeight);
        const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
        sg.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }
      const data = sg.getImageData(0, 0, sharp.width, sharp.height).data;
      const tiles = [];
      const TD = TILE * dpr, cw = sharp.width, chh = sharp.height;
      for (let ty = 0; ty < H; ty += TILE) {
        for (let tx = 0; tx < W; tx += TILE) {
          let r = 0, g = 0, b = 0, n = 0;
          for (let yy = 0; yy < TD; yy += 2) {
            for (let xx = 0; xx < TD; xx += 2) {
              const X = Math.floor(tx * dpr + xx), Y = Math.floor(ty * dpr + yy);
              if (X >= cw || Y >= chh) continue;
              const k = (Y * cw + X) * 4;
              if (data[k + 3] > 16) { r += data[k]; g += data[k + 1]; b += data[k + 2]; n++; }
            }
          }
          if (!n) continue;
          const i = tx / TILE, j = ty / TILE;
          tiles.push({
            hx: tx, hy: ty, ox: 0, oy: 0, delay: 0, gone: false,
            col: `${r / n | 0},${g / n | 0},${b / n | 0}`,
            zone: plain ? 0 : 1 - smooth01(W * 0.5, W * 0.72, tx),   // 1 = dissolved part, 0 = sharp
            melt: 0.8 * clamp(tx / W, 0, 1) + 0.2 * hash(i + 41, j),   // when it breaks: left first
          });
        }
      }
      const entry = { sharp, mix, plain, tiles };
      cache.set(img, entry);
      return entry;
    }

    function show(img) {
      const token = ++seq;
      if (!img) { canvas.classList.remove('is-on'); return; }   // fades out on the last frame
      const go = () => {
        if (token !== seq) return;
        size();
        if (!W || !H) return;                           // preview hidden (narrow window)
        cur = build(img);
        startT = performance.now();
        SPARKS.length = 0;
        if (cur.plain) {                                // start again from the full, sharp screenshot
          const mg = cur.mix.getContext('2d');
          mg.setTransform(1, 0, 0, 1, 0, 0);
          mg.clearRect(0, 0, cur.mix.width, cur.mix.height);
          mg.drawImage(cur.sharp, 0, 0);
        }
        for (const t of cur.tiles) {
          t.gone = false;
          if (cur.plain) { t.ox = t.oy = 0; t.delay = 0; continue; }
          const z = 1 - smooth01(W * 0.45, W * 0.7, t.hx);   // the art's pixels fly in from the project names
          t.ox = -(50 + 170 * hash(t.hx, t.hy + 7)) * z;
          t.oy = (hash(t.hy, t.hx + 3) - 0.5) * 70 * z;
          t.delay = (1 - t.hx / W) * 260;               // the right side first
        }
        canvas.classList.add('is-on');
        wake();
      };
      if (img.loading === 'lazy') img.loading = 'eager';
      if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
    }

    function frame(now) {
      const dt = last ? Math.min((now - last) / 16.7, 3) : 1;
      last = now;
      if (!cur || !canvas.classList.contains('is-on')) { raf = 0; return; }
      const el = now - startT;
      const reveal = SHATTER ? W * Math.pow(1 - clamp(el / 700, 0, 1), 3) : 0;   // sharp part opens right → left (off: shows at once)
      // after a moment the whole screenshot shatters, tile by tile, from the left
      const melt = cur.plain && SHATTER ? clamp((el - WAIT) / MELT, 0, 1) : 0;
      const mg = cur.plain ? cur.mix.getContext('2d') : null;
      const kBack = 1 - Math.pow(1 - 0.075, dt);
      let change = 0;
      const moved = [];
      for (const t of cur.tiles) {
        if (t.gone) continue;
        if (mg && melt > t.melt) {                      // this tile breaks off: cut it out, it flies away as a piece
          t.gone = true;
          const X = t.hx * dpr, Y = t.hy * dpr, S = TILE * dpr;
          mg.setTransform(1, 0, 0, 1, 0, 0);
          mg.clearRect(X, Y, S, S);
          const h1 = hash(t.hx + 5, t.hy), h2 = hash(t.hy, t.hx + 9), h3 = hash(t.hx, t.hy + 13);
          SPARKS.push({
            x: t.hx + t.ox, y: t.hy + t.oy,
            vx: -(0.6 + 3.4 * h1), vy: (h2 - 0.5) * 3.6,   // a wide fan, mostly to the left
            life: 1, decay: 0.011 + 0.013 * h3,
            col: h3 < 0.12 ? '127,135,255' : t.col,       // now and then a piece in the accent blue
          });
          continue;
        }
        if (el >= t.delay) {                             // fly-in pixels settle home
          const nx = t.ox - t.ox * kBack, ny = t.oy - t.oy * kBack;
          change += Math.abs(nx - t.ox) + Math.abs(ny - t.oy);
          t.ox = Math.abs(nx) < 0.05 ? 0 : nx; t.oy = Math.abs(ny) < 0.05 ? 0 : ny;
        }
        if (el < t.delay || Math.abs(t.ox) + Math.abs(t.oy) > 0.2) moved.push(t);
      }

      const pic = cur.mix;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.beginPath(); ctx.rect(reveal, 0, W - reveal, H); ctx.clip();
      if (cur.plain) {                                  // the card is alive: it bobs and rocks a little on its own
        const [bx, by, bw, bh] = fitRect(), cx = bx + bw / 2, cy = by + bh / 2, ph = (seq % 4) * 1.7;
        const sec = el / 1000;
        ctx.translate(cx + Math.sin(sec * 2.1 + ph) * 3, cy + Math.sin(sec * 2.9 + ph) * 4);
        ctx.rotate((Math.sin(sec * 2.5 + ph) * 0.9) * Math.PI / 180);
        ctx.translate(-cx, -cy);
      }
      ctx.drawImage(pic, 0, 0, W, H);
      ctx.restore();
      for (const t of moved) ctx.clearRect(t.hx, t.hy, TILE, TILE);   // lift moved tiles off the picture…
      for (const t of moved) {                                          // …and draw them where they are now
        if (el < t.delay || (t.zone < 0.5 && t.hx < reveal)) continue;
        ctx.globalAlpha = clamp((el - t.delay) / 220, 0, 1);
        ctx.drawImage(pic, t.hx * dpr, t.hy * dpr, TILE * dpr, TILE * dpr, t.hx + t.ox, t.hy + t.oy, TILE, TILE);
      }
      ctx.globalAlpha = 1;

      // the pieces: a block in the image's colour → a ring → a dot, drifting left and fading
      for (let n = SPARKS.length - 1; n >= 0; n--) {
        const p = SPARKS[n];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(1.01, dt); p.vy *= Math.pow(0.997, dt);
        p.life -= p.decay * dt;
        if (p.life <= 0 || p.x < -TILE) { SPARKS.splice(n, 1); continue; }
        const x = Math.round(p.x / 2) * 2, y = Math.round(p.y / 2) * 2;   // stays on a pixel grid
        ctx.fillStyle = ctx.strokeStyle = `rgba(${p.col},${Math.min(1, p.life * 1.4).toFixed(3)})`;
        if (p.life > 0.66) ctx.fillRect(x, y, TILE - 1, TILE - 1);
        else if (p.life > 0.33) { ctx.lineWidth = 1; ctx.strokeRect(x + 1.5, y + 1.5, TILE - 4, TILE - 4); }
        else { const q = 1.2; ctx.fillRect(x + TILE / 2 - q, y + TILE / 2 - q, 2 * q, 2 * q); }
      }

      const busy = cur.plain && SHATTER && (el < WAIT + MELT + 100 || SPARKS.length);
      raf = change > 0.5 || el < 1000 || busy ? requestAnimationFrame(frame) : 0;
    }
    function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

    window.addEventListener('resize', () => { if (shown) { cache.clear(); show(shown); } });

    // follow the project list: whichever preview image is switched on
    const mo = new MutationObserver(() => {
      const on = imgs.find((i) => i.classList.contains('is-on')) || null;
      if (on !== shown) { shown = on; show(on); }
    });
    imgs.forEach((i) => mo.observe(i, { attributes: true, attributeFilter: ['class'] }));
  })();

  /* ---------- 13. Hero drift: the text floats gently around the still portrait ----------
     Idea from a "motion graphic portfolio" reference: the words drift slowly, each at its own pace,
     so the hero feels alive and has depth. She stays still (17/12/2026); only the blue block on her
     coat floats a little. Each layer floats on two slow sine waves; with a mouse, the layers also lean
     with the cursor at different depths (the tool tags in front move most). Uses the CSS `translate`
     property, so it adds to any transform a layer already has. Off with reduced motion; idle float only on touch. */
  (() => {
    const hero = document.querySelector('.hero');
    if (!hero || reduceMotion) return;
    // mx, my: px at the screen edge (mouse) · ix, iy: idle float px · sp: idle speed
    const LAYERS = [
      { sel: '.portrait__accent', mx: -10, my: -6, ix: 4, iy: 5, sp: 1.4, ph: 1.3 },
      // the text moves inside its columns: the columns stay put, so the butterfly can still line up with them (→ 11)
      { sel: '.hero__col--left > *', mx: -18, my: -10, ix: 6, iy: 5, sp: 0.8, ph: 2.2 },
      { sel: '.hero__col--right > :not(.bricks)', mx: -12, my: -7, ix: 5, iy: 6, sp: 0.9, ph: 4.0 },
      { sel: '.bricks', mx: -20, my: -12, ix: 6, iy: 6, sp: 1.1, ph: 5.1 },
    ].map((l) => ({ ...l, els: [...hero.querySelectorAll(l.sel)] })).filter((l) => l.els.length);
    if (!LAYERS.length) return;
    LAYERS.forEach((l) => l.els.forEach((el) => { el.style.willChange = 'translate'; }));

    let tx = 0, ty = 0, mx = 0, my = 0, t = 0, last = 0, raf = 0, inView = true;
    if (finePointer.matches) {
      window.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        tx = clamp((e.clientX / window.innerWidth - 0.5) * 2, -1, 1);
        ty = clamp((e.clientY / window.innerHeight - 0.5) * 2, -1, 1);
      }, { passive: true });
      document.documentElement.addEventListener('mouseleave', () => { tx = ty = 0; });
    }

    function frame(now) {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
      last = now; t += dt;
      const ease = 1 - Math.exp(-dt * 3.2);              // the layers catch up with the mouse slowly
      mx += (tx - mx) * ease; my += (ty - my) * ease;
      const k = clamp(window.innerWidth / 1440, 0.55, 1); // smaller moves on smaller screens
      for (const l of LAYERS) {
        const a = t * 0.9 * l.sp + l.ph;
        const fx = l.ix * (0.7 * Math.sin(a) + 0.3 * Math.sin(a * 2.3 + 1));
        const fy = l.iy * (0.7 * Math.sin(a * 0.8 + 2) + 0.3 * Math.sin(a * 1.9));
        const x = (fx - mx * l.mx) * k, y = (fy - my * l.my) * k;
        for (const el of l.els) el.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      }
      raf = inView && !document.hidden ? requestAnimationFrame(frame) : 0;
    }
    const wake = () => { if (!raf && inView && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; wake(); }).observe(hero);
    document.addEventListener('visibilitychange', wake);
    wake();
  })();

  /* ---------- 14. About butterfly: an introduction flight in depth ----------
     The butterfly on the About / Work edge (assets/data/butterfly-statement.json, same cell rules as 11).
     At rest it flaps and hovers on the edge. When About reaches the top of the screen it holds (pin) and
     the butterfly flies once round the statement, following perspective: it rises and goes far away
     (small and faint, behind the words), drifts across the top, comes round the left side, dips over the
     edge into Work's blue right in front of you (big, its cells turn white there), and lands back on the
     edge — the link down to the next section. Scrolling back flies it backwards. Same smoothing as 11:
     continuous wing fold, one curve at an even pace, a soft spring on the scroll.
     Reduced motion, or no data: no pin, the static PNG stays.                                       */
  (() => {
    const img = document.querySelector('.bf--about');
    const about = document.querySelector('.about');
    const pinEl = document.querySelector('.about-pin');
    const stage = document.querySelector('.about-stage');
    if (!img || !about || !pinEl || !stage || reduceMotion || !window.fetch) return;

    fetch('assets/data/butterfly-statement.json').then((r) => r.json()).then(start).catch(() => {});

    function start(data) {
      const canvas = document.createElement('canvas');
      canvas.className = 'bf-flight';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      const ctx = canvas.getContext('2d');

      // colour ramps (butterfly_pixel.py): light-cobalt texture on ink / white knockout on cobalt
      const lut = (stops) => Array.from({ length: 101 }, (_, i) => {
        const t = i / 100, n = stops.length - 1, k = Math.min(Math.floor(t * n), n - 1), f = t * n - k;
        const c = stops[k].map((v, j) => Math.round(v + (stops[k + 1][j] - v) * f));
        return `rgb(${c[0]},${c[1]},${c[2]})`;
      });
      const ON_INK = lut([[218, 221, 255], [141, 151, 255], [63, 75, 255]]);
      const ON_COBALT = lut([[244, 245, 247], [244, 245, 247]]);

      const [fw] = data.frame, [cx0, cy0] = data.center, [ox0, oy0] = data.origin, CELL = data.cell;
      const [hx, hy, HR, ac, as, BW] = data.axis;
      const cells = [];
      const flat = data.frames[0];
      for (let i = 0; i < flat.length; i += 3) {
        const px = ox0 + flat[i] * CELL + CELL / 2, py = oy0 + flat[i + 1] * CELL + CELL / 2;
        const u = ((px - hx) * ac + (py - hy) * as) / HR;
        cells.push({ dx: px - cx0, dy: py - cy0, e: Math.abs(u) > BW ? Math.sign(u) * (Math.abs(u) - BW) * HR : 0, t: flat[i + 2] / 1000 });
      }

      const smooth01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
      const lerp = (a, b, t) => a + (b - a) * t;
      const DEPTH = 600;                                  // perspective: size = DEPTH / (DEPTH + z)

      let dpr = 1, vw = 0, vh = 0, raf = 0, last = 0, phase = 0, clock = 0;
      let dirty = null, T = 1, stageTop = 0, k = 1, path = null;
      let sSm = null, vS = 0, lean = 0, prevX = null, glowAcc = 0;

      function layout() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        vw = window.innerWidth; vh = window.innerHeight;
        canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
        dirty = null;
        // About holds at the top of the screen for a bit more than a screen of scrolling
        pinEl.classList.add('is-pinned');
        stageTop = Math.min(0, vh - stage.offsetHeight);
        T = Math.round(vh * 0.65);
        pinEl.style.setProperty('--stage-top', stageTop + 'px');
        pinEl.style.setProperty('--travel', T + 'px');
        buildPath();
      }

      // The flight in About-stage coordinates: control points [x, y, z] (where it shows on screen while
      // About holds, and how far away it is: z > 0 behind the page, z < 0 in front), joined by one smooth
      // curve (Catmull-Rom), sampled with a running "cost" (distance + change of size) to walk it evenly.
      function buildPath() {
        const S = stage.getBoundingClientRect(), r = img.getBoundingClientRect();
        k = r.width / fw;
        const W = S.width, H = about.offsetHeight;
        const B = Math.max(80, vh - stageTop - H);       // the strip of Work's blue under About while it holds
        const R = [r.left - S.left + cx0 * k, r.top - S.top + cy0 * k];
        const ctrl = [
          [R[0], R[1], 0],                                 // on the edge
          [R[0] + 0.04 * W, R[1] - 0.5 * H, 300],          // rises, going away
          [0.62 * W, 0.12 * H, 1400],                      // far away above the words: tiny and faint
          [0.3 * W, 0.16 * H, 1500],                       // drifts left, far
          [0.08 * W, 0.52 * H, 650],                       // round the left side, coming closer
          [0.17 * W, H + 0.32 * B, -40],                   // over the edge into the blue, in front now
          [0.43 * W, H + 0.55 * B, -260],                  // right in front of you: big, white on blue
          [0.72 * W, H + 0.22 * B, -110],                  // heads back
          [R[0], R[1], 0],                                 // lands where it started
        ];
        const P = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
        const cr = (a, b, c, d, t) => {
          const t2 = t * t, t3 = t2 * t;
          return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
        };
        const pts = [];
        for (let i = 1; i < P.length - 2; i++) {
          for (let j = 0; j < 60; j++) {
            const t = j / 60, q = [0, 1, 2].map((m) => cr(P[i - 1][m], P[i][m], P[i + 1][m], P[i + 2][m], t));
            pts.push([q[0], q[1], DEPTH / (DEPTH + q[2])]);
          }
        }
        pts.push([R[0], R[1], 1]);
        const cost = [0];
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          cost.push(cost[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]) + 260 * k * Math.abs(Math.log(b[2] / a[2])));
        }
        path = { pts, cost, total: cost[cost.length - 1] };
      }
      function along(q) {
        const { pts, cost } = path, c = clamp(q, 0, 1) * path.total;
        let lo = 0, hi = cost.length - 1;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cost[mid] <= c) lo = mid; else hi = mid; }
        const f = cost[hi] > cost[lo] ? (c - cost[lo]) / (cost[hi] - cost[lo]) : 0;
        return pts[lo].map((v, j) => lerp(v, pts[hi][j], f));
      }
      const stageY = (s) => stageTop - Math.min(s, 0) - Math.max(0, s - T);

      function drawCell(X, Y, C, t, col) {
        ctx.fillStyle = col;
        const g = C * 0.07;
        if (t > 0.64) { ctx.fillRect(X + g, Y + g, C - 2 * g, C - 2 * g); return; }
        if (t > 0.2) {
          const w = t > 0.4 ? C * 0.238 : C * 0.143, L = C - 2 * g;
          ctx.fillRect(X + g, Y + g, L, w); ctx.fillRect(X + g, Y + C - g - w, L, w);
          ctx.fillRect(X + g, Y + g + w, w, L - 2 * w); ctx.fillRect(X + C - g - w, Y + g + w, w, L - 2 * w);
          if (t > 0.4) { const q = C * 0.15; ctx.fillRect(X + C / 2 - q, Y + C / 2 - q, 2 * q, 2 * q); }
          return;
        }
        const q = C * 0.14; ctx.fillRect(X + C / 2 - q, Y + C / 2 - q, 2 * q, 2 * q);
      }

      function frame(now) {
        const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
        last = now; clock += dt;

        // scroll progress since About started to hold, through a critically damped spring
        const s = stageTop - pinEl.getBoundingClientRect().top;
        if (sSm === null) sSm = s;
        const OM = 8;
        vS += (OM * OM * (s - sSm) - 2 * OM * vS) * dt;
        sSm += vS * dt;
        sSm = clamp(sSm, s - vh * 0.5, s + vh * 0.5);
        const speed = Math.min(Math.abs(vS) / 1500, 1);

        const S = stage.getBoundingClientRect();
        const seamY = about.getBoundingClientRect().bottom;
        const p = clamp(sSm / T, 0, 1);
        // gentle take-off and landing, an even pace in between
        let [x, y, size] = along(0.8 * (0.5 - 0.5 * Math.cos(Math.PI * p)) + 0.2 * p);
        x += S.left; y += stageY(sSm);
        const inFlight = smooth01(0, 0.05, p) * (1 - smooth01(0.95, 1, p));

        // always alive: flapping and a little hover; quicker in flight
        phase += dt * Math.PI * 2 * (1 + 1.3 * inFlight + 0.8 * speed);
        const amp = 0.3 + 0.3 * inFlight + 0.1 * Math.sin(clock * 0.7);
        const fold = 1 - amp * (0.5 - 0.5 * Math.cos(phase));
        x += (Math.sin(clock * 0.8) * 5 + Math.sin(clock * 2.1) * 1.5) * k;
        y += (Math.sin(clock * 1.3) * 4 + Math.sin(clock * 2.9) * 1.5) * k;
        // banks into its turns (leans the way it is flying), sways a little at rest
        if (prevX !== null && dt > 0) {
          const want = clamp((x - prevX) / dt / 900, -0.5, 0.5) * inFlight;
          lean += (want - lean) * (1 - Math.exp(-dt * 4));
        }
        prevX = x;
        const tilt = lean + 0.08 * Math.sin(clock * 0.6) * (1 - inFlight);
        const sc = size * k;
        // far away = faint as well as small (it is behind the words there)
        const alpha = size >= 1 ? 1 : clamp(0.42 + 0.58 * (size - 0.29) / 0.71, 0.42, 1);

        // in flight it lights a few background dots around it, more when it is near and fast
        if (bloomAt && inFlight > 0.5) {
          glowAcc += dt * (2 + 6 * speed) * Math.min(size, 1.6);
          const rad = Math.min(90 * sc, 240);
          for (let n = 0; glowAcc >= 1 && n < 3; n++, glowAcc -= 1) {
            const ang = Math.random() * Math.PI * 2, d = rad * Math.sqrt(Math.random());
            bloomAt(x + Math.cos(ang) * d, y + Math.sin(ang) * d, (1 - d / rad) * Math.min(size, 1));
          }
          glowAcc = Math.min(glowAcc, 1);
        }

        // wing fold (cells slide toward the body and foreshorten), then the lean
        const fm = fold - 1;
        const m00 = 1 + fm * ac * ac, m01 = fm * ac * as, m11 = 1 + fm * as * as;
        const cr = Math.cos(tilt), sr = Math.sin(tilt);
        const r00 = cr * m00 - sr * m01, r01 = cr * m01 - sr * m11, r10 = sr * m00 + cr * m01, r11 = sr * m01 + cr * m11;
        const A = dpr * sc;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (dirty) ctx.clearRect(dirty[0], dirty[1], dirty[2], dirty[3]);
        const pad = sc * CELL * 0.75 + 2;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        ctx.globalAlpha = alpha;
        for (const c of cells) {
          const lx = (c.dx + fm * c.e * ac) * sc, ly = (c.dy + fm * c.e * as) * sc;
          const X = x + lx * cr - ly * sr, Y = y + lx * sr + ly * cr;
          if (X - pad > vw || Y - pad > vh || X + pad < 0 || Y + pad < 0) continue;
          ctx.setTransform(A * r00, A * r10, A * r01, A * r11, X * dpr, Y * dpr);
          drawCell(-CELL / 2, -CELL / 2, CELL, c.t, (Y < seamY ? ON_INK : ON_COBALT)[Math.round(c.t * 100)]);
          if (X < minX) minX = X; if (Y < minY) minY = Y;
          if (X > maxX) maxX = X; if (Y > maxY) maxY = Y;
        }
        ctx.globalAlpha = 1;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        dirty = minX < Infinity
          ? [Math.floor((minX - pad) * dpr), Math.floor((minY - pad) * dpr), Math.ceil((maxX - minX + 2 * pad) * dpr), Math.ceil((maxY - minY + 2 * pad) * dpr)]
          : null;

        // run while it is on screen (or still catching up with the scroll)
        const r = img.getBoundingClientRect();
        const near = r.bottom > -300 && r.top < vh + 300;
        const busy = near || (p > 0 && p < 1) || Math.abs(s - sSm) > 0.5;
        raf = busy ? requestAnimationFrame(frame) : 0;
        if (!busy && dirty) { ctx.clearRect(0, 0, canvas.width, canvas.height); dirty = null; }
      }
      const wake = () => { if (!raf) { last = 0; prevX = null; raf = requestAnimationFrame(frame); } };

      layout();
      img.classList.add('is-flying');                        // the canvas takes over from the PNG
      window.addEventListener('scroll', wake, { passive: true });
      window.addEventListener('resize', () => { layout(); wake(); });
      window.addEventListener('load', () => { layout(); wake(); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { layout(); wake(); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
      wake();
    }
  })();

  /* ---------- 15. Pixel edges: alive, and dissolving little by little ----------
     The edge PNGs (1440 × 96, 12px cells @2x) are redrawn on a canvas cell by cell, so each cell can move.
     Cells near the boundary stay put (the edge keeps its shape); the further out a cell sits, the more
     often it comes loose: it drifts away from the boundary in small pixel steps, shrinks and fades, then
     settles back in. As the boundary rises toward the top of the screen, more cells come loose.
     Reduced motion: the static PNG stays.                                                            */
  (() => {
    const edges = document.querySelectorAll('.edge');
    if (!edges.length || reduceMotion) return;
    const SRC = 24, CELL = 12, COLS = 120, ROWS = 8, PAD = 60;   // source tile @2x, CSS cell, grid, room to drift
    const hash = (a, b, s) => {
      let h = Math.imul(a + 31 * s, 374761393) ^ Math.imul(b + 17 * s, 668265263);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    // per cell: how loose it is (0 at the boundary → 1 at the outer rows), its rhythm, and which way it drifts
    const cells = [];
    for (let j = 0; j < ROWS; j++) {
      const dist = Math.abs(j + 0.5 - ROWS / 2) / (ROWS / 2);      // 0.125 … 0.875
      for (let i = 0; i < COLS; i++) {
        cells.push({
          i, j,
          loose: clamp((dist - 0.1) * 1.4, 0, 1) + hash(i, j, 1) * 0.08,   // ≈ 0.04 · 0.39 · 0.74 · 1
          pick: hash(i, j, 2),
          period: 1.2 + 1.6 * hash(i, j, 3),                         // seconds per loose-and-return cycle
          phase: hash(i, j, 4),
          far: 1 + Math.floor(hash(i, j, 5) * 4),                   // 1–4 cells away
          side: (hash(i, j, 6) - 0.5) * 1.4,
          dir: j < ROWS / 2 ? -1 : 1,                                // away from the boundary
        });
      }
    }
    const ease = (t) => t * t * (3 - 2 * t);
    const snap = (v) => Math.round(v / 3) * 3;                       // move in 3px steps, like pixels

    edges.forEach((el) => {
      const url = (getComputedStyle(el).backgroundImage.match(/url\(["']?(.*?)["']?\)/) || [])[1];
      if (!url) return;
      const img = new Image();
      img.src = url;
      const canvas = document.createElement('canvas');
      canvas.className = 'edge__fx';
      canvas.setAttribute('aria-hidden', 'true');
      const ctx = canvas.getContext('2d');
      let W = 0, dpr = 1, raf = 0, inView = false;

      function size() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = el.clientWidth;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round((96 + 2 * PAD) * dpr);
      }

      function frame(now) {
        const t = now / 1000;
        // 0 while the boundary is low on the screen → 1 as it reaches the top: more cells come loose
        const r = el.getBoundingClientRect(), vh = window.innerHeight;
        const lift = clamp(1 - (r.top + 48) / vh, 0, 1);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, 96 + 2 * PAD);
        const reps = Math.ceil(W / 1440);
        for (const c of cells) {
          let dx = 0, dy = 0, s = 1, a = 1;
          if (c.pick < c.loose * (0.85 + 0.5 * lift)) {
            const u = (t / c.period + c.phase) % 1;
            if (u < 0.42) {                                          // drifting off: away, smaller, fainter
              const k = ease(u / 0.42);
              dy = snap(c.dir * c.far * CELL * (1 + 0.6 * lift) * k);
              dx = snap(c.side * CELL * k);
              s = 1 - 0.55 * k; a = 1 - k;
            } else if (u < 0.62) {
              continue;                                              // gone for a moment
            } else if (u < 0.78) {                                   // settles back into place
              const k = ease((u - 0.62) / 0.16);
              s = 0.45 + 0.55 * k; a = k;
            }
          }
          ctx.globalAlpha = a;
          const d = CELL * s, o = (CELL - d) / 2;
          for (let n = 0; n < reps; n++) {
            const x = n * 1440 + c.i * CELL + dx + o;
            if (x > W) break;
            ctx.drawImage(img, c.i * SRC, c.j * SRC, SRC, SRC, x, PAD + c.j * CELL + dy + o, d, d);
          }
        }
        ctx.globalAlpha = 1;
        raf = inView ? requestAnimationFrame(frame) : 0;
      }
      const wake = () => { if (!raf && inView) raf = requestAnimationFrame(frame); };

      const go = () => {
        size();
        el.appendChild(canvas);
        el.classList.add('is-live');                                 // the canvas takes over from the PNG
        new IntersectionObserver((e) => { inView = e[0].isIntersecting; wake(); }, { rootMargin: '100px 0px' }).observe(el);
        window.addEventListener('resize', size);
      };
      if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
    });
  })();

  /* ---------- 16. Page text: letters scatter from the cursor ----------
     The effect the preview image used to have: each letter near the cursor is pushed out of the way
     (veering a little) and floats back on a soft spring; the cursor itself is eased so nothing jumps.
     All text on the page EXCEPT the project list (it has to stay readable), links and buttons, and decorative / live-updated bits.
     Letters are grouped by block so only blocks near the cursor are measured. Desktop mouse only.  */
  (() => {
    if (reduceMotion || !finePointer.matches) return;
    const R = 90;            // how far from the cursor letters react
    const SKIP = '.projects, .rs, .sw, a, button, [aria-hidden="true"], [data-local-time], script, style, noscript, canvas';   // links and buttons stay still
    const BLOCK = 'h1, h2, h3, h4, p, li';
    const hash = (n) => { let h = Math.imul(n + 7919, 374761393); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const blocks = new Map();   // block element → { el, chars, push }
    let n = 0;

    // Every text node to split (collected first: splitting changes the tree)
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (t) => (!t.textContent.trim() || t.parentElement.closest(SKIP)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);

    for (const node of nodes) {
      const parent = node.parentElement;
      const host = parent.closest(BLOCK) || parent;
      let b = blocks.get(host);
      if (!b) {
        const fs = parseFloat(getComputedStyle(host).fontSize) || 16;
        b = { el: host, chars: [], push: clamp(fs * 0.55, 9, 34), live: false };
        blocks.set(host, b);
      }
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        const w = document.createElement('span');
        w.className = 'tx-w';
        for (const ch of part) {
          const c = document.createElement('span');
          c.className = 'tx-c';
          c.textContent = ch;
          w.appendChild(c);
          n++;
          b.chars.push({ el: c, ox: 0, oy: 0, vx: 0, vy: 0, w: 0.55 + 0.9 * hash(n), a: (hash(n + 999) - 0.5) * 1.1 });
        }
        frag.appendChild(w);
      });
      parent.replaceChild(frag, node);
    }
    const list = [...blocks.values()];

    let mx = -1e4, my = -1e4, sx = -1e4, sy = -1e4, raf = 0, last = 0;
    const K_OUT = 0.07, K_BACK = 0.035, DAMP = 0.8;   // spring: pull, and how much speed is kept per frame
    function frame(now) {
      const dt = last ? Math.min((now - last) / 16.7, 3) : 1;
      last = now;
      // the cursor the letters "feel" glides after the real one
      if (mx < -1e3) { sx = sy = -1e4; }
      else if (sx < -1e3) { sx = mx; sy = my; }
      else { const e = 1 - Math.pow(1 - 0.3, dt); sx += (mx - sx) * e; sy += (my - sy) * e; }
      const damp = Math.pow(DAMP, dt);
      let change = Math.abs(mx - sx) + Math.abs(my - sy);
      for (const b of list) {
        let near = false;
        if (sx > -1e3) {
          const r = b.el.getBoundingClientRect();
          near = r.width > 0 && sx > r.left - R && sx < r.right + R && sy > r.top - R && sy < r.bottom + R;
        }
        if (!near && !b.live) continue;
        b.live = false;
        for (const t of b.chars) {
          let tx = 0, ty = 0;
          if (near) {
            const r = t.el.getBoundingClientRect();       // includes the current offset: take it back out
            const dx = r.left + r.width / 2 - t.ox - sx, dy = r.top + r.height / 2 - t.oy - sy;
            const d2 = dx * dx + dy * dy;
            if (d2 < R * R) {
              const d = Math.sqrt(d2) || 1, q = 1 - d / R, f = q * q * (3 - 2 * q) * 0.8 * b.push * t.w;   // soft falloff
              const c = Math.cos(t.a), sn = Math.sin(t.a), ux = dx / d, uy = dy / d;
              tx = (ux * c - uy * sn) * f; ty = (ux * sn + uy * c) * f;
            }
          }
          if (!tx && !ty && !t.ox && !t.oy && !t.vx && !t.vy) continue;
          const k = tx || ty ? K_OUT : K_BACK;           // a little quicker out of the way than back
          t.vx = (t.vx + (tx - t.ox) * k * dt) * damp;
          t.vy = (t.vy + (ty - t.oy) * k * dt) * damp;
          t.ox += t.vx * dt; t.oy += t.vy * dt;
          const moving = Math.abs(t.vx) + Math.abs(t.vy);
          change += moving;
          if (!tx && !ty && moving < 0.01 && Math.abs(t.ox) + Math.abs(t.oy) < 0.1) { t.ox = t.oy = t.vx = t.vy = 0; }
          else if (moving > 0.01 || (!tx && !ty)) b.live = true;   // resting under a still cursor: let the loop sleep
          t.el.style.transform = t.ox || t.oy
            ? `translate3d(${t.ox.toFixed(2)}px,${t.oy.toFixed(2)}px,0) rotate(${(t.ox * 0.3).toFixed(2)}deg)` : '';
        }
      }
      raf = change > 0.02 || list.some((b) => b.live) ? requestAnimationFrame(frame) : 0;
    }
    const wake = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      wake();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { mx = my = -1e4; wake(); });
    window.addEventListener('scroll', () => { if (mx > -1e3) wake(); }, { passive: true });
  })();

  /* ---------- 19. Footer butterfly: plays with the cursor ----------
     The PNG sits on a regular 36px grid, so every cell is cut straight out of it and redrawn on a canvas:
     - first time in view: the cells fly in and build the butterfly; then it flaps slowly and hovers
     - cursor close: it leans towards the cursor and flaps faster; cells under a moving cursor are pushed
       aside and spring back
     - click / tap on it: it bursts into pixels and puts itself back together
     Reduced motion: the static PNG stays.                                                            */
  (() => {
    const img = document.querySelector('.bf--footer');
    const footer = document.querySelector('.footer');
    if (!img || !footer || reduceMotion || !('IntersectionObserver' in window)) return;
    if (img.complete && img.naturalWidth) start(); else img.addEventListener('load', start, { once: true });

    function start() {
      const GRID = 36, W = img.naturalWidth, H = img.naturalHeight;
      const COLS = Math.round(W / GRID), ROWS = Math.round(H / GRID);
      let px;
      try {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0);
        px = g.getImageData(0, 0, W, H).data;
      } catch (e) { return; }                              // pixels not readable (file://): keep the PNG

      // the body line, in image px: the wings fold around it
      const HX = 756, HY = 740, NX = 0.973, NY = -0.232, BODY = 44;
      const cells = [], at = new Map();
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        let on = false;
        for (let y = r * GRID + 3; y < (r + 1) * GRID && !on; y += 5)
          for (let x = c * GRID + 3; x < (c + 1) * GRID; x += 5) if (px[(y * W + x) * 4 + 3] > 40) { on = true; break; }
        if (!on) continue;
        const hx = (c + 0.5) * GRID, hy = (r + 0.5) * GRID;
        const u = (hx - HX) * NX + (hy - HY) * NY;
        const a = Math.random() * Math.PI * 2, d = 500 + Math.random() * 900;
        cells.push({ c, r, hx, hy, e: Math.abs(u) > BODY ? u - Math.sign(u) * BODY : 0,
          x: Math.cos(a) * d, y: Math.sin(a) * d, vx: 0, vy: 0, wait: 6 + Math.random() * 26, k: 0.75 + Math.random() * 0.5 });
        at.set(c + ',' + r, 1);
      }
      if (!cells.length) return;
      px = null;

      const canvas = document.createElement('canvas');
      canvas.className = 'bf-play';
      canvas.setAttribute('aria-hidden', 'true');
      img.after(canvas);
      const ctx = canvas.getContext('2d');
      let k = 1, dpr = 1, padL = 0, padT = 0, cw = 0, ch = 0;
      let raf = 0, last = 0, seen = false, visible = false;
      let mx = -1e4, my = -1e4, clientX = null, clientY = null;      // cursor, in image px / on screen
      let tx = 0, ty = 0, tilt = 0, excite = 0, phase = 0, clock = 0;
      let stir = 0;                                          // how much the cursor is moving: a still one lets the wings close up

      function layout() {
        const w = img.offsetWidth; if (!w) return;
        const host = canvas.offsetParent || footer, hr = host.getBoundingClientRect();
        k = w / W; dpr = Math.min(window.devicePixelRatio || 1, 2);
        // room around it for flying cells, never past the sides of the screen
        const left = hr.left + img.offsetLeft, right = document.documentElement.clientWidth - left - w;
        padL = clamp(left, 0, 140); padT = 90;
        cw = w + padL + clamp(right, 0, 140); ch = img.offsetHeight + padT * 2;
        canvas.style.cssText = `left:${img.offsetLeft - padL}px;top:${img.offsetTop - padT}px;width:${cw}px;height:${ch}px`;
        canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
        wake();
      }

      function locate() {
        if (clientX === null) { mx = my = -1e4; return; }
        const r = canvas.getBoundingClientRect();
        mx = (clientX - r.left - padL) / k; my = (clientY - r.top - padT) / k;
      }
      const over = () => {                                   // on (or right next to) a cell
        const c = Math.floor((mx - tx) / GRID), r = Math.floor((my - ty) / GRID);
        for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (at.has((c + i) + ',' + (r + j))) return true;
        return false;
      };

      const R = 190;                                         // reach of the cursor, image px
      function step(fold) {
        const dx = mx - HX, dy = my - HY, dist = Math.hypot(dx, dy), near = clamp(1 - dist / 1500, 0, 1);
        const pull = near > 0 ? Math.min(1, dist / 300) * near : 0;
        tx += ((dist ? dx / dist : 0) * 80 * pull - tx) * 0.06;
        ty += ((dist ? dy / dist : 0) * 60 * pull - ty) * 0.06;
        tilt += (clamp(dx / 900, -1, 1) * 0.13 * near - tilt) * 0.06;
        excite += (Math.max(near > 0.35 ? (near - 0.35) * 0.9 : 0, 0) - excite) * 0.03;
        stir *= 0.95;
        for (const c of cells) {
          if (c.wait > 0) { c.wait--; continue; }
          const X = c.hx - NX * c.e * fold + c.x + tx, Y = c.hy - NY * c.e * fold + c.y + ty;
          const ax = X - mx, ay = Y - my, d = Math.hypot(ax, ay);
          if (d < R) { const f = (1 - d / R) * 13 * stir * c.k; c.vx += (ax / (d || 1)) * f; c.vy += (ay / (d || 1)) * f; }
          c.vx = (c.vx - c.x * 0.035 * c.k) * 0.84;
          c.vy = (c.vy - c.y * 0.035 * c.k) * 0.84;
          c.x += c.vx; c.y += c.vy;
        }
      }

      function draw(fold, bob) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const s = k * dpr, cos = Math.cos(tilt) * s, sin = Math.sin(tilt) * s;
        const ox = (padL + (HX + tx) * k) * dpr, oy = (padT + (HY + ty + bob) * k) * dpr;
        ctx.setTransform(cos, sin, -sin, cos, ox, oy);      // turns around the body
        const size = GRID * (1 - fold * 0.25);
        for (const c of cells) {
          const away = Math.hypot(c.x, c.y);
          ctx.globalAlpha = c.wait > 0 ? 0 : clamp(1.15 - away / 900, 0, 1);
          if (!ctx.globalAlpha) continue;
          const q = c.e ? size : GRID;
          ctx.drawImage(img, c.c * GRID, c.r * GRID, GRID, GRID,
            c.hx - NX * c.e * fold + c.x - HX - q / 2, c.hy - NY * c.e * fold + c.y - HY - q / 2, q, q);
        }
        ctx.globalAlpha = 1;
      }

      function tick(now) {
        raf = 0;
        const n = last ? clamp((now - last) / 16.7, 0.2, 3) : 1;
        last = now;
        clock += n / 60; phase += n / 60 * (1.7 + excite * 14);
        const amp = 0.13 + Math.min(excite, 0.6) * 0.75;
        const fold = amp * (0.5 - 0.5 * Math.cos(phase));     // 0 = wings open
        locate();
        for (let i = Math.max(1, Math.round(n)); i > 0; i--) step(fold);
        draw(fold, Math.sin(clock * 1.3) * 12);
        if (visible) raf = requestAnimationFrame(tick);
      }
      function wake() { if (visible && !raf) { last = 0; raf = requestAnimationFrame(tick); } }

      function burst() {
        for (const c of cells) {
          const ax = c.hx + tx - mx, ay = c.hy + ty - my, d = Math.hypot(ax, ay) || 1;
          const f = (60 + Math.random() * 130) * clamp(1.25 - d / 1500, 0.35, 1), a = Math.atan2(ay, ax) + (Math.random() - 0.5) * 1.1;
          c.vx += Math.cos(a) * f; c.vy += Math.sin(a) * f;
        }
        excite = 1.1;
      }

      footer.addEventListener('pointermove', (e) => {
        if (clientX !== null) stir = Math.min(1, stir + Math.hypot(e.clientX - clientX, e.clientY - clientY) / 60);
        clientX = e.clientX; clientY = e.clientY; locate();
        footer.style.cursor = over() && !e.target.closest('a, button') ? 'pointer' : '';
      }, { passive: true });
      const leave = () => { clientX = null; footer.style.cursor = ''; };
      footer.addEventListener('pointerleave', leave);
      footer.addEventListener('pointercancel', leave);
      footer.addEventListener('click', (e) => {
        if (e.target.closest('a, button')) return;
        clientX = e.clientX; clientY = e.clientY; locate();
        if (over()) burst();
        if (e.pointerType === 'touch') leave();
      });

      img.classList.add('is-flying');                        // the canvas takes over
      layout();
      new IntersectionObserver(([en]) => {
        visible = en.isIntersecting && (seen || en.intersectionRatio >= 0.3);
        if (visible) { seen = true; wake(); }
      }, { threshold: [0, 0.3] }).observe(img);
      new ResizeObserver(layout).observe(footer);
    }
  })();

  /* ---------- 17. Resume: Save as PDF ---------- */
  document.querySelectorAll('[data-print]').forEach((b) => b.addEventListener('click', () => window.print()));

  /* ---------- 18. Case studies: once the page is up, fetch the remaining sections so menu jumps never land on a blank ---------- */
  window.addEventListener('load', () => document.querySelectorAll('.cs-sec img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; }));
})();
