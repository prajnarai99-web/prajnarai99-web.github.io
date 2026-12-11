/* Home page: one pinned scene.
   1. The paintings hang on the navy wall around the title, large, medium
      and small, swaying gently and drifting a little with the pointer.
   2. On scroll they glide into one straight row, the wall fades into
      cream paper, and the collection title fades in.
   3. Once the row has formed it keeps moving sideways (pauses on hover). */
(function () {
  const $ = s => document.querySelector(s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const money = n => SITE.symbol + n.toLocaleString('en-US');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const priceText = w => (w.status === 'sold' ? 'Sold' : w.status === 'reserved' ? 'Reserved' : money(w.price));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

  /* ---------- text ---------- */
  const name = SITE.artist;
  const surname = name.split(' ').slice(-1)[0];
  $('#brand-name').textContent = name;
  const words = (SITE.heroTitle || ['Paintings', '& Works']).join(' ');
  $('#wall-title').innerHTML = esc(words).replace('&amp;', '<em>&amp;</em>');
  $('#gal-title').innerHTML = `<span class="l">${esc(surname.toUpperCase())}</span> <span class="b">COLLECTION</span>`;
  $('#gal-left').textContent = `${name} · Gallery`;
  const avail = WORKS.filter(w => w.status === 'available').length;
  $('#col-count').textContent = `${WORKS.length} originals · ${avail} available`;
  $('#foot-name').textContent = name;
  $('#about-text').textContent = `${name} paints light, weather and quiet rooms in oil on linen. Every work is an original, signed on the reverse.`;
  $('#email-link').href = `mailto:${SITE.email}`;
  $('#ig-link').href = SITE.instagram;
  $('#wa-link').href = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent('Hello ' + name.split(' ')[0] + ', ')}`;

  /* ---------- where the frames hang on the wall ----------
     x, y: top-left corner in % of the screen; w: width in % of the screen width;
     land: frame on its side. Two large frames anchor opposite corners,
     medium and small ones fill in around them, the middle stays open for the title. */
  const WIDE = [
    { x: 4, y: 30, w: 12.5 },             // large, left
    { x: 83.5, y: 24, w: 12.5 },          // large, right
    { x: 20, y: 10, w: 8 },               // medium
    { x: 47, y: 10, w: 6 },               // small, top centre
    { x: 64, y: 11, w: 10.5, land: true },// medium, on its side
    { x: 8, y: 72, w: 6 },                // small
    { x: 27, y: 70, w: 10.5, land: true },// medium, on its side
    { x: 58, y: 68, w: 7.5 },             // medium
    { x: 80, y: 72, w: 6 }                // small
  ];
  const NARROW = [
    { x: 6, y: 10, w: 36 },               // large, top left
    { x: 66, y: 13, w: 24 },              // small
    { x: 58, y: 29, w: 30, land: true },
    { x: 58, y: 60, w: 36 },              // large, bottom right
    { x: 10, y: 62, w: 24 },              // small
    { x: 8, y: 80, w: 32, land: true }
  ];
  const isLand = w => w.w > w.h * 1.1;
  const PR = 1526 / 1845;                    // frame width / height when upright

  // landscape paintings go in the frames turned on their side
  function assign(slots) {
    const land = WORKS.filter(isLand), rest = WORKS.filter(w => !isLand(w));
    return slots.map(s => ({ s, w: s.land ? land.shift() || rest.shift() : rest.shift() || land.shift() })).filter(p => p.w);
  }

  const stage = $('#stage'), scene = $('#hero'), hung = $('#hung');
  const wall = $('#wall'), heroUi = $('#hero-ui'), galUi = $('#gal-ui');
  const caps = [$('#wall-cap'), $('#row-cap')];
  let items = [], narrow = false, layout = '';

  function hang() {
    narrow = innerWidth < 700 || innerHeight > innerWidth * 1.15;
    const key = narrow ? 'narrow' : 'wide';
    if (key === layout) return;
    layout = key;
    const pairs = assign(narrow ? NARROW : WIDE);
    hung.innerHTML = pairs.map(({ w, s }, i) => `
      <a class="hang${s.land ? ' hang--land' : ''}" href="artwork.html?id=${w.id}" data-i="${i}"
         style="--delay:${(0.25 + i * 0.09).toFixed(2)}s"
         aria-label="${esc(w.title)}, ${w.w} × ${w.h} cm, ${priceText(w)}">
        <span class="hang-in">
          <span class="hang-window"><img class="hang-art" alt=""></span>
          <img class="hang-gold" src="assets/frame-gold.webp" alt="">
        </span>
      </a>`).join('');
    const els = [...hung.querySelectorAll('.hang')];
    items = els.map((el, i) => ({
      el, inner: el.querySelector('.hang-in'), w: pairs[i].w, s: pairs[i].s,
      ratio: pairs[i].s.land ? 1 / PR : PR,
      depth: 0.5 + ((i * 37) % 10) / 10,
      phase: i * 1.7
    }));
    // order in the row = order across the wall, so the frames never cross on the way
    [...items].sort((a, b) => (a.s.x + a.s.w / 2) - (b.s.x + b.s.w / 2)).forEach((it, k) => { it.order = k; });
    items.forEach((it, i) => setTimeout(() => {
      const im = it.el.querySelector('.hang-art');
      im.onload = () => im.classList.add('is-loaded');
      im.src = Art.src(it.w, 520);
    }, 60 + i * 70));
  }
  hang();
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(hang, 150); });

  /* ---------- names under the pointer ---------- */
  let overRow = false;
  const showCap = a => {
    const it = items[+a.dataset.i];
    caps.forEach(c => { c.textContent = `${it.w.title} · ${priceText(it.w)}`; c.classList.add('is-on'); });
  };
  const hideCap = () => caps.forEach(c => c.classList.remove('is-on'));
  hung.addEventListener('pointerover', e => { const a = e.target.closest('.hang'); if (a) { showCap(a); overRow = true; } });
  hung.addEventListener('pointerout', e => {
    if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.hang')) { hideCap(); overRow = false; }
  });
  hung.addEventListener('focusin', e => { const a = e.target.closest('.hang'); if (a) showCap(a); });
  hung.addEventListener('focusout', hideCap);

  /* ---------- entrance ---------- */
  let entered = false;
  const go = () => { if (!entered) { entered = true; requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('is-in'))); } };
  const frameImg = new Image();
  frameImg.src = 'assets/frame-gold.webp';
  Promise.all([frameImg.decode().catch(() => {}), document.fonts ? document.fonts.ready : Promise.resolve()]).then(go);
  setTimeout(go, 1500);

  /* ---------- pointer ---------- */
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  stage.addEventListener('pointermove', e => {
    ptr.tx = (e.clientX / innerWidth - 0.5) * 2;
    ptr.ty = (e.clientY / innerHeight - 0.5) * 2;
  });
  stage.addEventListener('pointerleave', () => { ptr.tx = 0; ptr.ty = 0; });

  /* ---------- every frame ---------- */
  const SPEED = 38;            // row speed, px a second
  let offset = 0, last = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const vw = stage.clientWidth, vh = stage.clientHeight;
    const range = scene.offsetHeight - vh;
    const raw = clamp((window.scrollY - scene.offsetTop) / range);
    const t = clamp(raw / 0.72);                        // 0 = wall, 1 = row formed; the rest holds the row

    // colours and text
    wall.style.opacity = (1 - ease(clamp((t - 0.12) / 0.6))).toFixed(3);
    const ho = 1 - clamp(t / 0.22);
    heroUi.style.opacity = ho.toFixed(3);
    heroUi.classList.toggle('is-gone', ho <= 0);
    const go2 = clamp((t - 0.72) / 0.28);
    galUi.style.opacity = go2.toFixed(3);
    galUi.classList.toggle('is-live', go2 > 0.5);
    hung.style.setProperty('--sh', lerp(0.55, 0.3, t).toFixed(2));

    // the row
    const H = narrow ? Math.min(vh * 0.21, vw * 0.5) : Math.min(vh * 0.3, vw * 0.19);
    const rowTop = vh * (narrow ? 0.14 : 0.13);
    stage.style.setProperty('--rb', (rowTop + H).toFixed(0) + 'px');
    const n = items.length;
    const ws = new Array(n);
    let sumW = 0, maxW = 0;
    items.forEach(it => { ws[it.order] = H * it.ratio; sumW += H * it.ratio; maxW = Math.max(maxW, H * it.ratio); });
    const g0 = narrow ? 22 : Math.max(26, vw * 0.026);
    const gap = Math.max(g0, (vw + maxW + g0 - sumW) / n);   // long enough to loop with no hole
    const L = sumW + gap * n;
    const base = [];
    let acc = 0;
    for (let k = 0; k < n; k++) { base[k] = acc; acc += ws[k] + gap; }
    const m = Math.floor(n / 2);
    const shift = vw / 2 - (base[m] + ws[m] / 2);
    const lo = -maxW - gap / 2;
    const wrap = v => ((((v - lo) % L) + L) % L) + lo;

    // the row moves only once formed; scrolling back eases it home
    if (t >= 1 && !reduced) {
      if (!overRow) offset += SPEED * dt;
    } else {
      const home = Math.round(offset / L) * L;
      offset += (home - offset) * (1 - Math.exp(-dt * 3));
      if (Math.abs(home - offset) < 0.5) offset = 0;
    }

    // pointer depth and sway fade out as the row forms
    const k = 1 - Math.exp(-dt * 4);
    ptr.x += (ptr.tx - ptr.x) * k;
    ptr.y += (ptr.ty - ptr.y) * k;
    const free = reduced ? 0 : 1 - t;
    const sec = now / 1000;
    const STAG = 0.045, span = 1 - (n - 1) * STAG;

    for (const it of items) {
      const hx = it.s.x / 100 * vw, hy = it.s.y / 100 * vh, hw = it.s.w / 100 * vw;
      const rx = wrap(base[it.order] + shift - offset), ry = rowTop, rw = ws[it.order];
      const e = ease(clamp((t - it.order * STAG) / span));
      const x = lerp(hx, rx, e), y = lerp(hy, ry, e), w = lerp(hw, rw, e);
      it.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      it.el.style.width = w.toFixed(1) + 'px';
      it.inner.style.setProperty('--px', (-ptr.x * 10 * it.depth * free).toFixed(2) + 'px');
      it.inner.style.setProperty('--py', (-ptr.y * 7 * it.depth * free).toFixed(2) + 'px');
      it.inner.style.setProperty('--rot', (Math.sin(sec * 0.6 + it.phase) * 0.45 * free).toFixed(3) + 'deg');
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
