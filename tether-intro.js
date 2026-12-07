/* ═════════════════════════════════════════════════════════════════
   tether-intro.js: the opening animation is a living ASCII portrait.

   The photo is drawn out of text characters. It decodes into view, then breathes,
   the hair drifts, and a finger (or cursor) sent across it makes the characters
   ripple. A tap sends a ring through them. It leaves the moment the app is ready.

   Built to run on weak phones:
   - The photo is a tiny pre-sized cut-out (about 13 KB), so there is almost nothing to
     decode or process, and no background removal happens on the device.
   - It measures itself. Phones with little memory or few cores start in a lean mode,
     and if frames still run slow it steps down again on its own (3 levels:
     2 = full glow and fog, 1 = lean, 0 = bare minimum).
   - Fewer, bigger characters on small or slow screens; lower pixel density;
     capped frame rate; same-colour characters drawn in batches.
   - It stops drawing the moment the app is ready, and frees its memory.
   Repeat visits within 30 minutes (or back/forward navigation) skip the decode and
   only fade quickly. prefers-reduced-motion gets a still portrait.

   Starts when #ldr exists. Call TetherIntro.hide() when the app is ready.
   ═════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';
  const ldr = document.getElementById('ldr');
  if (!ldr) return;

  // ── The portrait: a tiny cut-out (94 x 80 pixels = one pixel per character at the finest setting) ──
  const PORTRAIT_SRC = "data:image/png;base64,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";
  const IMG_ASPECT = 308 / 436;     // real width / height of the portrait
  const BAKED_ROWS = 80;            // rows in the baked image
  const FACE = {"x": 0.581, "y": 0.149, "w": 0.117, "h": 0.096};            // where the face is (fractions of the picture), used for the reveal order and hair
  const BODY = [[[0.045, 0.511], [0.058, 0.351], [0.149, 0.248], [0.279, 0.202], [0.409, 0.213], [0.513, 0.259], [0.532, 0.374], [0.526, 0.626], [0.766, 0.695], [0.903, 0.644], [0.903, 0.745], [0.766, 0.768], [0.545, 0.798], [0.526, 0.924], [0.279, 0.966], [0.156, 0.906], [0.182, 0.787], [0.117, 0.695], [0.052, 0.534]]];            // hoodie outline, so clothes don't move like hair
  const WIND = { x: 1, y: -0.2 };

  // ── Timing (change these to taste) ──
  const SLOW = 1.8;                 // THE speed knob: 1 = fast, 2 = twice as slow. Everything below scales with it
  const FULL_MS = Math.round(3300 * SLOW);   // the shortest the animation ever plays (about 6 s). It never skips ahead.
  const FADE_MS = 700;              // fade-out at the end
  const REVEAL = 2.3 * SLOW;        // seconds for the whole portrait to decode
  const SCR = 0.6 * SLOW;           // how long each single character spends scrambling before it settles

  const RAMP = "  .:-~=+*?!7%8@0";
  const BG_RAMP = " .,:;~-";
  const SCRAMBLE = "!<>-_\\/[]{}=+*^?#%@$&01";
  const FONT = "'Courier New', ui-monospace, Menlo, monospace";
  const CHAR_ASPECT = 0.6;

  // ── How the app should open ──
  const reduce = !!(global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const mode = 'full';              // it always plays from the start, every open, every reload

  // ── How powerful is this phone? 2 = full, 1 = lean, 0 = bare minimum ──
  const nv = global.navigator || {};
  const net = nv.connection || {};
  let level = 2;
  if (net.saveData || (nv.deviceMemory && nv.deviceMemory <= 2)) level = 0;                       // about 2 GB of memory or less
  else if ((nv.deviceMemory && nv.deviceMemory <= 4) || (nv.hardwareConcurrency && nv.hardwareConcurrency <= 4)) level = 1;
  if (reduce) level = 0;                           // reduced motion: gentle fade only, no zoom or flicker (never a skipped animation)
  const MIN_DT = { 2: 0, 1: 28, 0: 45 };           // minimum ms between drawn frames
  const BUDGET = { 2: 13, 1: 22 };                 // if a frame costs more than this (ms), step down a level

  // ── Match the app's current theme (the app applies the saved theme only later, so do it now) ──
  try {
    const saved = localStorage.getItem('us_theme');
    if (saved && document.body) document.body.setAttribute('data-theme', saved);
  } catch (e) { /* ignore */ }
  const bm = /rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(getComputedStyle(ldr).backgroundColor) || [0, 5, 5, 5];
  const BG = [+bm[1], +bm[2], +bm[3]];
  const BG_CSS = 'rgb(' + BG[0] + ',' + BG[1] + ',' + BG[2] + ')';
  const dark = (0.299 * BG[0] + 0.587 * BG[1] + 0.114 * BG[2]) < 140;

  const css = document.createElement('style');
  css.textContent =
    '#ldr{transition:none;overflow:hidden;touch-action:none}' +
    '#ldr.off{opacity:0;visibility:hidden;pointer-events:none}' +
    '#ldr.ldr4-leave{opacity:0;transition:opacity ' + FADE_MS + 'ms ease-out}' +
    '.ldr4-cv{position:absolute;left:0;top:0;width:100%;height:100%;display:block;animation:ldr4In .9s ease-out}' +
    '.ldr4-vig{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;' +
      'background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,.55) 100%)}' +
    '@keyframes ldr4In{from{opacity:0}}' +
    /* lightest mode: two pre-drawn pictures animated only with transform and opacity (the graphics chip does it, no JavaScript per frame) */
    '.ldr4-stage{position:absolute;will-change:transform;animation:ldr4Zoom ' + (3.2 * SLOW) + 's cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(var(--d,0s) * -1)}' +
    '.ldr4-lc{position:absolute;left:0;top:0;width:100%;height:100%;display:block}' +
    '.ldr4-lc.scr{animation:ldr4Scr ' + (2.6 * SLOW) + 's linear both,ldr4Flick .3s steps(1) infinite;animation-delay:calc(var(--d,0s) * -1),0s}' +
    '.ldr4-lc.fin{animation:ldr4Fin ' + (2.6 * SLOW) + 's ease-in-out both;animation-delay:calc(var(--d,0s) * -1)}' +
    '@keyframes ldr4Zoom{from{transform:scale(1.3)}to{transform:scale(1)}}' +
    '@keyframes ldr4Scr{0%{opacity:0}12%{opacity:1}55%{opacity:1}100%{opacity:0}}' +
    '@keyframes ldr4Fin{0%,25%{opacity:0}100%{opacity:1}}' +
    '@keyframes ldr4Flick{0%{transform:translate(0,0)}25%{transform:translate(-3%,1%)}50%{transform:translate(2%,-1.5%)}75%{transform:translate(-1%,2%)}}' +
    '@media (prefers-reduced-motion:reduce){.ldr4-stage{animation:none!important}.ldr4-lc.scr{display:none}}';
  document.head.appendChild(css);

  const canvas = document.createElement('canvas');
  canvas.className = 'ldr4-cv';
  canvas.setAttribute('aria-hidden', 'true');
  ldr.textContent = '';
  ldr.appendChild(canvas);
  if (dark) { const v = document.createElement('div'); v.className = 'ldr4-vig'; ldr.appendChild(v); }
  const ctx = canvas.getContext('2d', { alpha: false });

  // ── Small helpers ──
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const hash = (x, y, s) => { const h = Math.sin(x * 127.1 + y * 311.7 + (s || 0) * 74.7) * 43758.5453; return h - Math.floor(h); };
  function inPoly(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  // ── State ──
  let W = 0, H = 0, dpr = 1, img = null;
  let cells = [], n = 0, rev = new Int32Array(0);
  let cols = 0, rows = 0, cellW = 0, cellH = 0, offX = 0, offY = 0, mouseR = 120;
  let occ = null, dust = [];
  const fog = { cv: null, cx: null, w: 0, h: 0, cols: 0, rows: 0, at: -9 };
  const bloom = { cv: null, cx: null, n: 0 };
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, active: false, presence: 0 };
  const ripples = [];
  const startedAt = performance.now();
  let startTime = startedAt, revealAt = 0;
  let stopped = false, raf = 0, last = 0, ema = 0, framesAtLevel = 0, twStamp = 0;

  // ── Turn the tiny photo into characters ──
  function build() {
    if (stopped) return;
    W = ldr.clientWidth || global.innerWidth; H = ldr.clientHeight || global.innerHeight;
    dpr = Math.min(global.devicePixelRatio || 1, level >= 2 ? 2 : level === 1 ? 1.5 : 1);
    if (level === 0) { canvas.style.display = 'none'; canvas.width = canvas.height = 1; }   // not needed: no per-frame drawing
    else { canvas.style.display = ''; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    removeLite();
    if (!img) return;

    // fewer, bigger characters on weaker phones
    const portraitH = Math.min(H * 1.02, (W * 0.98) / IMG_ASPECT);
    const target = level >= 2 ? 9.5 : level === 1 ? 12 : 10.5;   // lightest mode draws only once, so it can afford finer detail
    rows = clamp(Math.round(portraitH / target), 36, BAKED_ROWS);
    cols = Math.round(rows * IMG_ASPECT / CHAR_ASPECT);
    cellH = portraitH / rows; cellW = cellH * CHAR_ASPECT;
    offX = (W - cols * cellW) / 2;
    const free = H - rows * cellH;
    offY = free >= 0 ? free / 2 : free * 0.15;
    mouseR = Math.max(60, Math.min(W, H) * 0.2);

    const off = document.createElement('canvas'); off.width = cols; off.height = rows;
    const o = off.getContext('2d');
    o.imageSmoothingQuality = 'high';
    o.drawImage(img, 0, 0, cols, rows);
    const px = o.getImageData(0, 0, cols, rows).data;

    const N = cols * rows;
    const solid = new Uint8Array(N), lumA = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const k = i * 4;
      solid[i] = px[k + 3] >= 140 ? 1 : 0;
      lumA[i] = (0.299 * px[k] + 0.587 * px[k + 1] + 0.114 * px[k + 2]) / 255;
    }
    const lumAt = (c, r) => lumA[clamp(r, 0, rows - 1) * cols + clamp(c, 0, cols - 1)];
    const localMean = (c, r) => {
      let s = 0, m = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -4; dx <= 4; dx++) { s += lumAt(c + dx, r + dy); m++; }
      return s / m;
    };
    const solidN = (c, r) => r >= rows ? true : (c < 0 || r < 0 || c >= cols) ? false : solid[r * cols + c] === 1;
    const trim = rows >= 60;       // pull the edge in one character (skipped on tiny grids so the figure stays full)

    // soft edge: distance (in characters) from the cut-out's outline
    const dist = new Int16Array(N).fill(32767), q = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (!solid[i]) { dist[i] = 0; q.push(i); }
    }
    for (let h = 0; h < q.length; h++) {
      const i = q[h], c = i % cols, r = (i / cols) | 0, d = dist[i] + 1;
      if (c > 0 && dist[i - 1] > d) { dist[i - 1] = d; q.push(i - 1); }
      if (c < cols - 1 && dist[i + 1] > d) { dist[i + 1] = d; q.push(i + 1); }
      if (r > 0 && dist[i - cols] > d) { dist[i - cols] = d; q.push(i - cols); }
      if (r < rows - 1 && dist[i + cols] > d) { dist[i + cols] = d; q.push(i + cols); }
    }
    const FEATHER = Math.max(3, Math.round(50 / cellH));

    const fcx = FACE.x * cols, fcy = FACE.y * rows;
    occ = new Uint8Array(N);
    const list = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (!solid[i]) continue;
      if (trim && !(solidN(c - 1, r) && solidN(c + 1, r) && solidN(c, r - 1) && solidN(c, r + 1))) continue;
      const k = i * 4;
      const base = lumA[i], detail = base - localMean(c, r);
      const fd = Math.hypot((c - fcx) / (FACE.w * cols), (r - fcy) / (FACE.h * rows));
      const onBody = BODY.some((poly) => inPoly(c / cols, r / rows, poly));
      const lum = clamp(base + detail * 1.6, 0, 1);
      const cell = {
        c: c, r: r, R: px[k], G: px[k + 1], B: px[k + 2], lum: lum,
        fade: smooth(0, FEATHER, dist[i]),
        x: offX + c * cellW, y: offY + r * cellH,
        lower: smooth(0.45, 1, r / rows), seed: hash(r, c, 7), tw: 0,
        delay: (0.25 + clamp(fd / 3.2, 0, 1) * (REVEAL / SLOW - 0.9) + hash(c, r, 0) * 0.5) * SLOW,
        hair: 0, sAmp: 1, sSpeed: 1, sPhase: 0, ch: ' ', color: '', ck: '', ink: 0,
      };
      if (fd > 1 && lum < 0.33 && !onBody) {
        cell.hair = clamp((fd - 1) * 1.4, 0, 1) * smooth(fcy - FACE.h * rows, rows * 0.7, r);
        const strand = Math.floor((c + Math.sin(r * 0.08) * 2.5) / 1.5);
        cell.sAmp = (0.7 + hash(strand, 0, 3) * 0.6) * (0.6 + 0.4 * smooth(FACE.x - 0.05, FACE.x + 0.3, c / cols));
        cell.sSpeed = 0.7 + hash(strand, 0, 5) * 0.7;
        cell.sPhase = hash(strand, 0, 9) * 6.28;
      }
      list.push(cell);
    }

    // stretch the brightness so the picture uses the whole character ramp
    const sorted = list.map((x) => x.lum).sort((a, b) => a - b);
    const lo = sorted.length ? sorted[(sorted.length * 0.02) | 0] : 0;
    const hi = sorted.length ? sorted[Math.min(sorted.length - 1, (sorted.length * 0.98) | 0)] : 1;
    const span = Math.max(0.05, hi - lo);
    cells = [];
    for (const cell of list) {
      const t = clamp((cell.lum - lo) / span, 0, 1);
      const ink = Math.pow(dark ? t : 1 - t, 0.85);
      const ch = RAMP[Math.round(ink * (RAMP.length - 1))];
      if (ch === ' ') continue;                       // nothing to draw, so don't even loop over it
      cell.ch = ch; cell.ink = ink;
      const value = dark ? 120 + ink * 135 : 110 - ink * 100;
      const grey = (cell.R + cell.G + cell.B) / 3, sat = 1.35;
      let r = grey + (cell.R - grey) * sat, g = grey + (cell.G - grey) * sat, b = grey + (cell.B - grey) * sat;
      const m = Math.max(r, g, b, 1);
      r = clamp((r / m) * value, 0, 255); g = clamp((g / m) * value, 0, 255); b = clamp((b / m) * value, 0, 255);
      // fold the soft edge into the colour (blend toward the background), so no per-character transparency is needed
      r = BG[0] + (r - BG[0]) * cell.fade; g = BG[1] + (g - BG[1]) * cell.fade; b = BG[2] + (b - BG[2]) * cell.fade;
      const rq = (r >> 3) << 3, gq = (g >> 3) << 3, bq = (b >> 3) << 3;   // group nearly-equal colours so they draw together
      cell.ck = rq + ',' + gq + ',' + bq;
      cell.color = 'rgb(' + cell.ck + ')';
      cells.push(cell);
      occ[cell.r * cols + cell.c] = 1;
    }
    cells.sort((a, b) => (a.ck < b.ck ? -1 : a.ck > b.ck ? 1 : 0));
    n = cells.length;
    rev = new Int32Array(n);
    if (level === 0) { fog.cv = null; bloom.cv = null; dust = []; buildLite(); return; }

    // backdrop: slow fog (level 2 animates it, level 1 paints it once, level 0 has none)
    fog.cv = null;
    if (level >= 1) {
      fog.h = cellH * 2; fog.w = fog.h * CHAR_ASPECT;
      fog.cols = Math.ceil(W / fog.w); fog.rows = Math.ceil(H / fog.h);
      fog.cv = fog.cv || document.createElement('canvas');
      fog.cv.width = Math.ceil(W); fog.cv.height = Math.ceil(H);
      fog.cx = fog.cv.getContext('2d');
      fog.at = level === 1 ? Infinity : -9;
      if (level === 1) renderFog(1.5);
    }
    const nd = level >= 2 ? 70 : level === 1 ? 30 : 0;
    dust = [];
    for (let i = 0; i < nd; i++) dust.push({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 1.2, v: 0.004 + Math.random() * 0.01, p: Math.random() * 6.28 });
  }

  // ── Lightest mode: draw the portrait ONCE (plus one scrambled copy), then let CSS fade and zoom them ──
  let stage = null, scrTimer = 0;
  const dimCache = {};
  function dimColor(cell) {
    let v = dimCache[cell.ck];
    if (!v) {
      const p = cell.ck.split(','), mix = (a, b) => Math.round(b + (a - b) * 0.55);
      v = 'rgb(' + mix(+p[0], BG[0]) + ',' + mix(+p[1], BG[1]) + ',' + mix(+p[2], BG[2]) + ')';
      dimCache[cell.ck] = v;
    }
    return v;
  }
  function removeLite() {
    clearTimeout(scrTimer);
    if (stage && stage.parentNode) stage.parentNode.removeChild(stage);
    stage = null;
  }
  function buildLite() {
    const bw = cols * cellW, bh = rows * cellH, k = Math.min(global.devicePixelRatio || 1, 1.5);
    const e = Math.max(0, (performance.now() - startTime) / 1000);   // how far along we already are (so a mid-way switch doesn't restart)
    stage = document.createElement('div');
    stage.className = 'ldr4-stage';
    stage.style.left = offX + 'px'; stage.style.top = offY + 'px';
    stage.style.width = bw + 'px'; stage.style.height = bh + 'px';
    stage.style.transformOrigin = (FACE.x * 100) + '% ' + (FACE.y * 100) + '%';
    stage.style.setProperty('--d', e + 's');
    const mk = (cls) => {
      const c = document.createElement('canvas');
      c.className = 'ldr4-lc ' + cls;
      c.width = Math.ceil(bw * k); c.height = Math.ceil(bh * k);
      stage.appendChild(c);
      return c;
    };
    const scr = mk('scr'), fin = mk('fin');
    ldr.appendChild(stage);
    const paint = (cv, scramble) => {
      const g = cv.getContext('2d');
      g.setTransform(k, 0, 0, k, 0, 0);
      g.font = 'bold ' + (cellH * 1.1) + 'px ' + FONT; g.textBaseline = 'top';
      let lastCk = '';
      for (let i = 0; i < n; i++) {
        const c = cells[i];
        if (scramble && hash(c.c, c.r, 5) > 0.55) continue;           // noise doesn't need every character: draw about half
        if (c.ck !== lastCk) { g.fillStyle = scramble ? dimColor(c) : c.color; lastCk = c.ck; }
        g.fillText(scramble ? SCRAMBLE[Math.floor(hash(c.c, c.r, 31) * SCRAMBLE.length)] : c.ch, c.x - offX, c.y - offY);
      }
    };
    paint(fin, false);                                           // the real portrait first
    setTimeout(() => { if (!stopped) paint(scr, true); }, 0);    // then the scrambled copy, in a separate step so the page never blocks long
    scrTimer = setTimeout(() => { scr.style.display = 'none'; }, Math.max(0, 2800 * SLOW - e * 1000));   // stop the flicker layer once it has faded
  }

  function renderFog(t) {
    const c = fog.cx;
    c.clearRect(0, 0, fog.cv.width, fog.cv.height);
    c.font = (fog.h * 0.95) + 'px ' + FONT; c.textBaseline = 'top';
    c.fillStyle = dark ? 'rgb(200,200,200)' : 'rgb(90,90,90)';
    const beam = 0.5 + 0.5 * Math.sin(t * 0.25);
    for (let r = 0; r < fog.rows; r++) for (let q = 0; q < fog.cols; q++) {
      const x = q * fog.w, y = r * fog.h;
      const gc = Math.floor((x - offX) / cellW), gr = Math.floor((y - offY) / cellH);
      if (gc >= 0 && gr >= 0 && gc < cols && gr < rows && occ[gr * cols + gc]) continue;   // keep it behind the figure
      const v = 0.5 + 0.5 * Math.sin(q * 0.35 + t * 0.35) * Math.cos(r * 0.28 - t * 0.22);
      const edge = Math.min(1, Math.hypot((x / W - 0.5) * 1.6, (y / H - 0.5)) * 1.2);
      const a = (0.05 + 0.1 * v * beam) * (0.4 + 0.6 * edge);
      if (a < 0.03) continue;
      c.globalAlpha = a;
      c.fillText(BG_RAMP[Math.min(BG_RAMP.length - 1, (v * BG_RAMP.length) | 0)], x, y);
    }
    c.globalAlpha = 1;
  }

  function drawBloom() {
    const bw = Math.ceil(W / 4), bh = Math.ceil(H / 4);
    if (!bloom.cv) { bloom.cv = document.createElement('canvas'); bloom.cx = bloom.cv.getContext('2d'); }
    if (bloom.cv.width !== bw) { bloom.cv.width = bw; bloom.cv.height = bh; }
    if ((bloom.n++ & 1) === 0) bloom.cx.drawImage(canvas, 0, 0, bw, bh);   // refresh every other frame
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45; ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bloom.cv, 0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  // ── One frame ──
  function draw(t) {
    const motion = reduce ? 0 : 1;
    const lvlMotion = motion && level >= 1;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = BG_CSS; ctx.fillRect(0, 0, W, H);

    mouse.sx += (mouse.x - mouse.sx) * 0.14; mouse.sy += (mouse.y - mouse.sy) * 0.14;
    mouse.presence += ((mouse.active ? 1 : 0) - mouse.presence) * 0.08;
    const pres = mouse.presence;

    if (fog.cv) {
      if (level >= 2 && motion && t - fog.at > 0.08) { renderFog(t); fog.at = t; }
      else if (fog.at === -9) { renderFog(t); fog.at = t; }
      ctx.globalAlpha = smooth(0, 1.5, t);
      ctx.drawImage(fog.cv, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    if (dust.length) {
      ctx.fillStyle = dark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.2)';
      for (let i = 0; i < dust.length; i++) {
        const d = dust[i];
        const x = ((d.x + Math.sin(t * 0.3 + d.p) * 0.02) % 1) * W;
        const y = ((((d.y - t * d.v * motion) % 1) + 1) % 1) * H;
        ctx.fillRect(x, y, d.s * 1.6, d.s * 1.6);
      }
    }

    // camera: starts close on the face and pulls back, then drifts a little
    const intro = easeOut(t / (REVEAL + 1.4 * SLOW));
    const fx = offX + FACE.x * cols * cellW, fy = offY + FACE.y * rows * cellH;
    const zoom = (1 + (1 - intro) * (level >= 2 ? 0.9 : 0.5) * motion) *
                 (1 + motion * 0.05 * smooth(REVEAL, REVEAL + 5, t) * (0.5 - 0.5 * Math.cos(t * 0.14)));
    const driftX = Math.sin(t * 0.17) * 4 * motion * intro, driftY = Math.cos(t * 0.13) * 3 * motion * intro;
    ctx.save();
    ctx.translate(fx + driftX, fy + driftY); ctx.scale(zoom, zoom); ctx.translate(-fx, -fy);

    const mx = (mouse.sx - (fx + driftX)) / zoom + fx, my = (mouse.sy - (fy + driftY)) / zoom + fy;
    if (dark && pres > 0.01 && level >= 1) {
      const R = mouseR * 1.3;
      const spot = ctx.createRadialGradient(mx, my, 0, mx, my, R);
      spot.addColorStop(0, 'rgba(255,255,255,' + (0.12 * pres) + ')');
      spot.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = spot; ctx.fillRect(mx - R, my - R, R * 2, R * 2);
    }

    const rw = [];
    for (let i = ripples.length - 1; i >= 0; i--) {
      const age = t - ripples[i].t;
      if (age > 2.5) { ripples.splice(i, 1); continue; }
      rw.push({ x: (ripples[i].x - (fx + driftX)) / zoom + fx, y: (ripples[i].y - (fy + driftY)) / zoom + fy, age: age });
    }

    const breathe = Math.sin(t * 1.25) * motion, sway = Math.sin(t * 0.55) * 1.6 * motion;
    const chestX = offX + cols * cellW * 0.5;
    if (level >= 2 && motion) {
      const stamp = Math.floor(t * 4) + 1;
      if (stamp !== twStamp && n) { twStamp = stamp; for (let k = 0; k < 8; k++) cells[(Math.random() * n) | 0].tw = stamp; }
    }

    ctx.font = 'bold ' + (cellH * 1.1) + 'px ' + FONT; ctx.textBaseline = 'top';
    let lastCk = '', rn = 0, glowN = 0;
    const glowList = [], glowVal = [];
    const R2 = mouseR * mouseR;
    for (let i = 0; i < n; i++) {
      const cell = cells[i];
      const p = (t - cell.delay) / SCR;
      if (p <= 0) continue;
      if (p < 1) { rev[rn++] = i; continue; }
      let x = cell.x, y = cell.y, glow = 0;
      const lw = cell.lower;
      if (motion && lw > 0) { y -= breathe * 3.2 * lw; x += (x - chestX) * 0.006 * breathe * lw + sway * lw; }
      if (lvlMotion && cell.hair > 0) {
        const w = cell.hair * cell.sAmp;
        const gust = Math.pow(0.5 + 0.5 * Math.sin(t * cell.sSpeed + cell.sPhase - cell.r * 0.09), 2);
        const flutter = Math.sin(t * cell.sSpeed * 3.1 + cell.r * 0.35 + cell.sPhase * 2) * 0.25;
        x += (WIND.x * gust * 2.4 + flutter) * w * cellW;
        y += WIND.y * gust * 2.4 * w * cellH * 0.6;
      }
      if (pres > 0.01) {
        const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          const d = Math.sqrt(d2), f = smooth(mouseR, 0, d) * pres;
          const wave = Math.sin(d * 0.09 - t * 6);
          const push = wave * f * 4.5 * motion;
          x += (dx / (d || 1)) * push; y += (dy / (d || 1)) * push;
          glow = Math.max(0, wave) * f * 0.6;
        }
      }
      for (let k = 0; k < rw.length; k++) {
        const rp = rw[k], rdx = x - rp.x, rdy = y - rp.y, rd = Math.sqrt(rdx * rdx + rdy * rdy);
        const band = 1 - Math.abs(rd - rp.age * 420) / 50;
        if (band > 0) {
          const kk = band * band * (1 - rp.age / 2.5);
          x += (rdx / (rd || 1)) * kk * 10; y += (rdy / (rd || 1)) * kk * 10;
          glow = Math.max(glow, kk * 0.9);
        }
      }
      if (cell.tw === twStamp && twStamp) glow = Math.max(glow, 0.6);
      if (cell.ck !== lastCk) { ctx.fillStyle = cell.color; lastCk = cell.ck; }
      ctx.fillText(cell.ch, x, y);
      if (glow > 0.03 && level >= 2 && glowN < 300) { glowList[glowN] = i; glowVal[glowN] = glow; glowN++; }
    }
    // characters still decoding: scrambled symbols that fade in
    for (let k = 0; k < rn; k++) {
      const cell = cells[rev[k]];
      ctx.globalAlpha = (t - cell.delay) / SCR;
      ctx.fillStyle = cell.color;
      ctx.fillText(SCRAMBLE[Math.floor(t * 30 + cell.seed * 100) % SCRAMBLE.length], cell.x, cell.y);
    }
    ctx.globalAlpha = 1;
    if (glowN) {   // bright flash on characters near a touch or ripple (full level only)
      ctx.fillStyle = dark ? '#ffffff' : '#000000';
      for (let k = 0; k < glowN; k++) {
        const cell = cells[glowList[k]];
        ctx.globalAlpha = Math.min(0.85, glowVal[k]);
        ctx.fillText(cell.ch, cell.x, cell.y);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (level >= 2 && dark && motion) drawBloom();
  }

  // ── Frame loop with its own speed check ──
  function setLevel(l) {
    level = l; ema = 0; framesAtLevel = 0;
    build();
  }
  function frame(now) {
    if (stopped || !canvas.isConnected) { stopped = true; return; }   // gone if the app replaced the loader (e.g. error screen)
    if (level === 0) return;                                          // lightest mode: CSS does the animation, no loop at all
    raf = requestAnimationFrame(frame);
    const minDt = reduce ? 250 : MIN_DT[level];
    if (now - last < minDt) return;
    last = now;
    if (!img || !n) return;
    const t0 = performance.now();
    draw((t0 - startTime) / 1000);
    const cost = performance.now() - t0;
    ema = ema ? ema * 0.85 + cost * 0.15 : cost;
    if (++framesAtLevel >= 8 && level > 0 && (ema > BUDGET[level] || cost > 60)) setLevel(level - 1);
  }

  // ── Touch / mouse ──
  function setMouse(x, y) {
    if (!mouse.active && mouse.presence < 0.05) { mouse.sx = x; mouse.sy = y; }
    mouse.x = x; mouse.y = y; mouse.active = true;
  }
  const release = () => { mouse.active = false; };
  ldr.addEventListener('pointermove', (e) => setMouse(e.clientX, e.clientY), { passive: true });
  ldr.addEventListener('pointerdown', (e) => {
    setMouse(e.clientX, e.clientY);
    if (ripples.length > 3) ripples.shift();
    ripples.push({ x: e.clientX, y: e.clientY, t: (performance.now() - startTime) / 1000 });
  }, { passive: true });
  ldr.addEventListener('pointerup', release, { passive: true });
  ldr.addEventListener('pointerleave', release, { passive: true });
  ldr.addEventListener('pointercancel', release, { passive: true });

  let rzT = 0;
  const onResize = () => {
    clearTimeout(rzT);
    rzT = setTimeout(() => {
      const w = ldr.clientWidth, h = ldr.clientHeight;
      if (Math.abs(w - W) < 40 && Math.abs(h - H) < Math.max(90, H * 0.12)) return;   // address bar / tiny change: leave it alone
      build();
    }, 220);
  };
  global.addEventListener('resize', onResize);

  // ── Load the portrait and start ──
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => {
    if (stopped) return;
    img = image;
    revealAt = performance.now();
    startTime = revealAt;
    build();
    if (level > 0) raf = requestAnimationFrame(frame);
  };
  image.src = PORTRAIT_SRC;

  // ── Leaving ──
  let leaving = false, waiter = 0;
  function teardown() {
    stopped = true;
    cancelAnimationFrame(raf);
    global.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisible);
    global.removeEventListener('pageshow', onShow);
    cells = []; rev = new Int32Array(0); n = 0; occ = null; dust = []; img = null;
    fog.cv = null; bloom.cv = null;
    removeLite();
    if (canvas.parentNode === ldr) ldr.textContent = '';
  }
  function leave() {
    if (leaving) return;
    leaving = true;
    ldr.classList.add('ldr4-leave');
    setTimeout(() => { ldr.classList.add('off'); ldr.classList.remove('ldr4-leave'); teardown(); }, FADE_MS + 30);
  }
  // hide(): the app calls this when it is ready. It never cuts the animation short,
  // and never makes anyone wait longer than needed.
  let wantHide = false;
  function scheduleLeave() {
    clearTimeout(waiter); waiter = 0;
    const need = FULL_MS - (performance.now() - (revealAt || startedAt));
    if (need > 0) waiter = setTimeout(() => { waiter = 0; leave(); }, need); else leave();
  }
  function hide() {
    if (leaving) return;
    wantHide = true;
    scheduleLeave();
  }

  // Closing the app and reopening it straight away resumes this same page. The animation clock kept running while
  // it was hidden, so it would come back already at the final picture and then jump to the chat. Instead, if the
  // app was away for a moment while the intro was still showing, play the intro again from the start.
  let hiddenAt = 0;
  function restart() {
    if (stopped || leaving || !img) return;
    revealAt = performance.now(); startTime = revealAt; last = 0;
    ripples.length = 0; twStamp = 0; ema = 0; framesAtLevel = 0;
    build();                                   // fresh layers, so every CSS animation begins again at zero
    if (level > 0 && !raf) raf = requestAnimationFrame(frame);
    if (wantHide) scheduleLeave();             // the app is already ready: leave after one full play-through
  }
  const onVisible = () => {
    if (document.hidden) { hiddenAt = performance.now(); return; }
    if (hiddenAt && performance.now() - hiddenAt > 500) restart();
    hiddenAt = 0;
  };
  const onShow = (e) => { if (e && e.persisted) restart(); };
  document.addEventListener('visibilitychange', onVisible);
  global.addEventListener('pageshow', onShow);
  global.TetherIntro = { mode: mode, hide: hide, skip: leave, info: () => ({ level: level, rows: rows, cols: cols, cells: n, W: W, H: H, dpr: dpr }) };
})(window);
