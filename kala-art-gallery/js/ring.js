/* Ring home page.
   Opening: one painting wipes in, a stack gathers behind it, then each card
   slides straight out to its place, together tracing a spiral into the ring.
   Hover: the painting under the cursor and its neighbours grow and bend
   along the ring; the rest squeeze together. Click opens the painting. */
(function () {
  const $ = s => document.querySelector(s);
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const wrap = a => ((a % TAU) + TAU) % TAU;
  const angDiff = (a, b) => { let d = wrap(a - b); return d > Math.PI ? d - TAU : d; };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const money = n => SITE.symbol + n.toLocaleString('en-US');

  /* ---------- page text from data.js ---------- */
  $('#artist-name').textContent = SITE.artist;
  $('#about-text').textContent = `${SITE.artist} paints light, weather and quiet rooms in oil on linen. Every work is an original, signed on the reverse.`;
  $('#email-link').href = `mailto:${SITE.email}`;
  $('#ig-link').href = SITE.instagram;
  $('#wa-link').href = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent('Hello ' + SITE.artist.split(' ')[0] + ', ')}`;

  const avail = WORKS.filter(w => w.status === 'available').length;
  $('#row-count').textContent = `${WORKS.length} paintings · ${avail} available`;
  $('#foot-line').textContent = `© ${new Date().getFullYear()} ${SITE.artist}`;

  /* ---------- light / dark ---------- */
  const root = document.documentElement;
  const colors = {};
  const readColors = () => {
    const cs = getComputedStyle(root);
    colors.fg = cs.getPropertyValue('--fg').trim() || '#141414';
    colors.muted = cs.getPropertyValue('--muted').trim() || '#9b9b97';
  };
  readColors();
  $('#theme').addEventListener('click', () => {
    const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = t;
    localStorage.setItem('theme', t);
    readColors();
  });

  // always start at the top, so the opening plays on the ring
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  /* ---------- about panel ---------- */
  const aboutBtn = $('#about-btn'), about = $('#about');
  aboutBtn.addEventListener('click', e => {
    e.stopPropagation();
    about.hidden = !about.hidden;
    aboutBtn.setAttribute('aria-expanded', String(!about.hidden));
  });
  document.addEventListener('click', e => {
    if (!about.hidden && !about.contains(e.target)) { about.hidden = true; aboutBtn.setAttribute('aria-expanded', 'false'); }
  });

  /* ---------- the paintings (each one twice, on opposite sides) ---------- */
  const imgs = new Map();
  function imageFor(w) {
    if (!imgs.has(w.id)) {
      const im = new Image();
      im.src = Art.src(w, 420);
      imgs.set(w.id, im);
    }
    return imgs.get(w.id);
  }
  let items = WORKS.concat(WORKS).map((w, i) => ({ w, i }));
  const N = items.length;
  imageFor(items[0].w);                                         // first one now, the rest just after
  WORKS.forEach((w, k) => setTimeout(() => imageFor(w), 40 + k * 30));

  // screen-reader / keyboard list
  const srList = $('#sr-list');
  srList.innerHTML = WORKS.map(w => `<li><a href="artwork.html?id=${w.id}" data-id="${w.id}">${w.title}, ${w.w} × ${w.h} cm, ${money(w.price)}</a></li>`).join('');

  /* ---------- canvas ---------- */
  const cv = $('#ring'), ctx = cv.getContext('2d');
  let vw, vh, dpr, cx, cy, R, S0;
  let Srow, rowW, rowDocY, rowStart;   // the straight row in the collection section
  const rowSection = $('#collection'), rowHead = $('#row-head');
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    vw = window.innerWidth; vh = window.innerHeight;
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    cx = vw / 2; cy = vh / 2;
    const m = Math.min(vw, vh);
    R = vw < 640 ? Math.min(vw * 0.36, vh * 0.3) : m * 0.36;
    S0 = R * (vw < 640 ? 0.25 : 0.24);
    // row: big square cards with a gap; long enough that the loop seam is always off screen
    Srow = vw < 640 ? Math.min(vw * 0.5, vh * 0.3) : clamp(vh * 0.32, 170, 300);
    rowW = Math.max(N * (Srow + (vw < 640 ? 14 : 26)), vw + 3 * Srow);
    rowStart = rowSection.offsetTop;                    // where the transition ends
    rowDocY = rowStart + vh * 0.5;                      // centre of the row in the page
    rowSection.style.setProperty('--head-top', Math.max(56, vh * 0.5 - Srow / 2 - 64) + 'px');
  }
  resize();
  window.addEventListener('resize', resize);

  /* ---------- state ---------- */
  let rot = 1.95;                   // ring rotation: the first painting lands low on the left, as in the video
  let spin = 0;                     // extra spin from wheel / drag
  const IDLE = reduced ? 0 : 0.045; // radians per second
  let hoverAmt = 0, focusA = 0, hovered = -1, kbIndex = -1;
  const mouse = { x: -1e4, y: -1e4, inside: false, down: false, lastA: 0, moved: 0 };
  let mode = reduced ? 'ring' : 'intro', modeT = 0;
  let gatherFrom = null;            // positions at the moment a shuffle starts
  const quarter = Math.PI / 2;
  // small resting tilt of each card in the stack (radians, about ±9°)
  const tilt = Array.from({ length: N }, (_, i) => (i === 0 ? 0 : ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 0.16));
  // each card keeps a fixed quarter turn, so a picture only ever tilts a little and is never sideways
  const off = new Array(N).fill(0);
  const setOffsets = layout => layout.forEach((L, j) => { off[j] = Math.round((L.a + quarter) / quarter) * quarter; });
  let sm = 0;                                   // scroll position, eased
  const rowHover = new Array(N).fill(0);        // 0–1 lift of each card in the row
  const ROW_PX = 42;                            // row speed, pixels per second
  if (mode === 'intro') root.classList.add('is-locked');

  /* Scroll: each card moves from the ring straight to its place in the row.
     Its place on the ring, measured from the top, becomes its place along
     the row; cards near the top move first. In the row, turning the ring is
     what slides the row sideways, so it keeps moving with no seam (the seam
     is always off screen). */
  const wrapPI = a => angDiff(a, 0);
  function toRow(L, j, P, rowY) {
    const u = angDiff(L.a, -quarter);                       // 0 at the top, ±π at the bottom
    const xr = cx + (u / TAU) * rowW;                       // its place along the row
    const q = glide(clamp(P * 1.3 - (Math.abs(u) / Math.PI) * 0.3));   // cards near the top move first
    const x0 = cx + Math.cos(L.a) * L.r, y0 = cy + Math.sin(L.a) * L.r;
    const r0 = L.a + quarter - off[j] + (L.turn || 0);
    return {
      x: lerp(x0, xr, q), y: lerp(y0, rowY, q),
      rotation: r0 - wrapPI(r0) * q,                        // straightens up
      s: lerp(L.s, Srow, q) * (1 + 0.05 * rowHover[j]),
      lift: rowHover[j] * Srow * 0.04,
      cap: clamp((q - 0.85) / 0.15), q
    };
  }

  // where everything sits in the finished ring, with hover magnification
  function ringLayout() {
    const base = TAU / N, MAG = vw < 640 ? 2.6 : 3.2, SIG = vw < 640 ? 0.32 : 0.26;
    const mags = items.map((_, j) => {
      const d = angDiff(rot + j * base, focusA);
      return 1 + (MAG - 1) * hoverAmt * Math.exp(-(d * d) / (SIG * SIG));
    });
    const gap = S0 * 0.38;
    const w = mags.map(m => (S0 * m + gap) / R);
    const total = w.reduce((a, b) => a + b, 0);
    const k = TAU / total;
    const squeeze = Math.min(1, k);                    // others shrink when one grows
    const u = [0];
    for (let j = 1; j < N; j++) u[j] = u[j - 1] + (w[j - 1] + w[j]) / 2 * k;
    // keep the point under the cursor still while the ring warps around it
    const fb = wrap(focusA - rot);
    const j0 = Math.floor(fb / base) % N, j1 = (j0 + 1) % N;
    const u1 = j1 === 0 ? TAU : u[j1];
    const fu = u[j0] + ((fb - j0 * base) / base) * (u1 - u[j0]);
    const shift = fb - fu;
    return items.map((it, j) => ({
      a: rot + u[j] + shift,
      r: R,
      s: S0 * mags[j] * squeeze,
      m: mags[j],
      turn: 0
    }));
  }
  setOffsets(ringLayout());

  /* Opening, timed from the video:
     0.15–0.55s  the first painting wipes in from the top and rests
     0.9s        the others appear stacked behind it, each slightly tilted
     1.15s on    one by one, each card slides straight out from the centre
                 to its place; the cards leave in order around the circle,
                 so together they trace a spiral that closes into the ring */
  const T_REVEAL0 = 0.15, T_REVEAL1 = 0.55, T_STACK = 0.9;
  const T_DEAL = 1.15, STAGGER = 0.034, DUR = 0.85;
  const introEnd = T_DEAL + (N - 1) * STAGGER + DUR;
  const glide = easeInOut;          // soft start, soft landing
  function introLayout(t, final) {
    return final.map((f, j) => {
      const appear = j === 0 ? 1 : easeOut(clamp((t - T_STACK - (N - j) * 0.006) / 0.22));
      if (appear <= 0) return null;
      const onRing = f.a + quarter - off[j];               // its angle once it sits in the ring
      const rest = j === 0 ? -0.06 * glide(clamp((t - 0.8) / 0.45)) : tilt[j];
      const p = glide(clamp((t - (T_DEAL + j * STAGGER)) / DUR));
      return {
        a: f.a, r: R * p, s: f.s,
        turn: (rest - onRing) * (1 - p),                   // from its stack tilt to its ring tilt
        alpha: appear,
        reveal: j === 0 ? easeOut(clamp((t - T_REVEAL0) / (T_REVEAL1 - T_REVEAL0))) : 1,
        pile: p <= 0
      };
    });
  }

  /* ---------- drawing ---------- */
  // the picture turned by a card's quarter turn, for the bent drawing
  const rotCache = new Map();
  function turned(w, im, o) {
    const q = ((Math.round(o / quarter) % 4) + 4) % 4, key = w.id + ':' + q;
    if (rotCache.has(key)) return rotCache.get(key);
    const side = Math.min(im.naturalWidth, im.naturalHeight);
    const c = document.createElement('canvas');
    c.width = c.height = side;
    const g2 = c.getContext('2d');
    g2.translate(side / 2, side / 2);
    g2.rotate(-q * quarter);
    g2.drawImage(im, (im.naturalWidth - side) / 2, (im.naturalHeight - side) / 2, side, side, -side / 2, -side / 2, side, side);
    rotCache.set(key, c);
    return c;
  }

  function drawItem(it, L, j) {
    const im = imageFor(it.w);
    const s = L.s * (L.alpha == null ? 1 : lerp(0.94, 1, L.alpha));
    if (s < 0.5) return;
    const iw = im.naturalWidth, ih = im.naturalHeight, ready = im.complete && iw > 0;
    const side = ready ? Math.min(iw, ih) : 0, sx0 = (iw - side) / 2, sy0 = (ih - side) / 2;

    if (L.x != null) {
      // on its way to, or in, the straight row
      if (L.x < -s || L.x > vw + s || L.y < -s * 1.5 || L.y > vh + s) return;
      ctx.save();
      ctx.translate(L.x, L.y - (L.lift || 0));
      ctx.rotate(L.rotation);
      if (ready) ctx.drawImage(im, sx0, sy0, side, side, -s / 2, -s / 2, s, s);
      else { ctx.fillStyle = it.w.palette[1]; ctx.fillRect(-s / 2, -s / 2, s, s); }
      ctx.restore();
      if (L.cap > 0) {
        // caption under the card: title, then price or sold
        const small = vw < 640;
        ctx.save();
        ctx.globalAlpha = L.cap;
        ctx.textBaseline = 'top';
        ctx.font = `${small ? 10 : 11}px "Geist Mono", ui-monospace, monospace`;
        const tx = L.x - s / 2, ty = L.y + s / 2 + (small ? 10 : 12);
        ctx.fillStyle = colors.fg;
        ctx.fillText(it.w.title.toUpperCase(), tx, ty, s);
        const sold = it.w.status === 'sold', res = it.w.status === 'reserved';
        const second = sold ? 'SOLD' : res ? 'RESERVED' : money(it.w.price);
        ctx.fillStyle = colors.muted;
        ctx.fillText(second, tx + (sold || res ? 12 : 0), ty + (small ? 14 : 16), s);
        if (sold || res) {
          ctx.fillStyle = sold ? '#e5484d' : colors.muted;
          ctx.beginPath(); ctx.arc(tx + 3.5, ty + (small ? 14 : 16) + 5, 3, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
      return;
    }

    const x = cx + Math.cos(L.a) * L.r, y = cy + Math.sin(L.a) * L.r;
    const bend = L.r > R * 0.6 ? clamp(((L.m || 1) - 1.05) / 1.6) : 0;

    ctx.save();
    if (L.alpha != null && L.alpha < 1) ctx.globalAlpha = L.alpha;
    ctx.translate(x, y);
    if (bend <= 0.001) {
      // flat square
      ctx.rotate(L.a + quarter - off[j] + (L.turn || 0));
      const rv = L.reveal == null ? 1 : L.reveal;          // wipe in from the top
      if (rv > 0) {
        if (ready) ctx.drawImage(im, sx0, sy0, side, side * rv, -s / 2, -s / 2, s, s * rv);
        else { ctx.fillStyle = it.w.palette[1]; ctx.fillRect(-s / 2, -s / 2, s, s * rv); }
      }
      ctx.restore();
      return;
    }
    // hovered: the same square with only a slight bow along the ring.
    // Columns shift a little towards the centre, so the sides stay straight.
    ctx.rotate(L.a + quarter);
    const K = Math.max(8, Math.min(60, Math.round(s / 3)));
    const sag = s * 0.035 * bend;
    const sw = s / K;
    const src = ready ? turned(it.w, im, off[j]) : null;
    for (let k = 0; k < K; k++) {
      const u = -s / 2 + (k + 0.5) * sw;
      const e = (2 * u) / s;
      const d = sag * e * e;
      if (src) ctx.drawImage(src, (k / K) * side, 0, side / K, side, u - sw / 2 - 0.4, d - s / 2, sw + 0.8, s);
      else { ctx.fillStyle = it.w.palette[1]; ctx.fillRect(u - sw / 2 - 0.4, d - s / 2, sw + 0.8, s); }
    }
    ctx.restore();
  }

  // hit test: which painting is under the pointer
  function hitTest(layout) {
    if (!mouse.inside) return -1;
    const dx = mouse.x - cx, dy = mouse.y - cy, mr = Math.hypot(dx, dy), ma = Math.atan2(dy, dx);
    let best = -1, bestM = 0;
    layout.forEach((L, j) => {
      if (!L || L.r < R * 0.9) return;
      const half = L.s / 2;
      if (Math.abs(mr - L.r) > half) return;
      if (Math.abs(angDiff(ma, L.a)) * L.r > half) return;
      if (L.s > bestM) { bestM = L.s; best = j; }
    });
    return best;
  }
  // hit test in the row: card plus its caption
  function hitRow(layout) {
    if (!mouse.inside) return -1;
    let best = -1;
    layout.forEach((L, j) => {
      if (!L || L.x == null || L.q < 0.98) return;
      const h = L.s / 2;
      if (Math.abs(mouse.x - L.x) <= h && mouse.y >= L.y - h - (L.lift || 0) && mouse.y <= L.y + h + 40) best = j;
    });
    return best;
  }

  /* ---------- little graph, bottom left ---------- */
  const gcv = $('#graph'), g = gcv.getContext('2d');
  const hist = Array(40).fill(0), hist2 = Array(40).fill(0);
  function drawGraph(speed) {
    const gd = Math.min(2, window.devicePixelRatio || 1), W = gcv.clientWidth, H = gcv.clientHeight;
    if (gcv.width !== W * gd) { gcv.width = W * gd; gcv.height = H * gd; }
    hist.push(clamp(Math.abs(speed) / 1.2)); hist.shift();
    hist2.push(Math.max(hoverAmt, ...rowHover)); hist2.shift();
    g.setTransform(gd, 0, 0, gd, 0, 0);
    g.clearRect(0, 0, W, H);
    const line = (arr, col) => {
      g.beginPath();
      arr.forEach((v, i) => { const X = 8 + (i / (arr.length - 1)) * (W - 16), Y = H - 10 - v * (H - 20); i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
      g.strokeStyle = col; g.lineWidth = 1.2; g.stroke();
    };
    line(hist2, getComputedStyle(root).getPropertyValue('--fg').trim() || '#111');
    line(hist, '#e5484d');
  }

  /* ---------- main loop ---------- */
  const nameEl = $('#hover-name');
  let last = performance.now(), lastShown = '';
  function frame(now) {
    const real = Math.max(0, (now - last) / 1000);
    const dt = Math.min(0.05, real);
    last = now;
    modeT += Math.min(real, 1);          // the opening runs on real time, even if frames are slow

    // scroll: 0 = ring, 1 = straight row
    const sy = window.scrollY;
    sm += (sy - sm) * (1 - Math.exp(-dt * 11));
    if (Math.abs(sy - sm) < 0.3) sm = sy;
    const ready = mode === 'ring';
    const P = ready ? clamp(sm / rowStart) : 0;
    const rowY = rowDocY - sm;
    $('#scroll-hint').style.setProperty('--hint', String(1 - clamp(P * 6)));

    // turning: the ring turns slowly and rests while you look; it holds still
    // while it unrolls, then turning it is what slides the row along
    spin *= Math.exp(-dt * 2.4);
    const ringMul = 1 - glide(clamp(P / 0.04));
    const rowHoverMax = Math.max(...rowHover);
    const rowMul = glide(clamp((P - 0.96) / 0.04)) * (1 - 0.85 * rowHoverMax);
    const rowRad = reduced ? 0 : (ROW_PX * TAU) / rowW;
    const speed = (IDLE * (1 - hoverAmt) + spin) * ringMul - rowRad * rowMul;   // row moves to the left
    rot += speed * dt;

    // hover strength and where on the ring it is focused
    const dx = mouse.x - cx, dy = mouse.y - cy, mr = Math.hypot(dx, dy);
    const nearRing = mouse.inside && P < 0.02 && Math.abs(mr - R) < R * 0.42 && !mouse.down;
    const kb = kbIndex >= 0;
    const want = ready && (nearRing || kb) ? 1 : 0;
    hoverAmt += (want - hoverAmt) * (1 - Math.exp(-dt * 7));
    const targetA = kb ? rot + kbIndex * (TAU / N) : Math.atan2(dy, dx);
    if (want) focusA += angDiff(targetA, focusA) * (1 - Math.exp(-dt * 10));

    const final = ringLayout();
    let layout;
    if (mode === 'intro') {
      layout = introLayout(modeT, final);
      if (modeT >= introEnd) { mode = 'ring'; layout = final; root.classList.remove('is-locked'); }
    } else if (mode === 'gather') {
      // the opening in reverse: every card slides straight back into the stack
      const G = 0.6, GS = 0.022;
      layout = gatherFrom.map((L, j) => {
        const p = glide(clamp((modeT - (N - 1 - j) * GS) / G));
        return { a: L.a, r: L.r * (1 - p), s: lerp(L.s, S0, p), turn: (tilt[j] - (L.a + quarter - off[j])) * p, pile: p >= 1 };
      });
      if (modeT >= G + (N - 1) * GS + 0.15) {
        items = shuffled(items);
        mode = 'intro';
        modeT = T_DEAL - 0.1;
      }
    } else if (P > 0.0005) layout = final.map((L, j) => toRow(L, j, P, rowY));
    else layout = final;
    const inRow = P > 0.0005;

    // draw: background is the page (transparent canvas)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    const order = layout.map((L, j) => j).filter(j => layout[j]);
    if (mode === 'ring') order.sort((a, b) => layout[a].s - layout[b].s);          // big ones on top
    else {
      // cards out on the ring, then the stack above them (cards slide out from under it), the first painting on top
      const rank = j => (mode === 'intro' && j === 0 ? 2 : layout[j].pile ? 1 : 0) * N + j;
      order.sort((a, b) => rank(a) - rank(b));
    }
    order.forEach(j => drawItem(items[j], layout[j], j));

    // hover state
    hovered = !ready ? -1 : inRow ? hitRow(layout) : hitTest(layout);
    if (kb && ready) hovered = kbIndex;
    for (let j = 0; j < N; j++) {
      const want = inRow && j === hovered ? 1 : 0;
      rowHover[j] += (want - rowHover[j]) * (1 - Math.exp(-dt * 9));
    }
    lastLayout = layout;
    cv.classList.toggle('is-pointer', hovered >= 0);
    const label = hovered >= 0 ? `${items[hovered].w.title} · ${items[hovered].w.status === 'sold' ? 'sold' : money(items[hovered].w.price)}` : '';
    if (label !== lastShown) { nameEl.textContent = label; lastShown = label; }

    drawGraph(speed);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function shuffled(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    // keep the two copies of a painting apart
    for (let i = 0; i < a.length; i++) if (a[i].w === a[(i + 1) % a.length].w) { const k = (i + 5) % a.length; [a[(i + 1) % a.length], a[k]] = [a[k], a[(i + 1) % a.length]]; }
    return a;
  }

  /* ---------- input ---------- */
  let lastLayout = null;
  const scrolled = () => window.scrollY > 4;
  cv.addEventListener('pointermove', e => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true; kbIndex = -1;
    if (mouse.down && !scrolled()) {
      const a = Math.atan2(e.clientY - cy, e.clientX - cx);
      const d = angDiff(a, mouse.lastA);
      rot += d; spin = d * 40; mouse.lastA = a; mouse.moved += Math.abs(d);
    }
  });
  cv.addEventListener('pointerleave', () => { mouse.inside = false; mouse.down = false; });
  cv.addEventListener('pointerdown', e => {
    mouse.down = true; mouse.moved = 0;
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true;
    mouse.lastA = Math.atan2(e.clientY - cy, e.clientX - cx);
    if (e.pointerType === 'mouse') cv.setPointerCapture(e.pointerId);   // touch keeps scrolling the page
  });
  cv.addEventListener('pointerup', e => {
    const wasDrag = mouse.moved > 0.03;
    mouse.down = false;
    if (wasDrag || mode !== 'ring' || !lastLayout) { if (e.pointerType !== 'mouse') mouse.inside = false; return; }
    const j = lastLayout[0] && lastLayout[0].x != null ? hitRow(lastLayout) : hitTest(lastLayout);
    if (e.pointerType !== 'mouse') mouse.inside = false;
    if (j >= 0) open(items[j].w, e.clientX, e.clientY);
  });
  cv.addEventListener('pointercancel', () => { mouse.down = false; mouse.inside = false; });

  $('#shuffle').addEventListener('click', () => {
    if (mode !== 'ring') return;
    const go = () => {
      gatherFrom = ringLayout();
      mode = 'gather'; modeT = 0;
      root.classList.add('is-locked');
    };
    // further down the page: go back up to the ring first
    if (scrolled()) {
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      const wait = () => (window.scrollY < 2 && sm < 2 ? go() : requestAnimationFrame(wait));
      requestAnimationFrame(wait);
    } else go();
  });

  // keyboard: focusing a painting in the hidden list highlights it on the ring
  srList.addEventListener('focusin', e => {
    const id = e.target.dataset.id;
    kbIndex = items.findIndex(it => it.w.id === id);
  });
  srList.addEventListener('focusout', () => { kbIndex = -1; });

  function open(w, x, y) {
    const wipe = $('#wipe');
    wipe.style.setProperty('--x', x + 'px');
    wipe.style.setProperty('--y', y + 'px');
    wipe.classList.add('is-on');
    setTimeout(() => { location.href = `artwork.html?id=${w.id}`; }, reduced ? 0 : 700);
  }
  // coming back with the browser's back button: remove the wipe
  window.addEventListener('pageshow', () => $('#wipe').classList.remove('is-on'));
})();
