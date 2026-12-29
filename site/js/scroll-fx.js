/* Home page, scroll effects. Everything follows the scroll through one soft spring, and runs backwards too.
   1. Hero text: the two columns slide apart and fade while the butterfly grows
   2. Pixel tide: the next section rises over the last one in cells (Hero → About, About → Work, Work → Contact)
   3. Headings: uncovered cell by cell, with cobalt cells at the front
   Reduced motion: none of this runs. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (t) => t * t * (3 - 2 * t);
  const ACCENT = '#2f3cff', PALE = '#8d97ff';
  const hash = (a, b) => {
    let h = Math.imul(a + 91, 374761393) ^ Math.imul(b + 47, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const topOf = (el) => el.getBoundingClientRect().top;
  const parts = [];                    // { goal(): 0–1, draw(p) }

  /* ---------- 1. Hero text ---------- */
  const pin = $('.hero-pin'), heroStage = $('.hero-stage'), edge = $('.edge--hero');
  if (pin && heroStage) {
    const lines = [];
    [['.hero__col--left', -1], ['.hero__col--right', 1]].forEach(([s, dir]) =>
      document.querySelectorAll(`${s} > *`).forEach((el, i) => lines.push({ el, dir, far: 1 + i * 0.35 })));
    parts.push({
      goal: () => {
        const travel = pin.offsetHeight - heroStage.offsetHeight;
        if (innerWidth < 1100 || travel < 50) return 0;      // stacked layout: the text has already scrolled away
        return clamp((-topOf(pin) - travel * 0.45) / (travel * 0.55 + innerHeight * 0.35), 0, 1);
      },
      draw: (p) => lines.forEach((l) => {
        l.el.style.transform = p ? `translateX(${(l.dir * l.far * innerWidth * 0.13 * p * p).toFixed(1)}px)` : '';
        l.el.style.opacity = p ? (1 - smooth(clamp(p * 1.15, 0, 1))).toFixed(3) : '';
      }),
    });
  }

  /* ---------- 2. Pixel tide ---------- */
  function tide(host, { goal, level, color, sparks, onDraw }) {
    if (!host) return;
    const cv = document.createElement('canvas');
    cv.className = 'tide';
    cv.setAttribute('aria-hidden', 'true');
    host.appendChild(cv);
    const g = cv.getContext('2d');
    let W = 0, H = 0, C = 24, dpr = 1, shore = [];
    const size = () => {
      C = innerWidth < 700 ? 16 : 24;
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = host.clientWidth; H = C * 26;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.height = H + 'px';
      // the shoreline: slow waves plus a little noise, one value per column
      shore = Array.from({ length: Math.ceil(W / C) }, (_, i) =>
        0.72 + 0.2 * Math.sin(i * 0.23 + 1) + 0.14 * Math.sin(i * 0.61) + 0.34 * (hash(i, 3) - 0.5));
    };
    size();
    parts.push({
      size, goal,
      draw: (p) => {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, W, H);
        const L = level(p), fill = color();
        if (onDraw) onDraw(p);
        if (L <= 0) return;
        shore.forEach((s, i) => {
          const h = L * s;
          for (let r = 0; r < Math.min(26, h + 5); r++) {
            const n = hash(i, r), x = i * C, y = H - (r + 1) * C;
            const v = h - r + (n - 0.5) * 1.6 * Math.min(1, L);              // > 1 full · 0–1 growing · below: a few loose cells ahead
            if (v >= 1) { g.fillStyle = fill; g.fillRect(x, y, C + 0.5, C + 0.5); continue; }
            const loose = v < 0;
            if (loose && (n > 0.2 || v < -Math.min(4, L * 0.7))) continue;
            const k = loose ? 0.5 * (1 + v / 4) : 0.35 + 0.65 * v;
            const d = Math.max(3, C * k), o = (C - d) / 2;
            const c = hash(i + 200, r) < 0.3 ? sparks[r % sparks.length] : fill;
            if (loose && n < 0.08) { g.strokeStyle = c; g.lineWidth = 1.5; g.strokeRect(x + o, y + o, d, d); }
            else { g.fillStyle = c; g.fillRect(x + o, y + o, d, d); }
          }
        });
      },
    });
  }

  const work = $('.sw'), stage = $('.sw__stage'), about = $('.about-stage'), footer = $('.footer');
  if (pin && heroStage) tide(heroStage, {
    // two steps: while the hero is held the ink already climbs a little, then it rises fully as About comes in
    goal: () => {
      const travel = pin.offsetHeight - heroStage.offsetHeight, end = Math.min(innerHeight, heroStage.offsetHeight);
      const bottom = heroStage.getBoundingClientRect().bottom;
      const held = travel > 50 ? clamp(1 - (pin.getBoundingClientRect().bottom - bottom) / travel, 0, 1) : 0;
      return 0.3 * held + 0.7 * clamp(1 - bottom / end, 0, 1);
    },
    level: (p) => 21 * p,
    color: () => '#17181c',
    sparks: [ACCENT, PALE, ACCENT],
    onDraw: (p) => { if (edge) edge.style.opacity = (1 - clamp(p / 0.12, 0, 1)).toFixed(3); },   // the resting edge hands over to the tide
  });
  if (work && about) tide(about, {
    // sits on About's lower edge: low and uneven while About is held, rises once it lets go
    goal: () => clamp(1 - about.getBoundingClientRect().bottom / Math.min(innerHeight, about.offsetHeight), 0, 1),
    level: (p) => 1.4 + 19 * p,
    color: () => {
      const c = getComputedStyle(work.dataset.view === 'motion' && stage ? stage : work).backgroundColor;
      about.parentElement.style.background = c;              // the strip under About while it is held
      return c;
    },
    sparks: [PALE, '#f4f5f7', ACCENT],
  });
  const footerIn = () => footer ? clamp((innerHeight - topOf(footer)) / Math.min(innerHeight, footer.offsetHeight), 0, 1) : 0;
  tide(footer, {
    goal: footerIn,
    level: (p) => 1.4 * Math.min(1, p * 6) + 12 * Math.sin(Math.PI * p),   // swells as Contact comes in, then settles
    color: () => '#f4f5f7',
    sparks: [ACCENT, ACCENT, PALE],
  });
  if (footer) footer.classList.add('has-tide');

  /* ---------- 3. Headings ---------- */
  function uncover(el, goal, front) {
    if (!el) return;
    const cv = document.createElement('canvas');
    cv.className = 'uncover';
    cv.setAttribute('aria-hidden', 'true');
    el.parentElement.classList.add('uncover-host');
    el.parentElement.appendChild(cv);
    const g = cv.getContext('2d');
    let W = 0, H = 0, C = 16, dpr = 1;
    const M = 8;                       // room for descenders
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = el.offsetWidth + M; H = el.offsetHeight + M;
      C = H > 80 ? 18 : 10;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.cssText = `left:${el.offsetLeft}px;top:${el.offsetTop}px;width:${W}px;height:${H}px`;
    };
    size();
    parts.push({
      size, goal,
      draw: (p) => {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, W, H);
        if (p >= 0.999) { el.style.clipPath = ''; return; }
        let path = '';
        const cols = Math.ceil(W / C), rows = Math.ceil(H / C);
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          const at = 0.5 * i / cols + 0.16 * j / rows + 0.2 * hash(i, j);     // when this cell opens
          const k = (p * 1.02 - at) / 0.12;
          if (k >= 1) path += `M${i * C} ${j * C}h${C}v${C}h${-C}z`;
          else if (k > 0 && hash(i, j + 50) < 0.55) {
            const d = C * (0.35 + 0.65 * k), o = (C - d) / 2;
            g.fillStyle = front[(i + j) % front.length];
            g.fillRect(i * C + o, j * C + o, d, d);
          }
        }
        el.style.clipPath = path ? `path("${path}")` : 'inset(0 0 100% 0)';
      },
    });
  }
  if (work && about) uncover($('.sw__head h2'), () => clamp((innerHeight * 0.52 - topOf(work)) / (innerHeight * 0.4), 0, 1), ['#f4f5f7', PALE]);
  uncover($('.footer__headline'), () => clamp((footerIn() - 0.4) / 0.55, 0, 1), [ACCENT, PALE]);

  /* ---------- One loop for all: runs only while something is still catching up ---------- */
  let raf = 0, last = 0;
  function frame(now) {
    const ease = 1 - Math.exp(-(last ? Math.min((now - last) / 1000, 0.05) : 0.016) * 9);
    last = now;
    let busy = false;
    const goals = parts.map((q) => q.goal());                // read everything first, then draw
    parts.forEach((q, i) => {
      const to = goals[i];
      let p = q.p === undefined ? to : q.p + (to - q.p) * ease;
      if (Math.abs(to - p) < 0.0008) p = to; else busy = true;
      if (p !== q.p || q.dirty) { q.p = p; q.dirty = false; q.draw(p); }
    });
    raf = busy ? requestAnimationFrame(frame) : 0;
    if (!busy) last = 0;
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const resize = () => { parts.forEach((q) => { if (q.size) q.size(); q.dirty = true; }); wake(); };
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', resize);
  addEventListener('load', resize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
  // Motion / List changes the colour behind the tide
  if (work) new MutationObserver(resize).observe(work, { attributes: true, attributeFilter: ['data-view'] });
  wake();
})();
