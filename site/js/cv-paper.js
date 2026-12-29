/* Resume, "paper" version: each sheet comes in tilted and settles nearly straight while you read it */
(() => {
  const sheets = [...document.querySelectorAll('.ed-sheet')];
  if (!sheets.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const TILT = [3.2, -3, 2.6], REST = [1.5, -0.7, 0.6];       // degrees: arriving, and while reading
  let raf = 0;
  const cur = sheets.map((_, i) => TILT[i % 3]);
  function frame() {
    raf = 0;
    const vh = window.innerHeight, small = window.innerWidth < 1100 ? 0.45 : 1;
    let busy = false;
    sheets.forEach((el, i) => {
      const top = el.offsetTop + el.parentElement.offsetTop - window.scrollY;
      const t = Math.min(1, Math.max(0, (top - vh * 0.12) / (vh * 0.75)));      // 1 = just coming in, 0 = reading
      const read = i === 0 ? Math.min(1, Math.max(0, window.scrollY / (vh * 0.35))) : 1;
      const rest = REST[i % 3] * (i === 0 ? 1.3 - read : 1);
      const goal = (rest + (TILT[i % 3] - rest) * t) * small;
      cur[i] += (goal - cur[i]) * 0.14;
      if (Math.abs(goal - cur[i]) > 0.005) busy = true;
      el.style.setProperty('--r', cur[i].toFixed(3) + 'deg');
    });
    if (busy) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', wake);
  wake();
})();

/* Rows: each one arrives once, when it is read; rows that show up together follow one another */
(() => {
  const root = document.querySelector('.ed-sheets');
  if (!root || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.classList.add('has-fx');
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      e.target.style.setProperty('--d', `${Math.min(i, 5) * 0.11}s`);
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  root.querySelectorAll('.ed-row').forEach((r) => io.observe(r));
})();

/* The guide: the butterfly rests on the sheet you are reading, then flies down the right margin to the next one,
   and in the end joins the big butterfly in Contact. It follows the scroll through a spring, backwards too.
   Cells turn pale over the dark sheet. Reduced motion, no data, or print: the still picture stays. */
(() => {
  const root = document.querySelector('.ed-sheets'), still = document.querySelector('.ed-bf'), end = document.querySelector('.bf--footer');
  const sheets = [...document.querySelectorAll('.ed-sheet')], ink = document.querySelector('.ed-sheet--ink');
  if (!root || !still || !end || !sheets.length || !window.fetch || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  fetch('assets/data/butterfly-hero.json').then((r) => r.json()).then(start).catch(() => {});

  function start(data) {
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
    const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const cv = document.createElement('canvas');
    cv.className = 'bf-flight bf-guide';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    const g = cv.getContext('2d');

    const [cx, cy] = data.center, [ox, oy] = data.origin, CELL = data.cell, [hx, hy, HR, ac, as, BW] = data.axis;
    const cells = [], flat = data.frames[0];
    for (let i = 0; i < flat.length; i += 3) {
      const px = ox + flat[i] * CELL + CELL / 2, py = oy + flat[i + 1] * CELL + CELL / 2;
      const u = ((px - hx) * ac + (py - hy) * as) / HR;
      cells.push({ dx: px - cx, dy: py - cy, e: Math.abs(u) > BW ? Math.sign(u) * (Math.abs(u) - BW) * HR : 0, t: flat[i + 2] / 1000 });
    }
    const blue = (t) => (t > 0.75 ? '#1f29c4' : t > 0.4 ? '#2f3cff' : '#5560ff'), PALE = '#b3bdff';

    let vw = 0, vh = 0, dpr = 1, k = 0.43, stops = [], raf = 0, last = 0, clock = 0, phase = 0;
    let q = null, v = 0, px = null, py = null, lean = 0, shed = 0, dirty = null;
    const bits = [];                                       // pixels it leaves behind

    const docTop = (el) => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; };
    const docLeft = (el) => { let x = 0; for (let e = el; e; e = e.offsetParent) x += e.offsetLeft; return x; };
    let boxes = [], goal = [0, 0];
    function layout() {
      vw = document.documentElement.clientWidth; vh = innerHeight;
      dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); cv.style.width = vw + 'px';
      dirty = null;
      k = vw < 700 ? 0.34 : 0.43;
      boxes = sheets.map((el) => ({ el, x: docLeft(el), y: docTop(el), w: el.offsetWidth, h: el.offsetHeight }));
      const r = end.getBoundingClientRect();
      goal = [r.left + r.width / 2, r.top + scrollY + r.height * 0.5];
      const max = document.documentElement.scrollHeight - vh;
      // the scroll position at which it sits on each sheet; the last one is Contact
      stops = boxes.map((b, i) => (i === 0 && b.y < vh * 0.5 ? 0 : b.y - vh * 0.5));
      stops.push(Math.max(stops[stops.length - 1] + 200, Math.min(max, goal[1] - vh * 0.6)));
    }
    // sheets are tilted: a point of the sheet → the page
    const angle = (b) => (parseFloat(b.el.style.getPropertyValue('--r')) || 0) * Math.PI / 180;
    function onSheet(b, lx, ly) {
      const a = angle(b), dx = lx - b.w / 2, dy = ly - b.h * 0.4;
      return [b.x + b.w / 2 + dx * Math.cos(a) - dy * Math.sin(a), b.y + b.h * 0.4 + dx * Math.sin(a) + dy * Math.cos(a)];
    }
    const perch = (i) => (i < boxes.length ? onSheet(boxes[i], boxes[i].w - (vw < 700 ? 74 : i === 0 ? 190 : 104), -10) : goal);

    function where(p) {
      const i = clamp(Math.floor(p), 0, boxes.length - 1), t = smooth(0.1, 0.92, p - i);
      const A = perch(i), B = perch(i + 1), lastLeg = i === boxes.length - 1;
      const air = smooth(0, 0.16, t) * (1 - smooth(0.84, 1, t));
      const margin = Math.min(boxes[i].x + boxes[i].w + 6, vw - (vw < 700 ? 10 : 34));
      const x = lerp(lerp(A[0], B[0], lastLeg ? t * t * t : t), margin, air * (lastLeg ? 1 - smooth(0.4, 0.85, t) : 1)) + Math.sin(t * Math.PI * 4) * 9 * air;
      const y = lerp(A[1], B[1], t) - Math.sin(Math.min(1, t * 5) * Math.PI) * 26;      // a small hop at take-off
      return [x, y, air, lastLeg ? smooth(0.72, 1, t) : 0];
    }

    function frame(now) {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
      last = now; clock += dt;
      const s = scrollY;
      let i = 0; while (i < stops.length - 2 && s > stops[i + 1]) i++;
      const to = i + clamp((s - stops[i]) / (stops[i + 1] - stops[i]), 0, 1);
      if (q === null) q = to;
      v += (49 * (to - q) - 14 * v) * dt; q += v * dt;                 // critically damped

      let [x, y, air, gone] = where(q);
      y -= s;
      x += Math.sin(clock * 0.9) * 2; y += Math.sin(clock * 1.5) * 2.4 * (0.4 + air);
      const vx = px === null ? 0 : (x - px) / dt, moved = px === null ? 0 : Math.hypot(x - px, y + s - py);
      px = x; py = y + s;
      lean += (clamp(vx / 700, -0.45, 0.45) - lean) * (1 - Math.exp(-dt * 5));
      const quick = Math.min(1, moved / dt / 700);
      phase += dt * Math.PI * 2 * (0.55 + 1.5 * Math.min(1, air * 0.6 + quick));
      const fold = 1 - (0.22 + 0.34 * Math.max(air * 0.6, quick)) * (0.5 - 0.5 * Math.cos(phase));
      const sc = k * (1 - 0.2 * air) * (1 + 1.6 * gone), alpha = 1 - gone;

      g.setTransform(1, 0, 0, 1, 0, 0);
      if (dirty) g.clearRect(...dirty);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      const grow = (X, Y, m) => { x0 = Math.min(x0, X - m); y0 = Math.min(y0, Y - m); x1 = Math.max(x1, X + m); y1 = Math.max(y1, Y + m); };
      // which cells are over the dark sheet
      const b = boxes[sheets.indexOf(ink)], a = b ? angle(b) : 0, ca = Math.cos(a), sa = Math.sin(a);
      const dark = (X, Y) => {
        if (!b) return false;
        const dx = X - b.x - b.w / 2, dy = Y + s - b.y - b.h * 0.4;
        const lx = dx * ca + dy * sa + b.w / 2, ly = -dx * sa + dy * ca + b.h * 0.4;
        return lx > 0 && lx < b.w && ly > 0 && ly < b.h;
      };

      // the trail: it stays on the page where it fell
      shed += moved * 0.03 * air * (1 - gone);
      for (; shed >= 1; shed--) if (bits.length < 36) bits.push({ x: x + (Math.random() - 0.5) * 34, y: y + s + (Math.random() - 0.5) * 30, d: Math.random() < 0.4 ? 7 : 4, line: Math.random() < 0.35, life: 1 });
      shed = Math.max(0, shed);
      for (let n = bits.length - 1; n >= 0; n--) {
        const o = bits[n];
        o.life -= dt / 1.3; o.y += dt * 9;
        if (o.life <= 0) { bits.splice(n, 1); continue; }
        const Y = o.y - s;
        g.globalAlpha = o.life * 0.85;
        g.fillStyle = g.strokeStyle = dark(o.x, Y) ? PALE : '#2f3cff';
        if (o.line) { g.lineWidth = 1; g.strokeRect(o.x, Y, o.d, o.d); } else g.fillRect(o.x, Y, o.d, o.d);
        grow(o.x, Y, 12);
      }

      const seen = y > -120 && y < vh + 120 && alpha > 0.01;
      if (seen) {
        const fm = fold - 1, cr = Math.cos(lean), sr = Math.sin(lean), C = CELL * sc;
        g.globalAlpha = alpha;
        for (const c of cells) {
          const lx = (c.dx + fm * c.e * ac) * sc, ly = (c.dy + fm * c.e * as) * sc;
          const X = x + lx * cr - ly * sr, Y = y + lx * sr + ly * cr;
          g.fillStyle = dark(X, Y) ? PALE : blue(c.t);
          const D = C * 0.88, w = C * fold * 0.94;
          if (c.t > 0.5) g.fillRect(X - w / 2, Y - D / 2, w, D);
          else {                                                          // light cells are outlines
            const e = Math.max(0.7, C * 0.17);
            g.fillRect(X - w / 2, Y - D / 2, w, e); g.fillRect(X - w / 2, Y + D / 2 - e, w, e);
            g.fillRect(X - w / 2, Y - D / 2, e, D); g.fillRect(X + w / 2 - e, Y - D / 2, e, D);
          }
          grow(X, Y, C + 1);
        }
      }
      g.globalAlpha = 1;
      dirty = x1 > x0 ? [Math.floor(x0 * dpr), Math.floor(y0 * dpr), Math.ceil((x1 - x0) * dpr) + 2, Math.ceil((y1 - y0) * dpr) + 2] : null;
      raf = seen || bits.length || Math.abs(to - q) > 0.002 ? requestAnimationFrame(frame) : 0;
    }
    const wake = () => { if (!raf && !document.hidden) { last = 0; px = null; raf = requestAnimationFrame(frame); } };
    const relayout = () => { layout(); wake(); };
    layout();
    root.classList.add('has-guide');
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', relayout);
    addEventListener('load', relayout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
    document.addEventListener('visibilitychange', wake);
    wake();
  }
})();
