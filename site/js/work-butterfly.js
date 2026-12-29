/* Work page, About me: the pixel butterfly flies in and follows the cursor, then leaves with it.
   Same cells as the home hero (assets/data/butterfly-hero.json). Desktop mouse only; off with reduced motion. */
(() => {
  const area = document.querySelector('.wk-intro');
  if (!area || matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const SIZE = 0.36;            // butterfly scale (about 80 px wide)
  const PULL = 22, DRAG = 7;    // how eagerly it follows / how much it floats
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  fetch('assets/data/butterfly-hero.json').then((r) => r.json()).then(start).catch(() => {});

  function start(data) {
    const cv = document.createElement('canvas');
    cv.className = 'wk-bf';
    cv.setAttribute('aria-hidden', 'true');
    area.appendChild(cv);
    const g = cv.getContext('2d');

    const [cx, cy] = data.center, [ox, oy] = data.origin, CELL = data.cell, [hx, hy, HR, ac, as, BW] = data.axis;
    const cells = [], flat = data.frames[0];
    for (let i = 0; i < flat.length; i += 3) {
      const px = ox + flat[i] * CELL + CELL / 2, py = oy + flat[i + 1] * CELL + CELL / 2;
      const u = ((px - hx) * ac + (py - hy) * as) / HR;
      cells.push({ dx: px - cx, dy: py - cy, e: Math.abs(u) > BW ? Math.sign(u) * (Math.abs(u) - BW) * HR : 0, t: flat[i + 2] / 1000 });
    }
    const blue = (t) => (t > 0.75 ? '#1f29c4' : t > 0.4 ? '#2f3cff' : '#5560ff');

    let w = 0, h = 0, dpr = 1, raf = 0, last = 0, clock = 0, phase = 0, lean = 0, shed = 0, side = 1, dirty = null;
    let here = false, mx = 0, my = 0, client = null;     // the cursor, in the area
    let x = 0, y = 0, vx = 0, vy = 0, out = true;        // the butterfly; out = resting outside, not drawn
    const bits = [];

    function layout() {
      w = area.clientWidth; h = area.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      dirty = null;
    }

    function frame(now) {
      const dt = last ? Math.min((now - last) / 1000, 0.04) : 0.016;
      last = now; clock += dt;

      // it stays up and to one side of the cursor, so it never sits on what is being read or clicked
      if (mx > w - 130) side = -1; else if (mx < w - 220) side = 1;
      const tx = here ? mx + side * 58 + Math.cos(clock * 1.1) * 12 : x + (x < w / 2 ? -400 : 400);
      const ty = here ? Math.max(46, my - 44 + Math.sin(clock * 1.7) * 9) : y - 260;
      vx += ((tx - x) * PULL - vx * DRAG) * dt; vy += ((ty - y) * PULL - vy * DRAG) * dt;
      let sp = Math.hypot(vx, vy);
      if (sp > 1100) { vx *= 1100 / sp; vy *= 1100 / sp; sp = 1100; }
      x += vx * dt; y += vy * dt;
      if (!here && (x < -90 || x > w + 90 || y < -90)) out = true;

      const quick = Math.min(1, sp / 600);
      lean += (clamp(vx / 900, -0.45, 0.45) - lean) * (1 - Math.exp(-dt * 6));
      phase += dt * Math.PI * 2 * (0.7 + 1.9 * quick);
      const fold = 1 - (0.24 + 0.34 * quick) * (0.5 - 0.5 * Math.cos(phase));

      g.setTransform(1, 0, 0, 1, 0, 0);
      if (dirty) g.clearRect(...dirty);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      const grow = (X, Y, m) => { x0 = Math.min(x0, X - m); y0 = Math.min(y0, Y - m); x1 = Math.max(x1, X + m); y1 = Math.max(y1, Y + m); };

      // a few pixels fall behind when it moves fast
      if (!out && sp > 120) shed += sp * dt * 0.022;
      for (; shed >= 1; shed--) if (bits.length < 28) bits.push({ x: x + (Math.random() - 0.5) * 34, y: y + (Math.random() - 0.5) * 30, d: Math.random() < 0.4 ? 6 : 4, line: Math.random() < 0.35, life: 1 });
      g.fillStyle = g.strokeStyle = '#2f3cff'; g.lineWidth = 1;
      for (let n = bits.length - 1; n >= 0; n--) {
        const o = bits[n];
        o.life -= dt / 1.1; o.y += dt * 12;
        if (o.life <= 0) { bits.splice(n, 1); continue; }
        g.globalAlpha = o.life * 0.8;
        if (o.line) g.strokeRect(o.x, o.y, o.d, o.d); else g.fillRect(o.x, o.y, o.d, o.d);
        grow(o.x, o.y, 10);
      }
      g.globalAlpha = 1;

      if (!out) {
        const fm = fold - 1, cr = Math.cos(lean), sr = Math.sin(lean), C = CELL * SIZE, D = C * 0.88, W = C * fold * 0.94, e = Math.max(0.7, C * 0.17);
        for (const c of cells) {
          const lx = (c.dx + fm * c.e * ac) * SIZE, ly = (c.dy + fm * c.e * as) * SIZE;
          const X = x + lx * cr - ly * sr, Y = y + lx * sr + ly * cr;
          g.fillStyle = blue(c.t);
          if (c.t > 0.5) g.fillRect(X - W / 2, Y - D / 2, W, D);
          else {                                              // light cells are outlines
            g.fillRect(X - W / 2, Y - D / 2, W, e); g.fillRect(X - W / 2, Y + D / 2 - e, W, e);
            g.fillRect(X - W / 2, Y - D / 2, e, D); g.fillRect(X + W / 2 - e, Y - D / 2, e, D);
          }
          grow(X, Y, C + 1);
        }
      }
      dirty = x1 > x0 ? [Math.floor(x0 * dpr), Math.floor(y0 * dpr), Math.ceil((x1 - x0) * dpr) + 2, Math.ceil((y1 - y0) * dpr) + 2] : null;
      raf = !out || bits.length ? requestAnimationFrame(frame) : 0;
    }
    const wake = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };

    function track() {
      const r = area.getBoundingClientRect();
      mx = client[0] - r.left; my = client[1] - r.top;
      const inside = mx >= 0 && mx <= w && my >= 0 && my <= h;
      if (inside && out) {                                    // it comes in from the nearer side, a little above
        out = false;
        x = mx < w / 2 ? -80 : w + 80; y = clamp(my - 160, 20, h); vx = vy = 0;
      }
      here = inside;
      if (!out) wake();
    }
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { client = [e.clientX, e.clientY]; track(); } }, { passive: true });
    addEventListener('scroll', () => { if (client) track(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { client = null; here = false; });
    new ResizeObserver(layout).observe(area);
    layout();
  }
})();
