/* Selected work (work.html). Motion view: scroll (or index / ← →) moves between projects.
   One change ≈ 2 s: pixel flood → giant word → slices in a staircase → slices join → details lift out. */
(() => {
  const root = document.querySelector('.sw');
  if (!root) return;
  const $ = (s, el = root) => el.querySelector(s);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hover = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const SPEED = 1;      // 1 = calm; higher = faster
  const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)', INOUT = 'cubic-bezier(0.76, 0, 0.24, 1)';
  const W = '#f4f5f7', K = '#17181c';

  // bits: [label, x, y, w, h] in % of the cover (where the detail is cut from)
  const P = [
    { id: 'obs', word: 'OBS', bg: '#2f3cff', fg: W, tint: '#5561ff', bits: [['Total specimen', 2.8, 62.6, 23.2, 24.6], ['Specimen card', 72, 18, 25, 23.5], ['Withdrawal', 73.3, 79.5, 23.5, 15]] },
    { id: 'ismanage', word: 'ISSUE', bg: '#1d0a86', fg: W, tint: '#3a22b8', bits: [['Ticket #47038', 9, 73.5, 16.5, 17.5], ['Ticket #12572', 71, 14.5, 16.5, 17.5], ['Total issues', 26, 40.5, 17.5, 16]] },
    { id: 'odc', word: 'ODC', bg: '#f4f5f7', fg: K, tint: '#ffb9d3', bits: [['Waveform_01', 38, 54, 15.8, 20], ['Waveform_02', 61, 54, 22, 20], ['Tagline', 57.5, 80, 34, 10]] },
    { id: 'afi', word: 'AFI', bg: '#3b7d33', fg: W, tint: '#5c9f4f', bits: [['Character_01', 0, 60, 23, 40], ['Character_02', 58, 18, 17.5, 23], ['Character_03', 14, 0, 16.5, 30]] },
    { id: 'apsm', word: 'APSM', bg: '#4632dc', fg: W, tint: '#6a59ee', bits: [['Headline', 40, 35.5, 17.5, 15], ['Illustration', 40.5, 59, 17, 18], ['Get started', 43.5, 81, 11, 10]] },
    { id: 'furrywell', word: 'FURRY', bg: '#a9d4ee', fg: K, tint: '#d3ebf8', bits: [['Dog', 5, 47, 18.5, 26], ['Wearable', 58, 64, 16, 15.5], ['Health alert', 29.5, 27, 13.5, 10]] },
    { id: 'getgo', word: 'GETGO', bg: '#0d1233', fg: W, tint: '#232c66', bits: [['Hero art', 41, 39, 18, 30], ['Discovery', 45.4, 81.4, 9.2, 4.4], ['Feature', 24.5, 72, 14.5, 5]] },
  ];
  // where the three details land: centre, in % of the cover [desktop], and depth for the mouse parallax
  const SLOTS = [
    [[-13, 66, 30], [112, 24, 44], [103, 90, 22]],
    [[-14, 28, 40], [113, 62, 26], [6, 96, 50]],
  ];

  const SMALL = [[22, -16, 6], [80, -8, 10], [76, 108, 8]];   // phones: above and below the cover

  const data = [...root.querySelectorAll('.lr')];
  P.forEach((p, i) => {
    const r = data[i];
    p.href = r.getAttribute('href');
    p.no = $('.lr__no', r).textContent;
    p.type = $('.lr__type', r).textContent;
    p.title = $('h3', r).textContent;
    p.text = $('.lr__more p', r).textContent;
    p.img = `assets/work/cover-${p.id}.jpg`;
  });

  /* ---------- Pixel flood: blocks spread from a point until the canvas is one colour ---------- */
  function flood(cv, color, { x, y, ms, cell = 46, back = false, done }) {
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    const g = cv.getContext('2d');
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
    const cells = [];
    for (let j = 0; j * cell < h; j++) for (let i = 0; i * cell < w; i++) {
      const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
      cells.push([i * cell, j * cell, 0.72 * Math.hypot((i + 0.5) * cell - x, (j + 0.5) * cell - y) / far + 0.2 * (s - Math.floor(s))]);
    }
    let raf = 0, t0 = 0;
    const frame = (now) => {
      t0 = t0 || now;
      const k = clamp((now - t0) / ms, 0, 1), p = back ? 1.02 - k * 1.1 : k * 1.02;
      g.clearRect(0, 0, w, h);
      g.fillStyle = g.strokeStyle = color;
      for (const [cx, cy, t] of cells) {
        const d = p - t;
        if (d <= 0) continue;
        if (d > 0.07) g.fillRect(cx, cy, cell + 0.5, cell + 0.5);
        else if (d > 0.035) g.fillRect(cx + cell * 0.2, cy + cell * 0.2, cell * 0.6, cell * 0.6);
        else g.strokeRect(cx + cell * 0.36, cy + cell * 0.36, cell * 0.28, cell * 0.28);
      }
      if (k < 1) raf = requestAnimationFrame(frame); else done && done();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }

  /* ---------- Motion view ---------- */
  const pin = $('.sw__pin'), stage = $('.sw__stage'), px = $('.sw__px'), head = $('.sw__head');
  const idx = [...root.querySelectorAll('.sw__index button')];
  const cursor = $('.sw__cursor');
  const frameHTML = '<b></b><b></b><b></b><b></b>';
  let cur = -1, scene = null, old = null, stopFlood = null, timers = [];

  function build(p, n) {
    const el = document.createElement('div');
    el.className = 'sc';
    el.style.cssText = `--bg:${p.bg};--fg:${p.fg};--tint:${p.tint};--mx:0;--my:0`;
    el.innerHTML = `
      <div class="sc__word" aria-hidden="true">${[...p.word].map((c) => `<span><i>${c}</i></span>`).join('')}</div>
      <div class="sc__guide sc__guide--h" data-g="t"></div><div class="sc__guide sc__guide--h" data-g="b"></div>
      <div class="sc__guide sc__guide--v" data-g="l"></div><div class="sc__guide sc__guide--v" data-g="r"></div>
      <a class="sc__cover" href="${p.href}" draggable="false" aria-label="View case study: ${p.title}">
        ${[0, 1, 2, 3, 4].map((i) => `<div class="sc__slice" style="--i:${i};background-image:url(${p.img})"><div class="fr">${frameHTML}</div><span class="tag">Slice_0${i + 1}</span></div>`).join('')}
        <div class="fr fr--main">${frameHTML}</div><span class="tag tag--fill">${p.title}</span>
      </a>
      ${p.bits.map((b) => `<div class="sc__bit" aria-hidden="true"><div style="background-image:url(${p.img})"></div><div class="fr" style="box-shadow:none">${frameHTML}</div><span class="tag">${b[0]}</span></div>`).join('')}
      <div class="sc__foot"><div class="wrap">
        <div><p class="mono-label">${p.no} · ${p.type}</p><h3>${p.title}</h3></div>
        <p class="t">${p.text}</p>
        <a class="sc__cta mono-label" href="${p.href}">View case study →</a>
      </div></div>`;
    el._n = n;
    return el;
  }

  // Sizes that depend on the window
  function place(el) {
    const p = P[el._n], w = stage.clientWidth, h = stage.clientHeight, small = w < 700;
    const word = $('.sc__word', el);
    word.style.fontSize = Math.min(h * 0.66, w / (p.word.length * 0.7)) + 'px';
    const c = $('.sc__cover', el), cw = c.offsetWidth, ch = c.offsetHeight, cx = c.offsetLeft, cy = c.offsetTop;
    const set = { t: ['top', cy], b: ['top', cy + ch], l: ['left', cx], r: ['left', cx + cw] };
    el.querySelectorAll('[data-g]').forEach((g) => { const [k, v] = set[g.dataset.g]; g.style[k] = v + 'px'; });
    [...el.querySelectorAll('.sc__bit')].forEach((b, i) => {
      const [, sx, sy, sw, sh] = p.bits[i], [tx, ty, z] = small ? SMALL[i] : SLOTS[el._n % 2][i];
      const goal = (small ? 0.3 : 0.27) * cw * (sw / sh > 2.4 ? 1.25 : 1) * (sw / sh < 0.9 ? 0.8 : 1);   // similar visual weight for every detail
      const k = goal / (sw / 100 * cw);
      const bw = goal, bh = sh / 100 * ch * k;
      const x = clamp(cx + tx / 100 * cw - bw / 2, 14, w - bw - 14);
      const y = clamp(cy + ty / 100 * ch - bh / 2, small ? 118 : 100, h - (small ? 230 + bh : 190 + bh * 0.5));
      b.style.cssText += `;left:${x}px;top:${y}px;width:${bw}px;height:${bh}px;--z:${z}`;
      const im = b.firstElementChild;
      im.style.backgroundSize = `${cw * k}px ${ch * k}px`;
      im.style.backgroundPosition = `${-sx / 100 * cw * k}px ${-sy / 100 * ch * k}px`;
      b._from = `translate(${cx + (sx + sw / 2) / 100 * cw - x - bw / 2}px, ${cy + (sy + sh / 2) / 100 * ch - y - bh / 2}px) scale(${1 / k})`;
    });
  }

  function play(el, first) {
    const D = (first ? 150 : 420) / SPEED;
    const an = (n, kf, delay, dur, easing = EASE) => n && n.animate(kf, { delay: D + delay / SPEED, duration: dur / SPEED, easing, fill: 'backwards' });
    el.querySelectorAll('.sc__word i').forEach((n, i) => an(n, [{ transform: 'translateY(115%)' }, { transform: 'none' }], i * 80, 1300));
    // slices: rise one by one into a staircase, hold, then join
    const slices = [...el.querySelectorAll('.sc__slice')];
    slices.forEach((n, i) => {
      const s = `translate(${(i - 2) * 9}%, ${(2 - i) * 13}%) scale(0.86)`;
      const total = 1750, t0 = i * 95;
      n.animate([
        { transform: `translate(${(i - 2) * 9}%, ${(2 - i) * 13 + 34}%) scale(0.86)`, opacity: 0, clipPath: 'inset(100% 0 0 0)', easing: EASE, offset: 0 },
        { transform: s, opacity: 1, clipPath: 'inset(-30px -30px -30px -30px)', easing: 'linear', offset: 0.38 },
        { transform: s, opacity: 1, clipPath: 'inset(-30px -30px -30px -30px)', easing: INOUT, offset: 0.6 },
        { transform: 'none', opacity: 1, clipPath: 'inset(-30px -30px -30px -30px)', offset: 1 },
      ], { delay: D + 150 / SPEED + t0 / SPEED, duration: (total - t0) / SPEED, fill: 'backwards' });
      [n.children[0], n.children[1]].forEach((f) => f.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { delay: D + 200 / SPEED, duration: 1500 / SPEED }));
    });
    el.querySelectorAll('[data-g]').forEach((g, i) => an(g, [{ transform: i < 2 ? 'scaleX(0)' : 'scaleY(0)' }, { transform: 'none' }], 500 + i * 90, 1200));
    an($('.fr--main', el), [{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], 1650, 500);
    an($('.tag--fill', el), [{ opacity: 0 }, { opacity: 1 }], 1800, 300);
    el.querySelectorAll('.sc__bit').forEach((b, i) => {
      an(b, [{ transform: b._from, opacity: 0 }, { transform: b._from, opacity: 1, offset: 0.12 }, { transform: 'none', opacity: 1 }], 1650 + i * 130, 1200);
    });
    el.querySelectorAll('.sc__foot .wrap > *').forEach((n, i) => an(n, [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], 700 + i * 110, 900));
    timers.push(setTimeout(() => el.classList.add('is-ready'), D + 1950 / SPEED));
  }

  function settle(p) {              // the flood has covered the old scene
    if (stopFlood) stopFlood();
    stopFlood = null;
    if (old) old.remove();
    old = null;
    stage.style.setProperty('--bg', p.bg);
    px.getContext('2d').clearRect(0, 0, px.width, px.height);
  }
  function go(n) {
    if (n === cur) return;
    const first = cur < 0, p = P[n];
    if (!first) settle(P[cur]);
    timers.forEach(clearTimeout); timers = [];
    cursor.classList.remove('is-on');
    cur = n;
    old = scene;
    if (old) { old.classList.add('is-out'); old.inert = true; }
    scene = build(p, n);
    stage.insertBefore(scene, $('.sw__index'));
    place(scene);
    idx.forEach((b, i) => b.setAttribute('aria-current', String(i === n)));
    // header and index change colour with the stage
    const paint = () => { [head, $('.sw__index'), cursor].forEach((e) => { e.style.setProperty('--fg', p.fg); e.style.setProperty('--bg', p.bg); e.style.color = e === cursor ? '' : p.fg; }); };
    if (first || reduce) { settle(p); paint(); if (reduce) scene.classList.add('is-ready'); else play(scene, true); return; }
    timers.push(setTimeout(paint, 260 / SPEED));
    const w = stage.clientWidth, h = stage.clientHeight;
    stopFlood = flood(px, p.bg, { x: w / 2, y: h / 2, ms: 820 / SPEED, cell: Math.max(26, Math.round(w / 30)), done: () => settle(p) });
    play(scene, false);
  }

  const top = () => pin.getBoundingClientRect().top + scrollY;
  const step = () => (pin.offsetHeight - stage.offsetHeight) / (P.length - 1);
  let started = false;
  function onScroll() {
    if (root.dataset.view !== 'motion') return;
    const r = pin.getBoundingClientRect();
    if (!started) { if (r.top > innerHeight * 0.55 || r.bottom < 0) return; started = true; }
    go(clamp(Math.round((scrollY - top()) / step()), 0, P.length - 1));
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { if (scene) place(scene); onScroll(); });
  // the stage is pinned, so jumping the page to that step is invisible: only the scene changes
  const jump = (n) => { started = true; scrollTo(0, top() + step() * n + 1); go(n); };
  idx.forEach((b, i) => b.addEventListener('click', () => jump(i)));
  addEventListener('keydown', (e) => {
    if (root.dataset.view !== 'motion' || !/^Arrow(Left|Right)$/.test(e.key) || e.metaKey || e.altKey) return;
    const r = pin.getBoundingClientRect();
    if (r.top > 40 || r.bottom < innerHeight - 40) return;
    const n = clamp(cur + (e.key === 'ArrowRight' ? 1 : -1), 0, P.length - 1);
    if (n !== cur) { e.preventDefault(); jump(n); }
  });

  /* Mouse: parallax, label next to the cursor on the cover */
  const m = { x: 0, y: 0, tx: 0, ty: 0, raf: 0 };
  function drift() {
    m.x += (m.tx - m.x) * 0.07; m.y += (m.ty - m.y) * 0.07;
    if (scene) { scene.style.setProperty('--mx', m.x.toFixed(4)); scene.style.setProperty('--my', m.y.toFixed(4)); }
    m.raf = Math.abs(m.tx - m.x) + Math.abs(m.ty - m.y) > 0.002 ? requestAnimationFrame(drift) : 0;
  }
  if (hover) {
    stage.addEventListener('pointermove', (e) => {
      if (!reduce) { m.tx = e.clientX / innerWidth * 2 - 1; m.ty = e.clientY / innerHeight * 2 - 1; if (!m.raf) m.raf = requestAnimationFrame(drift); }
      cursor.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 18}px)`;
      cursor.classList.toggle('is-on', !!e.target.closest('.sc__cover') && scene.classList.contains('is-ready'));
    });
    stage.addEventListener('pointerleave', () => cursor.classList.remove('is-on'));
    addEventListener('scroll', () => { if (!stage.matches(':hover')) cursor.classList.remove('is-on'); }, { passive: true });
  }

  /* Drag the details, like layers on a canvas */
  stage.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.sc__bit');
    if (!b || e.pointerType === 'touch') return;
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    b.classList.add('is-drag');
    const x0 = e.clientX - (b._x || 0), y0 = e.clientY - (b._y || 0);
    const move = (ev) => { b._x = ev.clientX - x0; b._y = ev.clientY - y0; b.style.setProperty('--dx', b._x + 'px'); b.style.setProperty('--dy', b._y + 'px'); };
    const up = () => { b.classList.remove('is-drag'); b.removeEventListener('pointermove', move); };
    b.addEventListener('pointermove', move);
    b.addEventListener('pointerup', up, { once: true });
    b.addEventListener('pointercancel', up, { once: true });
  });

  /* ---------- List view ---------- */
  const float = $('.sw__float'), fimg = float.firstElementChild;
  data.forEach((row, i) => {
    const p = P[i], cv = document.createElement('canvas');
    row.prepend(cv);
    row.style.setProperty('--row-fg', p.fg);
    let stop = null;
    const run = (x, y, back) => { if (stop) stop(); stop = flood(cv, p.bg, { x, y, back, ms: reduce ? 1 : back ? 420 : 620, cell: 22 }); };
    const on = (x, y) => { row.classList.add('is-on'); run(x, y, false); };
    const off = (x, y) => { row.classList.remove('is-on'); run(x, y, true); };
    if (hover) {
      row.addEventListener('pointerenter', (e) => {
        const r = row.getBoundingClientRect();
        on(e.clientX - r.left, e.clientY - r.top);
        fimg.style.backgroundImage = `url(${p.img})`;
        float.style.setProperty('--fg', p.fg); float.style.setProperty('--bg', p.bg);
        float.classList.add('is-on');
        if (!reduce) fimg.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 600, easing: EASE });
      });
      row.addEventListener('pointerleave', (e) => {
        const r = row.getBoundingClientRect();
        off(e.clientX - r.left, e.clientY - r.top);
        float.classList.remove('is-on');
      });
    }
    row.addEventListener('focus', () => { if (row.matches(':focus-visible')) on(0, 0); });
    row.addEventListener('blur', () => { if (row.classList.contains('is-on')) off(0, 0); });
  });
  const f = { x: 0, y: 0, tx: 0, ty: 0, raf: 0 };
  const follow = () => {
    f.x += (f.tx - f.x) * 0.14; f.y += (f.ty - f.y) * 0.14;
    float.style.transform = `translate(${f.x}px, ${f.y}px)`;
    f.raf = Math.abs(f.tx - f.x) + Math.abs(f.ty - f.y) > 0.3 ? requestAnimationFrame(follow) : 0;
  };
  const aim = (e, now) => {          // stays to the right, so it never hides the project names
    f.tx = clamp(e.clientX + 40, Math.min(innerWidth * 0.57, innerWidth - 400), innerWidth - 400);
    f.ty = clamp(e.clientY, 140, innerHeight - 140);
    if (now) { f.x = f.tx; f.y = f.ty; }
    if (!f.raf) f.raf = requestAnimationFrame(follow);
  };
  $('.sw__list').addEventListener('pointerenter', (e) => aim(e, true));
  $('.sw__list').addEventListener('pointermove', (e) => aim(e, false));

  /* ---------- Switch ---------- */
  const btns = [...root.querySelectorAll('[data-to]')];
  function view(v, scroll) {
    root.dataset.view = v;
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.to === v)));
    float.classList.remove('is-on'); cursor.classList.remove('is-on');
    try { sessionStorage.setItem('work-view', v); } catch (e) { /* private mode */ }
    if (scroll) scrollTo(0, root.getBoundingClientRect().top + scrollY);
    if (v === 'list') {
      head.removeAttribute('style');
      if (scroll && !reduce) data.forEach((r, i) => r.animate([{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none' }], { delay: i * 60, duration: 800, easing: EASE, fill: 'backwards' }));
    } else {
      settle(P[Math.max(cur, 0)]);
      if (scene) scene.remove();
      scene = null; cur = -1; started = false;
      onScroll();
    }
  }
  btns.forEach((b) => b.addEventListener('click', () => { if (root.dataset.view !== b.dataset.to) view(b.dataset.to, true); }));
  let saved = null;
  try { saved = sessionStorage.getItem('work-view'); } catch (e) { /* private mode */ }
  view(saved || (reduce ? 'list' : 'motion'), false);
  P.forEach((p) => { new Image().src = p.img; });   // covers ready before their turn
})();
