/* Black gallery home page.
   - Loader counts up while the paintings are made, then a thin line wipes it away.
   - Hero: the paintings fly in from deep behind the title and settle into a grid.
   - Titles rise out of a blur as they come into view; images open from below.
   - Featured panel opens as you scroll; the intro is about the artist;
     a tilted field of paintings; the collection strip moves sideways.
   - Links to other pages fade to black with the same thin line. */
(function () {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => 1 - Math.pow(1 - k, 3);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => SITE.symbol + n.toLocaleString('en-US');
  const priceText = w => (w.status === 'sold' ? 'Sold' : w.status === 'reserved' ? 'Reserved' : money(w.price));
  const IMG = 720;                      // one size for every image, so each painting is made once
  const img = w => Art.src(w, IMG);

  /* ---------- text ---------- */
  const name = SITE.artist;
  const parts = name.split(' ');
  const first = parts[0], last = parts.slice(1).join(' ') || parts[0];
  const single = parts.length < 2;                       // a one-word name, e.g. 'Vachana'
  const ini = single ? [first.charAt(0)] : [first.charAt(0), last.charAt(0)];
  const year = String(new Date().getFullYear());

  $('#mono').textContent = ini.join('');
  $('#yr-a').textContent = year.slice(0, 2);
  $('#yr-b').textContent = year.slice(2);
  $('#ht-name').textContent = name;
  $('#ht-line').textContent = SITE.heroLine || 'Original paintings, signed and shipped worldwide.';
  if ($('#ab-first')) {                                    // older About heading with the name in it
    $('#ab-first').textContent = first;
    if (single) $('#ab-last').parentElement.remove();
    else $('#ab-last').textContent = last;
  }
  $('#intro-text').textContent = `${name} paints sunsets, open fields and still water: the few minutes when the light turns gold and everything goes quiet.`;
  $('#intro-text-2').textContent = `She works in oil, building each canvas slowly in thick, textured layers. Every painting here is an original, made by hand and signed on the reverse.`;
  const avail = WORKS.filter(w => w.status === 'available').length;
  $('#works-count').textContent = `${WORKS.length} originals · ${avail} available`;
  const reach = (subject, text) => SITE.whatsapp
    ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`
    : `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  if ($('#commission-link')) $('#commission-link').href = reach('Commission a painting', `Hello ${first}, I would love to commission a painting. Size: \nColours / place: \n`);
  if ($('#faq-ask')) $('#faq-ask').href = reach('A question', `Hello ${first}, `);

  /* ---------- hero tiles ---------- */
  const tilesEl = $('#tiles'), hero = $('#hero');
  let cols = 0, flown = false;
  // an order that never puts the same painting next to itself
  const seq = n => Array.from({ length: n }, (_, i) => WORKS[(i * 4 + Math.floor(i / WORKS.length)) % WORKS.length]);
  // hero: a tilted field of paintings in 7 columns; neighbouring columns drift in opposite directions
  const ROWS = 4, COPIES = 4;                 // each column repeats its paintings so it can loop forever
  let colEls = [], colH = 0, driftT = 0, lastT = performance.now();
  function buildTiles() {
    if (cols) { measureCols(); return; }
    cols = 7;
    const list = seq(cols * ROWS);
    tilesEl.innerHTML = Array.from({ length: cols }, (_, i) => {
      const set = list.slice(i * ROWS, i * ROWS + ROWS);
      const copy = n => set.map(w => n === 1
        ? `<a class="tile" href="artwork.html?id=${w.id}" aria-label="${esc(w.title)}"><img alt="" data-id="${w.id}"></a>`
        : `<a class="tile" href="artwork.html?id=${w.id}" tabindex="-1" aria-hidden="true"><img alt="" data-id="${w.id}"></a>`).join('');
      return `<div class="hcol"><div class="hcol-in">${Array.from({ length: COPIES }, (_, n) => copy(n)).join('')}</div></div>`;
    }).join('');
    $$('.hero .tile').forEach(t => t.style.setProperty('--td', (Math.random() * 0.9).toFixed(2) + 's'));
    colEls = [...tilesEl.querySelectorAll('.hcol-in')];
    fillImages();
    measureCols();
  }
  function measureCols() {
    if (!colEls.length) return;
    colH = colEls[0].offsetHeight / COPIES;                 // one set of paintings, gaps included
    tilesEl.querySelectorAll('.hcol').forEach(c => { c.style.height = colH.toFixed(1) + 'px'; });
  }
  function drift(now) {
    const dt = Math.min(64, now - lastT);
    lastT = now;
    if (!reduced) driftT += dt / 1000;
    const y = scrollY;
    if (colH && y < innerHeight * 1.3) {
      colEls.forEach((el, i) => {
        const dir = i % 2 ? 1 : -1;
        const o = (((dir * (driftT * 22 + y * 0.45)) % colH) + colH) % colH;
        el.style.transform = `translate3d(0,${(-1.5 * colH + o).toFixed(1)}px,0)`;
      });
    }
    requestAnimationFrame(drift);
  }
  requestAnimationFrame(drift);

  /* ---------- the rest of the page ---------- */
  // intro pictures
  // featured: the painting fills the section in black and white, a window in the middle shows it in colour
  let fi = Math.max(0, WORKS.findIndex(w => w.id === SITE.featured));
  const BIG = 1400;                                            // the full-screen copy needs more pixels
  const big = w => Art.src(w, BIG);
  const fPanel = $('#feat-panel'), fb = $('#fb'), win = $('#wf-win'), wf = $('.wf');
  const inch = cm => Math.round((cm / 2.54) * 10) / 10;
  const two = n => String(n).padStart(2, '0');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let shown = null;                                            // the slide on screen: { w, bg, wn }

  // a slide is the painting twice: grey behind, colour inside the window
  function makeSlide(w) {
    const mk = parent => {
      const el = document.createElement('div');
      el.className = 'fs';
      el._w = w;
      const im = new Image();
      im.className = 'fb-img'; im.alt = ''; im.decoding = 'async'; im.src = big(w);
      el.appendChild(im);
      parent.appendChild(el);
      return el;
    };
    return { w, bg: mk(fb), wn: mk(win) };
  }
  // the grey copy covers the whole panel (the colour copy simply fills the window)
  function place(w, bg, wn) {
    const W = fPanel.clientWidth, H = fPanel.clientHeight, ar = w.w / w.h;
    const iw = W / H > ar ? W : H * ar, ih = iw / ar;
    const ix = (W - iw) / 2, iy = (H - ih) / 2;
    const box = (el, x, y) => {
      const st = el.firstChild.style;
      st.setProperty('--ix', x.toFixed(1) + 'px');
      st.setProperty('--iy', y.toFixed(1) + 'px');
      st.setProperty('--iw', iw.toFixed(1) + 'px');
      st.setProperty('--ih', ih.toFixed(1) + 'px');
      st.setProperty('--ox', (W / 2 - x).toFixed(1) + 'px');   // both zoom around the middle of the panel
      st.setProperty('--oy', (H / 2 - y).toFixed(1) + 'px');
    };
    box(bg, ix, iy);
  }
  // the window takes the painting's shape, so the whole painting shows
  function layoutFeat(target) {
    const w = target || (shown && shown.w) || WORKS[fi];
    const W = fPanel.clientWidth, H = fPanel.clientHeight, narrow = innerWidth < 760, ar = w.w / w.h;
    let ph = narrow ? H * 0.44 : H * 0.56;
    const maxW = narrow ? W * 0.82 : W * 0.42;
    if (ph * ar > maxW) ph = maxW / ar;
    wf.style.setProperty('--pw', (ph * ar).toFixed(1) + 'px');
    wf.style.setProperty('--ph', ph.toFixed(1) + 'px');
    fPanel.style.setProperty('--fh', ph.toFixed(0) + 'px');
    const wins = win.querySelectorAll('.fs');
    fb.querySelectorAll('.fs').forEach((el, n) => { if (wins[n]) place(el._w, el, wins[n]); });
  }
  function setText(w) {
    $('#feat-link-frame').href = $('#feat-link').href = `artwork.html?id=${w.id}`;
    $('#feat-link-frame').setAttribute('aria-label', `See ${w.title}, ${w.medium}`);
    $('#feat-title').textContent = w.title;
    const fc = $('#feat-cart');
    if (fc) {
      const can = w.status === 'available';
      fc.hidden = !can;
      if (can) { fc.dataset.cartBtn = w.id; fc.textContent = window.Cart && Cart.has(w.id) ? 'In your cart · view' : 'Add to cart'; }
      else delete fc.dataset.cartBtn;
    }
    $('#feat-count').textContent = $('#fd-count').textContent = `${two(fi + 1)} / ${two(WORKS.length)}`;
    $('#fd-title').textContent = w.title;
    $('#fd-story').textContent = w.story || '';
    $('#fd-specs').innerHTML = [
      ['Medium', esc(w.medium)],
      ['Size', `${w.w} × ${w.h} cm<br>${inch(w.w)} × ${inch(w.h)} in`],
      ['Year', w.year],
      ['Frame', w.framed ? 'Framed, ready to hang' : 'Unframed, painted edges'],
      [w.status === 'available' ? 'Price' : 'Status', priceText(w)]
    ].map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('');
  }
  function applyFeat(i) {
    fi = (i + WORKS.length) % WORKS.length;
    if (shown) { shown.bg.remove(); shown.wn.remove(); }
    shown = makeSlide(WORKS[fi]);
    layoutFeat();
    setText(WORKS[fi]);
  }

  // prev / next: the next painting slides in over the last one, grey and colour together
  let swapping = false;
  function changeFeat(dir) {
    if (swapping || !shown) return;
    swapping = true;
    const next = (fi + dir + WORKS.length) % WORKS.length, w = WORKS[next];
    const W = fPanel.clientWidth, old = shown, inc = makeSlide(w);
    layoutFeat(old.w);
    const ww = win.clientWidth + 2;
    inc.bg.style.transform = `translate3d(${dir * W}px,0,0)`;
    inc.wn.style.transform = `translate3d(${dir * ww}px,0,0)`;
    fPanel.style.setProperty('--dir', dir);
    fPanel.classList.add('is-out');
    const im = inc.bg.firstChild;
    Promise.race([im.decode ? im.decode().catch(() => {}) : null, wait(350)]).then(() => {
      void fb.offsetWidth;                                     // lock in the start position
      [inc.bg, inc.wn, old.bg, old.wn].forEach(el => el.classList.add('is-moving'));
      layoutFeat(w);                                           // the window eases into the new painting's shape
      inc.bg.style.transform = inc.wn.style.transform = 'translate3d(0,0,0)';
      old.bg.style.transform = `translate3d(${-dir * W * 0.4}px,0,0)`;
      old.wn.style.transform = `translate3d(${-dir * ww * 0.4}px,0,0)`;
      old.bg.style.opacity = old.wn.style.opacity = '0.2';
      shown = inc; fi = next;
      setTimeout(() => { setText(w); fPanel.classList.remove('is-out'); }, reduced ? 0 : 450);
      setTimeout(() => {
        old.bg.remove(); old.wn.remove();
        inc.bg.classList.remove('is-moving'); inc.wn.classList.remove('is-moving');
        swapping = false;
        preload();
      }, reduced ? 0 : 1250);
    });
  }
  // fetch and decode the paintings on either side ahead of time, so a change never waits
  const kept = [];
  function preload() {
    [fi + 1, fi - 1].forEach((i, n) => setTimeout(() => {
      const im = new Image();
      im.src = big(WORKS[(i + WORKS.length) % WORKS.length]);
      if (im.decode) im.decode().catch(() => {});
      kept.push(im);
      if (kept.length > 30) kept.shift();
    }, 120 + n * 160));
  }
  // re-measure whenever the panel changes size (window resize, scrollbar appearing after the loader)
  if ('ResizeObserver' in window) new ResizeObserver(() => layoutFeat()).observe(fPanel);
  $('#feat-prev').addEventListener('click', () => changeFeat(-1));
  $('#feat-next').addEventListener('click', () => changeFeat(1));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') return setDetails(false);
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const r = fPanel.getBoundingClientRect();
    if (r.top < innerHeight * 0.5 && r.bottom > innerHeight * 0.5) changeFeat(e.key === 'ArrowRight' ? 1 : -1);
  });
  // swipe on phones
  let tx = null, ty = 0;
  fPanel.addEventListener('touchstart', e => {
    if (e.target.closest('.fd')) return;
    tx = e.touches[0].clientX; ty = e.touches[0].clientY;
  }, { passive: true });
  fPanel.addEventListener('touchend', e => {
    if (tx === null) return;
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    tx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) changeFeat(dx < 0 ? 1 : -1);
  }, { passive: true });

  // the follow cursor: Prev on the left half, Next on the right, View over the painting
  const fCur = $('#feat-cursor');
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    fPanel.classList.add('has-cursor');
    let mx = 0, my = 0, cx = 0, cy = 0, mode = '', running = false, inside = false;
    const tick = () => {
      cx += (mx - cx) * 0.2; cy += (my - cy) * 0.2;
      fCur.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
      if (inside || Math.abs(mx - cx) + Math.abs(my - cy) > 0.5) requestAnimationFrame(tick); else running = false;
    };
    const setMode = m => { if (m !== mode) { mode = m; fCur.dataset.mode = m; } };
    fPanel.addEventListener('pointermove', e => {
      const r = fPanel.getBoundingClientRect();
      mx = e.clientX - r.left; my = e.clientY - r.top;
      if (!inside) { cx = mx; cy = my; }
      const on = !e.target.closest('.feat-cap, .feat-ui, .fd') && !fPanel.classList.contains('is-details');
      fCur.classList.toggle('is-on', on);
      setMode(e.target.closest('.wf-wrap') ? 'view' : mx < r.width / 2 ? 'prev' : 'next');
      inside = true;
      if (!running) { running = true; requestAnimationFrame(tick); }
    });
    fPanel.addEventListener('pointerleave', () => { inside = false; fCur.classList.remove('is-on'); });
    fPanel.addEventListener('pointerdown', () => fCur.classList.add('is-press'));
    addEventListener('pointerup', () => fCur.classList.remove('is-press'));
  }

  // details only when asked for
  const more = $('#feat-more'), fd = $('#fd');
  function setDetails(on) {
    fPanel.classList.toggle('is-details', on);
    more.setAttribute('aria-expanded', on);
    fd.setAttribute('aria-hidden', !on);
    if (on) { $('#fd-close').focus({ preventScroll: true }); fCur.classList.remove('is-on'); }
  }
  more.addEventListener('click', () => setDetails(!fPanel.classList.contains('is-details')));
  $('#fd-close').addEventListener('click', () => { setDetails(false); more.focus({ preventScroll: true }); });
  // clicking the open wall changes the painting (or closes the details)
  fPanel.addEventListener('click', e => {
    if (e.target.closest('a, button, .fd')) return;
    if (fPanel.classList.contains('is-details')) return setDetails(false);
    const r = fPanel.getBoundingClientRect();
    changeFeat(e.clientX - r.left < r.width / 2 ? -1 : 1);
  });

  // tilted field of paintings

  // collection strip
  $('#works-row').innerHTML = WORKS.map(w => `
    <a class="work" href="artwork.html?id=${w.id}">
      <span class="work-img"><img alt="${esc(w.title)}, ${w.w} × ${w.h} cm" data-id="${w.id}" style="aspect-ratio:${w.w}/${w.h}"></span>
      <span class="work-title">${esc(w.title)}</span>
      <span class="work-meta"><span>${esc(w.medium)}</span><span>${w.w} × ${w.h} cm · ${priceText(w)}</span></span>
    </a>`).join('');


  // FAQ: one answer open at a time
  (() => {
    const list = document.getElementById('faq-list');
    if (!list || typeof FAQS === 'undefined') return;
    const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    list.innerHTML = FAQS.map((f, i) => `
      <li class="faq-item" data-rv>
        <button class="faq-q rise" type="button" aria-expanded="false" aria-controls="faq-a${i}" id="faq-q${i}" style="--d:${(i * 0.05).toFixed(2)}s">
          <span class="faq-n">${String(i + 1).padStart(2, '0')}</span><span class="faq-text">${esc(f.q)}</span><span class="faq-plus" aria-hidden="true"></span>
        </button>
        <div class="faq-a" id="faq-a${i}" role="region" aria-labelledby="faq-q${i}"><div><p>${esc(f.a)}</p></div></div>
      </li>`).join('');
    list.addEventListener('click', e => {
      const b = e.target.closest('.faq-q');
      if (!b) return;
      const open = b.getAttribute('aria-expanded') === 'true';
      list.querySelectorAll('.faq-q').forEach(x => { x.setAttribute('aria-expanded', 'false'); x.parentElement.classList.remove('is-open'); });
      if (!open) { b.setAttribute('aria-expanded', 'true'); b.parentElement.classList.add('is-open'); }
    });
  })();

  // How it works: hovering a step brings one of the collage paintings into colour
  (() => {
    const imgs = [...document.querySelectorAll('.hw-img')];
    document.querySelectorAll('.hw-step').forEach((st, i) => {
      const im = imgs[i % imgs.length];
      if (!im) return;
      st.addEventListener('mouseenter', () => im.classList.add('is-lit'));
      st.addEventListener('mouseleave', () => im.classList.remove('is-lit'));
    });
  })();

  function fillImages() {
    $$('img[data-id]').forEach(im => {
      if (im.dataset.done) return;
      const w = WORKS.find(x => x.id === im.dataset.id);
      if (w && ready.has(w.id)) { im.src = img(w); im.dataset.done = '1'; }
    });
    $$('img[data-work]').forEach(im => {
      const w = WORKS[+im.dataset.work % WORKS.length];
      if (!im.dataset.done && ready.has(w.id)) { im.src = img(w); im.dataset.done = '1'; }
    });
  }

  /* ---------- loader: load the paintings, count up, fade ---------- */
  const ready = new Set();
  const loader = $('#loader'), count = $('#loader-count');
  buildTiles();
  // her photo: drop it in as images/artist.jpg (or set SITE.portrait) and it replaces the painting beside the intro
  (function () {
    const src = SITE.portrait || 'images/artist.jpg', probe = new Image();
    probe.onload = () => {
      const im = $('#artist-photo'), cap = $('#artist-cap');
      im.dataset.done = '1';
      im.src = src;
      im.alt = `${name} in the studio`;
      im.closest('.pic').classList.add('is-portrait');
      cap.textContent = `${name}, in the studio`;
      cap.hidden = false;
    };
    probe.src = src;
  })();

  // always open at the top, instantly (never a visible slide), so the hero is seen whole;
  // a link from another page to a section (index.html#about) still lands there once the page is in
  const jump = y => scrollTo({ top: y, left: 0, behavior: 'instant' });
  const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  jump(0);
  addEventListener('pageshow', () => { if (!target) jump(0); });
  // in-page menu links scroll smoothly but leave the address clean, so a refresh never lands mid-page
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const el = a.getAttribute('href') === '#top' ? document.body : document.getElementById(a.getAttribute('href').slice(1));
    if (!el) return;
    e.preventDefault();
    scrollTo({ top: el === document.body ? 0 : el.getBoundingClientRect().top + scrollY, behavior: reduced ? 'instant' : 'smooth' });
  });
  async function load() {
    const t0 = performance.now();
    // fetch the photos the first screens need, counting real progress (never more than 8 seconds)
    const srcs = WORKS.map(w => { try { return img(w); } catch (e) { return null; } }).concat([big(WORKS[fi])]).filter(Boolean);
    let got = 0;
    const one = src => new Promise(r => {
      const im = new Image();
      im.onload = im.onerror = () => { got++; count.textContent = Math.round((got / srcs.length) * 100) + '%'; r(); };
      im.src = src;
      kept.push(im);
    });
    await Promise.race([Promise.all(srcs.map(one)), wait(8000)]);
    WORKS.forEach(w => ready.add(w.id));
    fillImages();
    applyFeat(fi);
    preload();
    const hold = reduced ? 0 : Math.max(0, 600 - (performance.now() - t0));
    await new Promise(r => setTimeout(r, hold));
    // 1. the count fades and the paintings come in from the dark
    loader.classList.add('is-done');
    document.body.classList.remove('is-loading');
    document.body.classList.add('is-in');
    setTimeout(() => { hero.classList.add('is-flown'); tilesEl.classList.add('is-flown'); flown = true; }, reduced ? 0 : 150);
    // 2. then her name, 3. then the line under it (its own delay is set in the markup)
    setTimeout(() => $('#hero-title').classList.add('is-shown'), reduced ? 0 : 1900);
    if (target) setTimeout(() => { measure(); jump(target.getBoundingClientRect().top + scrollY); }, 50);
    measure();
  }
  load();

  /* ---------- reveal on view ---------- */
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-shown'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -12% 0px', threshold: 0.1 });
  $$('[data-rv]').forEach(el => { if (el.id !== 'hero-title') io.observe(el); });

  /* ---------- scroll scenes ---------- */
  const heroTitle = $('#hero-title');
  const pics = $$('.pic[data-speed]').map(el => ({ el, inner: el.querySelector('.pic-in'), speed: +el.dataset.speed }));
  const feat = $('#featured'), panel = $('#feat-panel');
  const works = $('#collection'), row = $('#works-row');
  const foot = $('#contact'), giant = $('#giant');
  let rowTravel = 0;

  function measure() {
    const vw = innerWidth, vh = innerHeight;
    rowTravel = Math.max(0, row.scrollWidth - vw);
    works.style.height = (vh + rowTravel * 1.1) + 'px';    // the strip's sideways travel, paid for in scroll
  }
  window.addEventListener('resize', () => { buildTiles(); measure(); layoutFeat(); });
  window.addEventListener('load', measure);

  function frame() {
    const vh = innerHeight, y = scrollY;

    // hero: the title holds the centre of the screen while the paintings scroll behind it,
    // and fades only as the hero leaves
    if (y < vh * 1.5) {
      const hold = Math.min(y, Math.max(0, hero.offsetHeight - vh * 0.7));
      heroTitle.style.setProperty('--ty', hold.toFixed(1) + 'px');
      heroTitle.style.setProperty('--to', clamp(1 - (y - vh * 0.3) / (vh * 0.35)).toFixed(3));
    }

    // intro pictures: gentle parallax
    for (const p of pics) {
      const r = p.el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      p.inner.style.transform = `translateY(${((r.top + r.height / 2 - vh / 2) * p.speed).toFixed(1)}px)`;
    }

    // featured: the picture settles from a slight zoom as the section arrives
    const fr = fPanel.parentElement.getBoundingClientRect();
    if (fr.top < vh && fr.bottom > 0) {
      const k = ease(clamp((vh - fr.top) / (vh * 1.1)));
      fPanel.style.setProperty('--bz', lerp(1.14, 1, k).toFixed(4));
    }

    // collection: vertical scroll moves the strip sideways
    const wr = works.getBoundingClientRect();
    if (wr.top < vh && wr.bottom > 0) {
      const q = clamp(-wr.top / Math.max(1, wr.height - vh));
      row.style.setProperty('--wx', (-q * rowTravel).toFixed(1) + 'px');
    }

    // footer: the big name rises as you reach the end
    const gr = foot.getBoundingClientRect();
    if (giant && gr.top < vh) {
      const q = clamp((vh - gr.top) / gr.height);
      giant.style.setProperty('--gy', ((1 - ease(q)) * 45).toFixed(1) + '%');
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------- leaving for another page: fade to black with a thin line ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    const href = a.getAttribute('href');
    if (!/\.html/.test(href) || /^index\.html/.test(href)) return;
    e.preventDefault();
    document.body.classList.add('is-leaving');
    setTimeout(() => { location.href = href; }, reduced ? 0 : 650);
  });
  window.addEventListener('pageshow', () => document.body.classList.remove('is-leaving'));
})();
