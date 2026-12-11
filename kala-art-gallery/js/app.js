/* Shared behaviour for every page: header, footer, lazy paintings,
   the collection grid, the artwork page, and the Buy / Offer flows. */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const byId = id => WORKS.find(w => w.id === id);
  const money = n => SITE.symbol + n.toLocaleString('en-US');
  const inch = cm => String(Math.round((cm / 2.54) * 10) / 10);
  const sizeCm = w => `${w.w} × ${w.h} cm`;
  const sizeIn = w => `${inch(w.w)} × ${inch(w.h)} in`;
  const num = w => 'No. ' + String(WORKS.indexOf(w) + 1).padStart(2, '0');
  const minOffer = w => Math.ceil((w.price * SITE.offerMinRatio) / 10) * 10;
  const STATUS = { available: 'Available', reserved: 'Reserved', sold: 'Sold' };
  const first = name => name.split(' ')[0];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const waLink = text => `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
  const page = document.body.dataset.page;

  const WA_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>';

  /* ---------- painting <img> helpers ---------- */
  // Width (as % of its frame) that fits a painting inside a frame of ratio fr,
  // leaving the given margins. Keeps real proportions.
  const fitPct = (w, fr, maxW, maxH) => Math.min(maxW, (maxH * (w.w / w.h)) / fr);

  // real rooms for "see it on a wall" (free Unsplash photos). Measured from each photo, as a share of
  // its width / height: where the sofa starts and ends, and where the top of its back is. cm is the sofa's
  // real width, which sets the scale for the painting.
  const ROOMS = [
    { name: 'Light', id: '1653971858653-f11f062bca5b', ar: 1.778, left: 0.055, right: 0.695, top: 0.456, floor: 0.905, keep: [[0.02, 0.5, 0.25, 1]], cm: 210, by: 'dada design', page: 'o5GiFSl5iYw' },
    { name: 'Navy', id: '1647221598498-245f6ed6c720', ar: 1.778, left: 0.245, right: 0.753, top: 0.524, floor: 0.83, cm: 200, by: 'Ubaid E. Alyafizi', page: 'BlNC-fhdNgg' },
    { name: 'Concrete', id: '1697978900478-8efb4386e91f', ar: 1.835, left: 0.245, right: 0.738, top: 0.535, floor: 0.66, cm: 220, by: 'Le Quan', page: '3HWbWPgeD2Y' },
  ];
  const roomSrc = (r, px) => `https://images.unsplash.com/photo-${r.id}?auto=format&q=75&w=${px}`;

  // hang the painting on the chosen room: the sofa fills most of the width, the painting sits 20 cm above
  // its back, centred on it, both at the same cm-to-pixel scale. Wall above the photo is the photo's own
  // top strip, stretched, so taller paintings still have wall behind them.
  function hangRoom(room, w) {
    const S = room.clientWidth, H = room.clientHeight;
    if (!S || !H) return;
    const r = ROOMS[+room.dataset.room || 0];
    const sofa = r.right - r.left, cx = (r.left + r.right) / 2;
    const fit = f => {
      const pw = (S * f) / sofa, ph = pw / r.ar, cm = (S * f) / r.cm;
      const back = H - ph * (1 - r.top), bottom = back - 20 * cm;
      return { pw, ph, cm, bottom, top: bottom - w.h * cm };
    };
    let f = 0.8, g = fit(f);
    while (g.top < H * 0.08 && f > 0.35) g = fit((f -= 0.02));
    const x = Math.min(0, Math.max(S - g.pw, S / 2 - g.pw * cx));
    const photo = $('.room-photo', room), ext = $('.room-ext', room), art = $('.room-art', room);
    const extH = Math.max(0, H - g.ph) + g.ph * 0.06;   // runs under the photo's faded top edge
    const box = { left: `${x}px`, top: `${H - g.ph}px`, width: `${g.pw}px`, height: `${g.ph}px` };
    Object.assign(photo.style, box);
    const paint = $('.room-paint', room);
    if (paint) Object.assign(paint.style, box);
    Object.assign(ext.style, { left: `${x}px`, top: '0px', width: `${g.pw}px`, height: `${extH}px`,
      backgroundImage: `url("${room._strip || roomSrc(r, 1200)}")`,
      backgroundSize: room._strip ? '100% 100%' : `${g.pw}px ${extH / 0.015}px` });
    Object.assign(art.style, { left: `${x + g.pw * cx - (w.w * g.cm) / 2}px`, top: `${g.top}px`, width: `${w.w * g.cm}px`, height: `${w.h * g.cm}px` });
    room.style.setProperty('--cm', `${g.cm}px`);
    photo.sizes = `${Math.round(g.pw)}px`;
    if (photo.dataset.for !== r.id) {
      photo.dataset.for = r.id;
      room.classList.remove('is-ready');
      photo.onload = () => room.classList.add('is-ready');
      photo.srcset = [1200, 2000, 3000].map(px => `${roomSrc(r, px)} ${px}w`).join(', ');
      photo.src = roomSrc(r, 2000);
      const credit = $('.room-credit', room.parentNode);
      credit.textContent = `Photo · ${r.by}`;
      credit.href = `https://unsplash.com/photos/${r.page}`;
      $('.room-sofa', room.parentNode).textContent = r.cm;
    }
  }

  // ---- the visitor's own wall colour: repaint the photo's wall, keeping its light and shadow ----
  const WALLS = [['Original', ''], ['Warm white', '#f1ece3'], ['Sage', '#9fae95'], ['Terracotta', '#b4694b'], ['Ochre', '#c99f4e'], ['Blush', '#d9b5aa'], ['Forest', '#2f4a3b'], ['Charcoal', '#36363b']];
  const WALL_KEY = 'gallery-wall';
  const wallPrep = {};

  // once per room: find the wall (flood out from the top edge through wall-like pixels, stopping at the
  // sofa, plants and the floor line), and work out how light or shaded each bit of wall is
  function prepWall(r) {
    return (wallPrep[r.id] ||= (async () => {
      const im = new Image(); im.crossOrigin = 'anonymous'; im.src = roomSrc(r, 1600); await im.decode();
      const W = im.naturalWidth, H = im.naturalHeight;
      const full = document.createElement('canvas'); full.width = W; full.height = H;
      const fx = full.getContext('2d', { willReadFrequently: true }); fx.drawImage(im, 0, 0);
      const src = fx.getImageData(0, 0, W, H).data;

      const w = 640, h = Math.round((640 * H) / W);
      const sm = document.createElement('canvas'); sm.width = w; sm.height = h;
      const sx = sm.getContext('2d', { willReadFrequently: true }); sx.filter = 'blur(1px)'; sx.drawImage(im, 0, 0, w, h);
      const p = sx.getImageData(0, 0, w, h).data;
      let ref = [0, 0, 0], n = 0;
      for (let y = Math.round(h * 0.04); y < Math.round(h * 0.16); y++) for (let x = Math.round(w * 0.3); x < Math.round(w * 0.7); x++) {
        const q = (y * w + x) * 4; ref[0] += p[q]; ref[1] += p[q + 1]; ref[2] += p[q + 2]; n++;
      }
      ref = ref.map(v => v / n);
      const far = q => Math.abs(p[q] - ref[0]) + Math.abs(p[q + 1] - ref[1]) + Math.abs(p[q + 2] - ref[2]);
      const step = (a, b) => Math.abs(p[a] - p[b]) + Math.abs(p[a + 1] - p[b + 1]) + Math.abs(p[a + 2] - p[b + 2]);
      const floorY = Math.round(h * r.floor);
      const inSofa = (x, y) => x > w * (r.left - 0.01) && x < w * (r.right + 0.01) && y > h * (r.top - 0.01);
      const inKeep = (x, y) => (r.keep || []).some(([x0, y0, x1, y1]) => x > w * x0 && x < w * x1 && y > h * y0 && y < h * y1);
      const m = new Uint8Array(w * h), stack = [];
      for (let x = 0; x < w; x++) if (far(x * 4) < 130) { m[x] = 1; stack.push(x); }
      while (stack.length) {
        const i = stack.pop(), x = i % w;
        for (const j of [i - 1, i + 1, i - w, i + w]) {
          if (j < 0 || j >= w * h || m[j]) continue;
          const jx = j % w, jy = (j - jx) / w;
          if (Math.abs(jx - x) > 1 || jy >= floorY || inKeep(jx, jy)) continue;
          const strict = inSofa(jx, jy);
          if (step(i * 4, j * 4) < (strict ? 9 : 22) && far(j * 4) < (strict ? 40 : 130)) { m[j] = 1; stack.push(j); }
        }
      }
      // the mask, with a half-strength ring at its edge so no thin line of the old colour is left
      const mk = document.createElement('canvas'); mk.width = w; mk.height = h;
      const mx = mk.getContext('2d'), md = mx.createImageData(w, h);
      for (let i = 0; i < w * h; i++) md.data[i * 4 + 3] = m[i] ? 255 : m[i - 1] || m[i + 1] || m[i - w] || m[i + w] ? 128 : 0;
      mx.putImageData(md, 0, 0);
      const big = document.createElement('canvas'); big.width = W; big.height = H;
      const bx = big.getContext('2d', { willReadFrequently: true }); bx.imageSmoothingQuality = 'high'; bx.drawImage(mk, 0, 0, W, H);
      const al = bx.getImageData(0, 0, W, H).data;

      const refL = 0.299 * ref[0] + 0.587 * ref[1] + 0.114 * ref[2];
      const N = W * H, mask = new Float32Array(N), shade = new Float32Array(N);
      for (let i = 0, q = 0; i < N; i++, q += 4) {
        mask[i] = al[q + 3] / 255;
        shade[i] = Math.min(1.4, (0.299 * src[q] + 0.587 * src[q + 1] + 0.114 * src[q + 2]) / refL);
      }
      full.className = 'room-paint';
      return { W, H, src, mask, shade, out: fx.createImageData(W, H), ctx: fx, canvas: full };
    })().catch(e => { delete wallPrep[r.id]; throw e; }));
  }

  function paintWall(prep, hex) {
    const t = [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16));
    const { src, mask, shade, out } = prep, o = out.data;
    for (let i = 0, q = 0; i < mask.length; i++, q += 4) {
      const a = mask[i], s = shade[i];
      o[q] = a ? src[q] + (Math.min(255, t[0] * s) - src[q]) * a : src[q];
      o[q + 1] = a ? src[q + 1] + (Math.min(255, t[1] * s) - src[q + 1]) * a : src[q + 1];
      o[q + 2] = a ? src[q + 2] + (Math.min(255, t[2] * s) - src[q + 2]) * a : src[q + 2];
      o[q + 3] = 255;
    }
    prep.ctx.putImageData(out, 0, 0);
    // the wall above the photo is this painted wall's top strip, stretched
    const strip = document.createElement('canvas'); strip.width = 320; strip.height = 4;
    strip.getContext('2d').drawImage(prep.canvas, 0, 0, prep.W, Math.max(2, Math.round(prep.H * 0.015)), 0, 0, 320, 4);
    return strip.toDataURL();
  }

  // show the room with the given wall colour ('' for the photo as it is)
  async function applyWall(room, w, hex) {
    const r = ROOMS[+room.dataset.room || 0], bar = $('.wall-colours', room.closest('.art-stage'));
    const token = (room._wall = {});
    if (!hex) {
      $('.room-paint', room)?.remove(); room._strip = null; bar.classList.remove('is-busy'); hangRoom(room, w);
      return;
    }
    bar.classList.add('is-busy');
    let prep;
    try { prep = await prepWall(r); } catch { bar.classList.remove('is-busy'); return; }   // photo couldn't be read: keep it as it is
    if (room._wall !== token) return;
    room._strip = paintWall(prep, hex);
    if (!prep.canvas.isConnected) { $('.room-paint', room)?.remove(); $('.room-photo', room).after(prep.canvas); }
    bar.classList.remove('is-busy');
    hangRoom(room, w);
  }

  function artImg(w, size, extra = '') {
    const style = extra.includes('style=') ? '' : `style="aspect-ratio:${w.w}/${w.h}"`;
    return `<img data-art="${w.id}" data-size="${size}" alt="${esc(w.title)}, ${esc(w.medium.toLowerCase())}, ${sizeCm(w)}" ${style} ${extra}>`;
  }

  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => entries.forEach(e => {
        if (e.isIntersecting) { io.unobserve(e.target); paintImg(e.target); }
      }), { rootMargin: '400px' })
    : null;

  function paintImg(img) {
    const w = byId(img.dataset.art);
    if (!w) return;
    setTimeout(() => {
      img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
      img.src = Art.src(w, +img.dataset.size || 700);
    }, 0);
  }
  function hydrate(root = document) {
    $$('img[data-art]:not([src])', root).forEach(img => io ? io.observe(img) : paintImg(img));
  }

  /* ---------- header & footer ---------- */
  function header() {
    const el = $('#site-header');
    if (!el) return;
    const yr = String(new Date().getFullYear());
    const ini = SITE.artist.split(' ').map(p => p.charAt(0)).slice(0, 2).join('');
    el.className = 'site-header';
    el.innerHTML = `
      <nav class="nav label" aria-label="Main">
        <a class="nav-link hide-sm" href="index.html">Home</a>
        <a class="nav-link ${page === 'collection' || page === 'artwork' ? 'is-active' : ''}" href="collection.html">Collection</a>
        <a class="nav-link hide-sm" href="index.html#about">About</a>
        <a class="nav-link hide-sm" href="index.html#workshops">Workshops</a>
      </nav>
      <a class="mark label" href="index.html" aria-label="${esc(SITE.artist)}, home"><span class="yr">${yr.slice(0, 2)}</span><span class="mono">${esc(ini)}</span><span class="yr">${yr.slice(2)}</span></a>
      <nav class="nav nav--right label" aria-label="Contact">
        <a class="pill" href="#contact">Contact</a>
        <a class="dot-btn" href="#contact" aria-label="Contact">↘</a>
      </nav>`;
    const onScroll = () => el.classList.toggle('is-scrolled', window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  function footer() {
    const el = $('#site-footer');
    if (!el) return;
    el.className = 'cf';                                   // filled by shop.js, same as the home page
    el.id = 'contact';
  }

  /* ---------- arriving and leaving: black with a thin line, like the home page ---------- */
  function transitions() {
    const veil = document.createElement('div');
    veil.className = 'veil';
    veil.setAttribute('aria-hidden', 'true');
    veil.innerHTML = '<span></span>';
    document.body.prepend(veil);
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('is-arrived')));
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
      const href = a.getAttribute('href');
      if (!/\.html/.test(href)) return;                       // only links to our own pages
      e.preventDefault();
      document.body.classList.add('is-leaving');
      setTimeout(() => { location.href = href; }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600);
    });
    window.addEventListener('pageshow', () => { document.body.classList.remove('is-leaving'); document.body.classList.add('is-arrived'); });
  }

  /* ---------- reveal on scroll ---------- */
  function reveal() {
    const els = $$('.reveal');
    if (!('IntersectionObserver' in window)) return els.forEach(e => e.classList.add('is-in'));
    const ro = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); ro.unobserve(e.target); }
    }), { threshold: 0.12 });
    els.forEach(e => ro.observe(e));
  }

  /* ---------- cards ---------- */
  function tag(w) {
    return `<span class="tag tag--${w.status}">${STATUS[w.status]}</span>`;
  }
  function card(w) {
    return `
      <a class="card reveal" href="artwork.html?id=${w.id}">
        <div class="card-frame">
          ${artImg(w, 640, `style="aspect-ratio:${w.w}/${w.h};width:${fitPct(w, 0.8, 72, 76)}%"`)}
        </div>
        <div class="card-info">
          <div><h3 class="card-title">${esc(w.title)}</h3><p class="label muted">${sizeCm(w)} · ${w.year}</p></div>
          <div class="card-right"><p class="card-price">${money(w.price)}</p>${tag(w)}</div>
        </div>
      </a>`;
  }

  /* ---------- HOME ---------- */
  function home() {
    $$('[data-artist]').forEach(el => (el.textContent = SITE.artist));
    const featured = byId(SITE.featured) || WORKS[0];
    journey(featured);
    document.body.classList.add('is-entered');

    const p = $('#portrait');
    if (p) {
      if (SITE.portrait) p.innerHTML = `<img src="${SITE.portrait}" alt="${esc(SITE.artist)} in her studio">`;
      else { const pw = byId('letter-to-june') || WORKS[1]; p.innerHTML = artImg(pw, 500); }
    }
  }

  /* ---------- HERO → COLLECTION, driven by scroll ----------
     Paintings travel one way along a half-circle above the title.
     As you scroll they glide down, straighten and line up in a centred row
     under "The Collection". Nothing moves sideways. */
  function journey() {
    const section = $('#journey'), stage = $('#stage'), floatsEl = $('#floats');
    if (!section) return;
    $('#journey-title').innerHTML = SITE.heroTitle.map((t, i) => `<span style="--i:${i}">${esc(t)}</span>`).join('');
    $('#collection-count').textContent = `${WORKS.length} original paintings · ${WORKS.filter(w => w.status === 'available').length} available`;

    const COUNT = 7;                                     // paintings on the arc and in the row
    const flying = WORKS.slice(0, COUNT);
    floatsEl.innerHTML = flying.map((w, i) => `
      <a class="float-art" href="artwork.html?id=${w.id}" aria-label="See ${esc(w.title)}" style="--i:${i};--d:${(4.6 + (i % 3) * 1.2).toFixed(1)}s">
        <span class="float-inner"><img alt=""></span>
        <span class="float-cap"><span class="t-title">${esc(w.title)}</span><span class="t-meta"><span class="t-price">${money(w.price)}</span>${tag(w)}</span></span>
      </a>`).join('');
    const floats = $$('.float-art', floatsEl);
    // Paint the pictures one at a time after the page has shown, so it never freezes.
    floats.forEach((el, i) => setTimeout(() => {
      const img = $('img', el);
      img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
      img.src = Art.src(flying[i], 640);
    }, 30 + i * 40));

    const title = $('#journey-title'), cue = $('.scroll-cue', stage);
    const head = $('#collection-head'), cta = $('#collection-cta');
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const smooth = t => t * t * (3 - 2 * t);

    let vw, vh, J, top, arc, mobile, grid, rows = [];
    let order = flying.map((_, i) => i);   // which painting goes to which place in the row
    let locked = false;                     // order is fixed while the paintings are gathering
    let phase = 0, lastNow = performance.now();
    const header = $('.site-header');

    function measure() {
      vw = window.innerWidth; vh = window.innerHeight;
      mobile = vw < 640;
      J = vh * 1.15;                                     // scroll distance for the gathering
      section.style.height = vh + J + vh * 0.25 + 'px';  // stays pinned a little after it settles
      top = section.offsetTop;

      // A true half-circle around the title: ends on the title's line, top kept clear of the menu bar.
      const S = mobile ? vw * 0.2 : Math.min(vw * 0.1, vh * 0.19);
      const cy = (mobile ? 0.68 : 0.66) * vh;
      const tallest = S * 1.2;
      const ry = cy - (header.offsetHeight + 40) - tallest / 2;
      arc = { cx: vw / 2, cy, rx: (mobile ? 0.43 : 0.45) * vw, ry, S };

      // the centred row(s) under the heading
      const headBottom = head.offsetTop + head.offsetHeight;
      const ctaTop = vh - (mobile ? 90 : 110);
      grid = {
        perRow: mobile ? 3 : vw < 1000 ? 4 : COUNT,
        gap: mobile ? 14 : clamp(vw * 0.018, 16, 32),
        capH: mobile ? 46 : 72, rowGap: mobile ? 18 : 26,
        availW: vw - 2 * (mobile ? 18 : clamp(vw * 0.06, 24, 90)),
        headBottom, availH: ctaTop - headBottom - (mobile ? 24 : 40)
      };
      layoutRows();
      cur = target = progress();
      render(performance.now());
    }

    // Place the paintings, in the current order, in centred rows of equal height.
    function layoutRows() {
      const { perRow, gap, capH, rowGap, availW, headBottom, availH } = grid;
      const groups = [];
      for (let i = 0; i < COUNT; i += perRow) groups.push(order.slice(i, i + perRow));
      const ratio = i => flying[i].w / flying[i].h;
      let H = Math.min(...groups.map(g => (availW - gap * (g.length - 1)) / g.reduce((s, i) => s + ratio(i), 0)));
      H = Math.min(H, (availH - (groups.length - 1) * rowGap) / groups.length - capH, mobile ? vh * 0.2 : vh * 0.34);
      const blockH = groups.length * (H + capH) + (groups.length - 1) * rowGap;
      let y = headBottom + (availH - blockH) / 2 + (mobile ? 12 : 20);
      groups.forEach(g => {
        const widths = g.map(i => H * ratio(i));
        let x = (vw - (widths.reduce((a, b) => a + b, 0) + gap * (g.length - 1))) / 2;
        g.forEach((i, k) => { rows[i] = { x, y, w: widths[k], h: H, slot: order.indexOf(i) }; x += widths[k] + gap; });
        y += H + capH + rowGap;
      });
    }

    const progress = () => clamp((window.scrollY - top) / J);
    let target = 0, cur = 0;
    // angle on the half-circle: 180° = left end, 90° = top, 0° = right end
    const angleOf = i => 180 - ((phase + (i * 180) / COUNT) % 180);

    function render(now) {
      const p = cur;
      title.style.opacity = 1 - smooth(clamp(p * 2.2));
      title.style.transform = `translate3d(0,${-p * 10}vh,0)`;
      cue.style.opacity = 1 - clamp(p * 4);
      const hp = smooth(clamp((p - 0.5) / 0.4));
      head.style.opacity = hp;
      head.style.transform = `translate3d(0,${(1 - hp) * 30}px,0)`;
      const cp = smooth(clamp((p - 0.8) / 0.2));
      cta.style.opacity = cp;
      cta.style.pointerEvents = cp > 0.5 ? 'auto' : 'none';

      // When gathering starts, keep the left-to-right order they have on the arc.
      if (p > 0.001 && !locked) {
        order = flying.map((_, i) => i).sort((a, b) => angleOf(b) - angleOf(a));
        layoutRows();
        locked = true;
      } else if (p === 0 && locked) locked = false;

      floats.forEach((el, i) => {
        const w = flying[i], r = Math.sqrt(w.w / w.h);
        const deg = angleOf(i), rad = (deg * Math.PI) / 180;
        const vis = smooth(clamp(Math.sin(rad) / 0.3));      // fades out at both ends, never below the line
        const k = 0.82 + 0.18 * vis;
        const aw = arc.S * r * k, ah = (arc.S / r) * k;
        const ax = arc.cx + Math.cos(rad) * arc.rx - aw / 2;
        const ay = arc.cy - Math.sin(rad) * arc.ry - ah / 2;
        const tilt = (90 - deg) * 0.4;                        // leans along the curve

        const b = rows[i];
        const t = ease(clamp((p - Math.abs(b.slot - (COUNT - 1) / 2) * 0.035) / 0.75)); // middle ones first
        el.style.width = lerp(aw, b.w, t) + 'px';
        el.style.height = lerp(ah, b.h, t) + 'px';
        el.style.transform = `translate3d(${lerp(ax, b.x, t)}px,${lerp(ay, b.y, t)}px,0) rotate(${lerp(tilt, 0, t)}deg)`;
        el.style.opacity = lerp(vis, 1, t);
        el.style.visibility = lerp(vis, 1, t) < 0.01 ? 'hidden' : 'visible';
        el.style.setProperty('--amt', ((1 - t) * 5).toFixed(2));
        el.style.setProperty('--cap', smooth(clamp((t - 0.82) / 0.18)).toFixed(3));
        el.classList.toggle('is-joined', t >= 0.999);
      });
    }

    // One animation loop: eases the scroll (inertia) and turns the half-circle.
    function loop(now) {
      const dt = Math.min(64, now - lastNow);
      lastNow = now;
      target = progress();
      cur += (target - cur) * 0.11;
      if (Math.abs(target - cur) < 0.0004) cur = target;
      // one direction, left to right; slows to a stop as soon as you start scrolling
      phase = (phase + dt * (180 / 40000) * (1 - smooth(clamp(cur * 6)))) % 180;
      if (window.scrollY < top + section.offsetHeight) render(now);
      requestAnimationFrame(loop);
    }

    window.addEventListener('resize', measure);
    if (document.fonts) document.fonts.ready.then(measure);
    measure();
    requestAnimationFrame(loop);
  }

  /* ---------- COLLECTION ---------- */
  function collection() {
    const grid = $('#grid');
    $('#count').textContent = `${WORKS.length} works · ${WORKS.filter(w => w.status === 'available').length} available`;

    // Filters appear only once there are 20+ works (as in the Figma notes).
    const filters = $('#filters');
    const state = { size: 'all', medium: 'all', price: 'all' };
    const sizeOf = w => { const m = Math.max(w.w, w.h); return m < 60 ? 'small' : m <= 100 ? 'medium' : 'large'; };
    const priceOf = w => (w.price < 1000 ? 'under' : w.price <= 3000 ? 'mid' : 'over');
    const mediumOf = w => w.medium.toLowerCase().includes('paper') ? 'paper' : w.medium.toLowerCase().includes('acrylic') ? 'acrylic' : 'oil';

    if (WORKS.length >= 20) {
      filters.hidden = false;
      filters.innerHTML = `
        <label class="select label">Size<select data-f="size"><option value="all">All</option><option value="small">Small, under 60 cm</option><option value="medium">Medium, 60–100 cm</option><option value="large">Large, over 100 cm</option></select></label>
        <label class="select label">Medium<select data-f="medium"><option value="all">All</option><option value="oil">Oil</option><option value="acrylic">Acrylic</option><option value="paper">Works on paper</option></select></label>
        <label class="select label">Price<select data-f="price"><option value="all">All</option><option value="under">Under ${money(1000)}</option><option value="mid">${money(1000)}–${money(3000)}</option><option value="over">Over ${money(3000)}</option></select></label>`;
      filters.addEventListener('change', e => { state[e.target.dataset.f] = e.target.value; draw(); });
    }

    function draw() {
      const list = WORKS.filter(w =>
        (state.size === 'all' || sizeOf(w) === state.size) &&
        (state.medium === 'all' || mediumOf(w) === state.medium) &&
        (state.price === 'all' || priceOf(w) === state.price));
      grid.innerHTML = list.length ? list.map(card).join('') : '<p class="empty">No paintings match those filters.</p>';
      hydrate(grid);
      reveal();
    }
    draw();
  }

  /* ---------- ARTWORK ---------- */
  function artwork() {
    const id = new URLSearchParams(location.search).get('id');
    const w = byId(id) || WORKS[0];
    document.title = `${w.title} · ${SITE.artist}`;
    const root = $('#artwork');
    const waText = `Hello ${first(SITE.artist)}, I have a question about "${w.title}" (${sizeCm(w)}, ${money(w.price)}): ${location.href}`;

    let actions;
    if (w.status === 'available') {
      actions = `
        <div class="act-row">
          <button class="btn" type="button" data-cart-btn="${w.id}">Add to cart</button>
          <button class="btn btn--ghost" type="button" data-act="buy">Buy now</button>
        </div>
        <p class="act-links"><button type="button" data-act="offer">Make an offer</button><span>·</span><a href="${waLink(waText)}" target="_blank" rel="noopener">${WA_ICON} Ask on WhatsApp</a></p>
        <p class="fine">Offers from ${money(minOffer(w))}. She replies within ${SITE.replyHours} hours.</p>`;
    } else if (w.status === 'reserved') {
      actions = `
        <p class="state-note">Reserved. A buyer has a payment link for this painting. If it expires unpaid, the painting becomes available again.</p>
        <a class="btn btn--ghost" href="${waLink(`Hello ${first(SITE.artist)}, please let me know if "${w.title}" becomes available again: ${location.href}`)}" target="_blank" rel="noopener">${WA_ICON} Tell me if it’s released</a>`;
    } else {
      actions = `
        <p class="state-note">This painting has found its home. It stays here as part of the record.</p>
        <a class="btn btn--ghost" href="${waLink(`Hello ${first(SITE.artist)}, I loved "${w.title}". Do you have similar work available? ${location.href}`)}" target="_blank" rel="noopener">${WA_ICON} Ask about similar work</a>`;
    }

    const more = WORKS.filter(x => x.id !== w.id && x.status !== 'sold').slice(0, 3);

    root.innerHTML = `
      <nav class="crumb label"><a href="collection.html">← Collection</a><span>${num(w)}</span></nav>
      <div class="art-layout">
        <div class="art-stage">
          <div class="view-tabs label" role="tablist">
            <button role="tab" aria-selected="true" data-view="painting">The painting</button>
            <button role="tab" aria-selected="false" data-view="wall">See it on a wall</button>
          </div>
          <div class="stage" data-panel="painting">
            <button class="zoom" aria-label="Zoom into the painting">
              ${artImg(w, 1100, `style="aspect-ratio:${w.w}/${w.h};width:${fitPct(w, 1, 80, 82)}%"`)}
            </button>
            <span class="stage-hint label">Click to zoom</span>
          </div>
          <div class="stage stage--room" data-panel="wall" hidden>
            <div class="room" data-room="0">
              <div class="room-ext"></div>
              <img class="room-photo" alt="" decoding="async">
              <div class="room-art">${artImg(w, 640, 'style="width:100%;height:100%"')}</div>
            </div>
            <div class="room-pick label" role="group" aria-label="Choose a room">${ROOMS.map((r, i) => `<button type="button" data-room="${i}" aria-pressed="${i === 0}">${r.name}</button>`).join('')}</div>
            <a class="room-credit label" target="_blank" rel="noopener"></a>
            <span class="stage-hint label">To scale: ${w.w} × ${w.h} cm, above a <span class="room-sofa">${ROOMS[0].cm}</span> cm sofa</span>
          </div>
          <div class="wall-colours" data-panel="wall" hidden>
            <span class="label muted">Your wall colour</span>
            <div class="wc-swatches" role="group" aria-label="Wall colour">
              ${WALLS.map(([n, hex]) => `<button type="button" class="wc-sw${hex ? '' : ' wc-sw--orig'}" data-hex="${hex}" title="${n}" aria-label="${n}" aria-pressed="false"${hex ? ` style="--c:${hex}"` : ''}></button>`).join('')}
              <label class="wc-sw wc-sw--own" title="Pick any colour"><input type="color" value="#9fae95" aria-label="Pick any wall colour"></label>
            </div>
            <span class="wc-name label"></span>
          </div>
        </div>

        <aside class="art-info">
          <p class="label muted">${num(w)} · ${w.year}</p>
          <h1 class="art-title display">${esc(w.title)}</h1>
          <p class="art-sub">${esc(w.medium)} · ${sizeCm(w)}</p>
          <div class="price-row"><p class="price">${money(w.price)}</p>${tag(w)}</div>
          <div class="actions">${actions}</div>
          <p class="label muted info-head">Details</p>
          <dl class="specs">
            <div><dt class="label">Size</dt><dd>${sizeCm(w)}<span>${sizeIn(w)}</span></dd></div>
            <div><dt class="label">Medium</dt><dd>${esc(w.medium)}</dd></div>
            <div><dt class="label">Year</dt><dd>${w.year}</dd></div>
            <div><dt class="label">Frame</dt><dd>${w.framed ? 'Framed, ready to hang' : 'Unframed, painted edges, ready to hang'}</dd></div>
          </dl>
          <ul class="assure">
            <li>${SITE.shipping}</li>
            <li>${SITE.returnsDays}-day returns, full refund</li>
            <li>Secure card payment · certificate of authenticity</li>
          </ul>
        </aside>
      </div>

      <section class="story reveal">
        <p class="label muted">The story behind it</p>
        <p class="story-text">${esc(w.story)}</p>
        <p class="label muted story-sign">${esc(SITE.artist)}</p>
      </section>

      ${more.length ? `<section class="more"><div class="more-head"><h2 class="display">More works</h2><a class="label link" href="collection.html">View all →</a></div><div class="grid">${more.map(card).join('')}</div></section>` : ''}`;

    hydrate(root);
    reveal();

    // tabs
    $$('.view-tabs button', root).forEach(b => b.addEventListener('click', () => {
      $$('.view-tabs button', root).forEach(x => x.setAttribute('aria-selected', x === b));
      $$('[data-panel]', root).forEach(p => (p.hidden = p.dataset.panel !== b.dataset.view));
      hydrate(root);
    }));

    // the room view: hang on first show and whenever its size changes; switch rooms from the pills
    const room = $('.room', root);
    let wallHex = '';
    try { wallHex = localStorage.getItem(WALL_KEY) || ''; } catch {}
    if (!/^#[0-9a-f]{6}$/i.test(wallHex)) wallHex = '';
    const showWallChoice = () => {
      const preset = WALLS.find(([, h]) => h === wallHex);
      $$('.wc-sw', root).forEach(b => {
        const on = b.matches('.wc-sw--own') ? !preset : b.dataset.hex === wallHex;
        b.classList.toggle('is-on', on);
        if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', on);
      });
      if (!preset) { $('.wc-sw--own', root).style.setProperty('--c', wallHex); $('.wc-sw--own input', root).value = wallHex; }
      $('.wc-name', root).textContent = preset ? preset[0] : wallHex.toUpperCase();
    };
    const setWall = hex => {
      wallHex = hex;
      try { hex ? localStorage.setItem(WALL_KEY, hex) : localStorage.removeItem(WALL_KEY); } catch {}
      showWallChoice();
      applyWall(room, w, hex);
    };
    showWallChoice();
    new ResizeObserver(() => {
      hangRoom(room, w);
      if (!room._began && room.clientWidth) { room._began = true; if (wallHex) applyWall(room, w, wallHex); }
    }).observe(room);
    $$('.room-pick button', root).forEach(b => b.addEventListener('click', () => {
      $$('.room-pick button', root).forEach(x => x.setAttribute('aria-pressed', x === b));
      $('.room-paint', room)?.remove(); room._strip = null;
      room.dataset.room = b.dataset.room;
      hangRoom(room, w);
      if (wallHex) applyWall(room, w, wallHex);
    }));
    $$('button.wc-sw', root).forEach(b => b.addEventListener('click', () => setWall(b.dataset.hex)));
    let wallFrame = 0;
    $('.wc-sw--own input', root).addEventListener('input', e => {   // live while dragging in the picker
      const hex = e.target.value;
      cancelAnimationFrame(wallFrame);
      wallFrame = requestAnimationFrame(() => setWall(hex));
    });

    $('.zoom', root).addEventListener('click', () => openZoom(w));
    root.addEventListener('click', e => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'buy') openBuy(w);
      if (act.dataset.act === 'offer') openOffer(w);
    });
  }

  /* ---------- zoom (high resolution only here) ---------- */
  function openZoom(w) {
    const d = document.createElement('dialog');
    d.className = 'lightbox';
    d.innerHTML = `<button class="lb-close label" aria-label="Close">Close ✕</button><div class="lb-scroll"><p class="label lb-loading">Loading full resolution…</p></div><p class="lb-hint label">Click the painting to zoom in · drag or move to look around</p>`;
    document.body.appendChild(d);
    d.showModal();
    const box = $('.lb-scroll', d);
    setTimeout(() => {
      const img = new Image();
      img.alt = w.title;
      img.src = Art.src(w, 2400);
      img.onload = () => { box.innerHTML = ''; box.appendChild(img); };
      img.addEventListener('click', e => {
        const rect = img.getBoundingClientRect();
        const fx = (e.clientX - rect.left) / rect.width, fy = (e.clientY - rect.top) / rect.height;
        box.classList.toggle('is-zoomed');
        if (box.classList.contains('is-zoomed')) {
          box.scrollLeft = fx * box.scrollWidth - box.clientWidth / 2;
          box.scrollTop = fy * box.scrollHeight - box.clientHeight / 2;
        }
      });
    }, 30);
    box.addEventListener('mousemove', e => {
      if (!box.classList.contains('is-zoomed')) return;
      box.scrollLeft = (e.clientX / innerWidth) * (box.scrollWidth - box.clientWidth);
      box.scrollTop = (e.clientY / innerHeight) * (box.scrollHeight - box.clientHeight);
    });
    const close = () => { d.close(); d.remove(); };
    $('.lb-close', d).addEventListener('click', close);
    d.addEventListener('cancel', e => { e.preventDefault(); close(); });
  }

  /* ---------- modal ---------- */
  function modal(html) {
    const d = document.createElement('dialog');
    d.className = 'modal';
    d.innerHTML = `<button class="modal-close" aria-label="Close">✕</button><div class="modal-body">${html}</div>`;
    document.body.appendChild(d);
    d.showModal();
    const close = () => { d.close(); d.remove(); };
    $('.modal-close', d).addEventListener('click', close);
    d.addEventListener('click', e => { if (e.target === d) close(); });
    d.addEventListener('cancel', e => { e.preventDefault(); close(); });
    hydrate(d);
    return { el: d, body: $('.modal-body', d), close };
  }

  function summary(w) {
    return `<div class="summary">${artImg(w, 200, 'style="width:64px;aspect-ratio:' + w.w + '/' + w.h + '"')}
      <div><p class="summary-title">${esc(w.title)}</p><p class="label muted">${sizeCm(w)} · ${esc(w.medium)}</p></div>
      <p class="summary-price">${money(w.price)}</p></div>`;
  }

  async function send(kind, data, text) {
    if (window.Deliver) return window.Deliver.send(kind, data, text);   // shared sender in shop.js
    if (!SITE.formEndpoint) { console.info(`[${kind}] no formEndpoint set; would send:`, data); return {}; }
    await fetch(SITE.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ kind, ...data }) });
  }

  function openBuy(w) {
    const m = modal(`
      <p class="label muted">Buy now</p>
      <h2 class="modal-title display">${esc(w.title)}</h2>
      ${summary(w)}
      <ul class="totals"><li><span>Painting</span><span>${money(w.price)}</span></li><li><span>Insured shipping</span><span>Free</span></li><li class="total"><span>Total</span><span>${money(w.price)}</span></li></ul>
      <form class="form" novalidate>
        <label class="field"><span class="label">Your name</span><input name="name" required autocomplete="name"></label>
        <label class="field"><span class="label">Email</span><input name="email" type="email" required autocomplete="email"></label>
        <label class="field"><span class="label">Deliver to (city, country)</span><input name="address" required autocomplete="address-level2"></label>
        <p class="field-error" hidden></p>
        <button class="btn btn--block" type="submit">Send me the secure payment link</button>
        <p class="fine center">The link is valid for ${SITE.paymentLinkHours} hours. The painting shows Reserved until then. ${SITE.returnsDays}-day returns.</p>
      </form>`);
    $('form', m.body).addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, err = $('.field-error', f);
      if (!f.checkValidity()) { err.hidden = false; err.textContent = 'Please fill in your name, a valid email and where it should be delivered.'; return; }
      const data = Object.fromEntries(new FormData(f));
      const text = `Hello ${first(SITE.artist)}, I'd like to buy "${w.title}" (${money(w.price)}).\nName: ${data.name}\nEmail: ${data.email}\nDeliver to: ${data.address}`;
      let res;
      try { res = await send('buy', { work: w.id, title: w.title, price: w.price, ...data }, text); }
      catch (x) { err.hidden = false; err.innerHTML = window.Deliver.failNote(text); return; }
      if (res && res.direct) return handedOff(m, data, res.url);
      m.body.innerHTML = `
        <p class="label muted">Thank you, ${esc(first(data.name))}</p>
        <h2 class="modal-title display">It’s on its way</h2>
        ${summary(w)}
        <p class="modal-text">A secure payment link for <em>${esc(w.title)}</em> is being sent to <strong>${esc(data.email)}</strong>. It stays valid for ${SITE.paymentLinkHours} hours, and the painting is marked <strong>Reserved</strong> for you until then.</p>
        <p class="modal-text">Once paid, it’s marked Sold, wrapped by hand and shipped insured. You’ll get the tracking number by email.</p>
        <button class="btn btn--ghost btn--block" data-close>Back to the painting</button>`;
      hydrate(m.body);
      $('[data-close]', m.body).addEventListener('click', m.close);
    });
  }

  // the request went to WhatsApp / email instead of a form service: remind them to press send
  function handedOff(m, data, url) {
    m.body.innerHTML = `
      <p class="label muted">Thank you, ${esc(first(data.name))}</p>
      <h2 class="modal-title display">Almost done</h2>
      ${window.Deliver.directNote(url, 'modal')}
      <button class="btn btn--ghost btn--block" data-close>Back to the painting</button>`;
    $('[data-close]', m.body).addEventListener('click', m.close);
  }

  function openOffer(w) {
    const min = minOffer(w);
    const m = modal(`
      <p class="label muted">Make an offer</p>
      <h2 class="modal-title display">${esc(w.title)}</h2>
      ${summary(w)}
      <form class="form" novalidate>
        <label class="field"><span class="label">Your offer</span>
          <span class="money"><span>${SITE.symbol}</span><input name="amount" type="number" inputmode="numeric" min="${min}" max="${w.price}" step="10" placeholder="${min}" required></span>
          <span class="field-hint">Offers from ${money(min)} can be considered.</span>
        </label>
        <label class="field"><span class="label">Your name</span><input name="name" required autocomplete="name"></label>
        <label class="field"><span class="label">Email</span><input name="email" type="email" required autocomplete="email"></label>
        <label class="field"><span class="label">A note to her (optional)</span><textarea name="note" rows="2" placeholder="Where it will hang, timing…"></textarea></label>
        <p class="field-error" hidden></p>
        <button class="btn btn--block" type="submit">Send offer</button>
        <p class="fine center">She replies within ${SITE.replyHours} hours. One counter-offer round at most.</p>
      </form>`);
    const f = $('form', m.body), amount = f.amount, err = $('.field-error', f);
    const check = () => {
      const v = Number(amount.value);
      if (!amount.value) return 'Please enter an amount.';
      if (v < min) return `The lowest offer she can consider for this painting is ${money(min)}.`;
      if (v >= w.price) return `That’s the full price. You can use Buy now instead.`;
      return '';
    };
    amount.addEventListener('input', () => {
      const msg = amount.value ? check() : '';
      amount.closest('.money').classList.toggle('is-bad', !!msg);
      err.hidden = !msg; err.textContent = msg;
    });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      let msg = check();
      if (!msg && !f.checkValidity()) msg = 'Please add your name and a valid email so she can reply.';
      if (msg) { err.hidden = false; err.textContent = msg; return; }
      const data = Object.fromEntries(new FormData(f));
      const text = `Hello ${first(SITE.artist)}, I'd like to offer ${money(Number(data.amount))} for "${w.title}" (listed at ${money(w.price)}).${data.note ? '\n' + data.note : ''}\nName: ${data.name}\nEmail: ${data.email}`;
      let res;
      try { res = await send('offer', { work: w.id, title: w.title, price: w.price, ...data }, text); }
      catch (x) { err.hidden = false; err.innerHTML = window.Deliver.failNote(text); return; }
      if (res && res.direct) return handedOff(m, data, res.url);
      m.body.innerHTML = `
        <p class="label muted">Offer sent · ${money(Number(data.amount))}</p>
        <h2 class="modal-title display">She’ll reply within ${SITE.replyHours} hours</h2>
        ${summary(w)}
        <ol class="next">
          <li><strong>If she accepts,</strong> you’ll get a secure payment link valid for ${SITE.paymentLinkHours} hours. The painting shows Reserved until then.</li>
          <li><strong>She may counter</strong> once, with a price she can do.</li>
          <li><strong>If it’s declined,</strong> you’ll get a short, polite note and the painting stays listed.</li>
        </ol>
        <p class="modal-text">Replies go to <strong>${esc(data.email)}</strong>.</p>
        <button class="btn btn--ghost btn--block" data-close>Back to the painting</button>`;
      hydrate(m.body);
      $('[data-close]', m.body).addEventListener('click', m.close);
    });
  }

  /* ---------- boot ---------- */
  header();
  footer();
  transitions();
  if (page === 'home') home();
  if (page === 'collection') collection();
  if (page === 'artwork') artwork();
  hydrate();
  reveal();
})();
