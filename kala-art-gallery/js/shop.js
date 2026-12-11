/* Shop extras, shared by every page:
   - a cart (kept in this browser) with a slide-in drawer and a simple checkout
   - the Workshops section on the home page, with a booking form
   Forms go to SITE.formEndpoint when it is set (Formspree / Basin); until then
   they are only logged, and a WhatsApp / email link is offered instead. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => SITE.symbol + Number(n).toLocaleString('en-US');
  const first = s => String(s).trim().split(' ')[0];
  const KEY = 'gallery-cart';
  const byId = id => WORKS.find(w => w.id === id);
  const wa = text => SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}` : `mailto:${SITE.email}?subject=${encodeURIComponent('Painting enquiry')}&body=${encodeURIComponent(text)}`;

  /* Sending a request to her.
     - formEndpoint set (Formspree / Basin): posted there, and it lands in her inbox. A failed send throws.
     - not set: WhatsApp (or email, if no number) opens with the request written out; the visitor presses send. */
  const via = SITE.whatsapp ? 'WhatsApp' : 'email';
  const directUrl = text => SITE.whatsapp
    ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`
    : `mailto:${SITE.email}?subject=${encodeURIComponent('Request from your website')}&body=${encodeURIComponent(text)}`;
  async function send(kind, data, text) {
    if (!SITE.formEndpoint) {
      const url = directUrl(text);
      if (SITE.whatsapp) window.open(url, '_blank', 'noopener'); else location.href = url;
      return { direct: true, url };
    }
    const r = await fetch(SITE.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ kind, ...data }) });
    if (!r.ok) throw new Error(`send failed (${r.status})`);
    return { direct: false };
  }
  const openAttrs = SITE.whatsapp ? 'target="_blank" rel="noopener"' : '';
  // after a WhatsApp / email hand-off: remind them to press send
  const directNote = (url, cls = 'sp') => `<p class="${cls}-text">Your ${via} has opened with everything written out. <strong>Press send there</strong> so she receives it.</p>
    <a class="${cls === 'sp' ? 'sp-btn' : 'btn btn--block'}" href="${url}" ${openAttrs}>Open ${via} again</a>`;
  const failNote = text => `That didn’t send. Please try again, or <a href="${directUrl(text)}" ${openAttrs}>message her on ${via}</a>.`;
  window.Deliver = { send, directUrl, directNote, failNote, via };

  /* ---------------- cart ---------------- */
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  let items = read().filter(id => { const w = byId(id); return w && w.status === 'available'; });
  const save = () => { localStorage.setItem(KEY, JSON.stringify(items)); paint(); };

  const Cart = {
    has: id => items.includes(id),
    add(id) { if (!Cart.has(id)) { items.push(id); save(); } open(); },
    remove(id) { items = items.filter(x => x !== id); save(); },
    clear() { items = []; save(); },
    count: () => items.length,
    open: () => open()
  };
  window.Cart = Cart;

  // a "Cart (n)" pill in the header, next to Contact
  const right = $('.nav-right') || $('.nav--right');
  let badge = null;
  if (right) {
    badge = document.createElement('button');
    badge.type = 'button';
    badge.className = 'pill sp-cart-btn';
    badge.setAttribute('aria-label', 'Open your cart');
    right.insertBefore(badge, right.firstChild);
    badge.addEventListener('click', () => open());
  }

  // the drawer
  const drawer = document.createElement('aside');
  drawer.className = 'sp-drawer';
  drawer.setAttribute('aria-hidden', 'true');
  drawer.setAttribute('aria-label', 'Your cart');
  drawer.innerHTML = `<div class="sp-scrim" data-close></div><div class="sp-panel" role="dialog" aria-modal="true" tabindex="-1"></div>`;
  document.body.appendChild(drawer);
  const panel = $('.sp-panel', drawer);
  let stage = 'list';                        // list | checkout | done

  function paint() {
    if (badge) badge.innerHTML = `Cart <span>${items.length}</span>`;
    $$('[data-cart-btn]').forEach(b => {
      const inCart = Cart.has(b.dataset.cartBtn);
      b.textContent = inCart ? 'In your cart · view' : 'Add to cart';
      b.classList.toggle('is-in', inCart);
    });
    if (drawer.classList.contains('is-open')) render();
  }
  function render() {
    const list = items.map(byId).filter(Boolean);
    const total = list.reduce((s, w) => s + w.price, 0);
    if (stage === 'done') return;
    if (!list.length) {
      panel.innerHTML = `
        <button class="sp-x" data-close aria-label="Close cart">✕</button>
        <p class="sp-eyebrow">Your cart</p>
        <p class="sp-empty">Your cart is empty.</p>
        <a class="sp-btn" href="collection.html">Browse the collection</a>`;
      return;
    }
    const rows = list.map(w => `
      <li class="sp-item">
        <img src="${Art.src(w, 240)}" alt="" style="aspect-ratio:${w.w}/${w.h}">
        <div><a href="artwork.html?id=${w.id}">${esc(w.title)}</a><p>${w.w} × ${w.h} cm · ${esc(w.medium)}</p>
          <button class="sp-remove" data-remove="${w.id}">Remove</button></div>
        <span class="sp-price">${money(w.price)}</span>
      </li>`).join('');
    const sums = `<ul class="sp-totals"><li><span>Paintings</span><span>${money(total)}</span></li><li><span>Insured shipping</span><span>Free</span></li><li class="sp-total"><span>Total</span><span>${money(total)}</span></li></ul>`;
    if (stage === 'checkout') {
      panel.innerHTML = `
        <button class="sp-x" data-close aria-label="Close cart">✕</button>
        <button class="sp-back" data-stage="list">← Back to cart</button>
        <p class="sp-eyebrow">Checkout</p>
        <h3 class="sp-title">Where should it go?</h3>
        ${sums}
        <form class="sp-form" novalidate>
          <label><span>Your name</span><input name="name" required autocomplete="name"></label>
          <label><span>Email</span><input name="email" type="email" required autocomplete="email"></label>
          <label><span>Deliver to (city, country)</span><input name="address" required autocomplete="address-level2"></label>
          <p class="sp-error" hidden></p>
          <button class="sp-btn" type="submit">Send me the payment link</button>
          <p class="sp-fine">A secure payment link comes by email, valid ${SITE.paymentLinkHours} hours. The paintings show Reserved until then. ${SITE.returnsDays}-day returns.</p>
        </form>`;
      $('form', panel).addEventListener('submit', async e => {
        e.preventDefault();
        const f = e.target, err = $('.sp-error', f);
        if (!f.checkValidity()) { err.hidden = false; err.textContent = 'Please fill in your name, a valid email and where it should be delivered.'; return; }
        const data = Object.fromEntries(new FormData(f));
        const text = `Hello ${first(SITE.artist)}, I'd like to buy ${list.map(w => `"${w.title}" (${money(w.price)})`).join(', ')}. Total ${money(total)}.\nName: ${data.name}\nEmail: ${data.email}\nDeliver to: ${data.address}`;
        let res;
        try { res = await send('cart', { works: list.map(w => w.id), titles: list.map(w => w.title), total, ...data }, text); }
        catch (x) { err.hidden = false; err.innerHTML = failNote(text); return; }
        stage = 'done';
        panel.innerHTML = `
          <button class="sp-x" data-close aria-label="Close cart">✕</button>
          <p class="sp-eyebrow">Thank you, ${esc(first(data.name))}</p>
          ${res.direct ? `<h3 class="sp-title">Almost done</h3>${directNote(res.url)}` : `
          <h3 class="sp-title">It’s on its way</h3>
          <p class="sp-text">A secure payment link for ${list.length === 1 ? esc(list[0].title) : list.length + ' paintings'} (${money(total)}) is being sent to <strong>${esc(data.email)}</strong>. Once paid, each painting is wrapped by hand and shipped insured.</p>`}
          <a class="sp-btn sp-btn--ghost" href="collection.html">Keep browsing</a>`;
        Cart.clear();
      });
      return;
    }
    panel.innerHTML = `
      <button class="sp-x" data-close aria-label="Close cart">✕</button>
      <p class="sp-eyebrow">Your cart · ${list.length}</p>
      <ul class="sp-items">${rows}</ul>
      ${sums}
      <button class="sp-btn" data-stage="checkout">Checkout · ${money(total)}</button>
      <p class="sp-fine">Each painting is an original, one of one.</p>`;
  }
  function open() {
    if (stage === 'done') stage = 'list';
    render();
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('sp-lock');
    panel.focus({ preventScroll: true });
  }
  function close() {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('sp-lock');
    if (stage === 'done') stage = 'list';
  }
  drawer.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return close();
    const r = e.target.closest('[data-remove]');
    if (r) return Cart.remove(r.dataset.remove);
    const s = e.target.closest('[data-stage]');
    if (s) { stage = s.dataset.stage; render(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawer.classList.contains('is-open')) close(); });
  // "Add to cart" buttons anywhere on the page: <button data-cart-btn="work-id">
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-cart-btn]');
    if (!b) return;
    e.preventDefault();
    Cart.has(b.dataset.cartBtn) ? open() : Cart.add(b.dataset.cartBtn);
  });
  addEventListener('storage', e => { if (e.key === KEY) { items = read(); paint(); } });   // another tab changed it
  paint();

  /* ---------------- footer: "Let's get in touch" + a short form (every page) ---------------- */
  const cf = $('footer.cf');
  if (cf) {
    const igName = (SITE.instagram || '').replace(/\/+$/, '').split('/').pop();
    const waHref = SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent('Hello ' + first(SITE.artist) + ', ')}` : '';
    cf.innerHTML = `
      <div class="cf-main">
        <h2 class="cf-big" aria-label="Let’s get in touch">
          <span class="cf-line"><span>Let’s</span><svg class="cf-pal" viewBox="0 0 150 116" aria-hidden="true"><path class="cf-pal-board" d="M72 10C112 8 140 30 140 58c0 26-22 44-52 46-16 1-22-9-14-18 6-7 3-14-8-14-10 0-15 9-28 10C21 83 10 70 10 54 10 28 36 11 72 10Z"/><circle class="cf-pal-hole" cx="36" cy="52" r="7"/><circle class="cf-dab" style="--i:0" cx="62" cy="30" r="8"/><circle class="cf-dab" style="--i:1" cx="90" cy="26" r="7.5"/><circle class="cf-dab" style="--i:2" cx="116" cy="42" r="7.5"/><circle class="cf-dab" style="--i:3" cx="112" cy="70" r="7"/></svg></span>
          <span class="cf-line cf-line--in"><span>Get in</span></span>
          <span class="cf-line"><span>Touch</span></span>
        </h2>
        <div class="cf-side">
          <form class="cf-form cf-r" novalidate>
            <label class="cf-field"><span>Full name</span><input name="name" required autocomplete="name"></label>
            <div class="cf-two">
              <label class="cf-field"><span>Email</span><input name="email" type="email" required autocomplete="email"></label>
              <label class="cf-field"><span>Phone</span><input name="phone" type="tel" autocomplete="tel"></label>
            </div>
            <label class="cf-field"><span>Message</span><textarea name="message" rows="1" required></textarea></label>
            <p class="cf-error" hidden></p>
            <button class="cf-send" type="submit" aria-label="Send message"><svg viewBox="0 0 40 24" aria-hidden="true"><path d="M2 12h34M26 2l10 10-10 10"/></svg></button>
          </form>
          <div class="cf-info cf-r" style="--d:.12s">
            <div><p class="cf-label">Studio</p><p>${esc(SITE.studio || 'Studio visits by appointment')}</p><p>Replies within ${SITE.replyHours} hours</p></div>
            <div><p class="cf-label">Elsewhere</p>
              <p><a href="mailto:${SITE.email}">${esc(SITE.email)}</a></p>
              ${SITE.instagram ? `<p><a href="${SITE.instagram}" target="_blank" rel="noopener">Instagram${igName && igName !== 'instagram.com' ? ' · @' + esc(igName) : ''}</a></p>` : ''}
              ${waHref ? `<p><a href="${waHref}" target="_blank" rel="noopener">WhatsApp</a></p>` : ''}
            </div>
          </div>
        </div>
      </div>
      <div class="cf-base"><span>© ${new Date().getFullYear()} ${esc(SITE.artist)}</span><span>Original paintings, signed on the reverse</span><button type="button" class="cf-top">Back to top <i aria-hidden="true">↑</i></button></div>`;

    $('.cf-top', cf).addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
    // the message box grows as you type
    const ta = $('textarea', cf);
    ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; });
    $('.cf-form', cf).addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, err = $('.cf-error', f);
      if (!f.checkValidity()) { err.hidden = false; err.textContent = 'Please add your name, a valid email and a message.'; return; }
      err.hidden = true;
      const data = Object.fromEntries(new FormData(f));
      f.classList.add('is-sending');
      const text = `Hello ${first(SITE.artist)}, ${data.message}\n\n${data.name}\n${data.email}${data.phone ? '\n' + data.phone : ''}`;
      let res;
      try { res = await send('contact', data, text); }
      catch (x) { f.classList.remove('is-sending'); err.hidden = false; err.innerHTML = failNote(text); return; }
      f.outerHTML = res.direct
        ? `<div class="cf-thanks cf-r"><p class="cf-label">Almost done</p><p class="cf-thanks-big">Press send in ${via}.</p><p>Your message to ${esc(first(SITE.artist))} is written out and waiting. <a class="cf-again" href="${res.url}" ${openAttrs}>Open ${via} again ↗</a></p></div>`
        : `<div class="cf-thanks cf-r"><p class="cf-label">Message sent</p><p class="cf-thanks-big">Thank you, ${esc(first(data.name))}.</p><p>${esc(first(SITE.artist))} will reply to ${esc(data.email)} within ${SITE.replyHours} hours.</p></div>`;
      requestAnimationFrame(() => cf.querySelector('.cf-thanks').classList.add('is-in'));
    });
    // rise in when it comes into view
    const fio = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { cf.classList.add('is-shown'); fio.disconnect(); } }), { threshold: 0.15 });
    fio.observe(cf);
  }

  /* ---------------- workshops (home page) ---------------- */
  const ws = $('#workshops');
  if (!ws || typeof WORKSHOPS === 'undefined') return;
  const d = iso => new Date(iso + 'T12:00:00');
  const day = iso => d(iso).getDate();
  const mon = iso => d(iso).toLocaleDateString('en-GB', { month: 'short' });
  const wkd = iso => d(iso).toLocaleDateString('en-GB', { weekday: 'long' });
  const upcoming = WORKSHOPS.filter(w => d(w.date) >= new Date(new Date().toDateString()));

  // like a studio brochure: a centred statement with handwritten words, then numbered cards
  // stepping down the page, alternating plain and picture cards
  const two = n => String(n).padStart(2, '0');
  const pics = WORKS.filter(w => w.image || w.stock);
  const cards = upcoming.map((w, i) => ({
    n: two(i + 1), title: w.title, pic: i % 2 === 1,
    lines: [`${wkd(w.date)} ${day(w.date)} ${mon(w.date)}`, `${esc(w.time)} · ${esc(w.place)}`, `${esc(w.level)} · ${w.seats > 0 ? `${w.seats} seats left` : 'fully booked'}`],
    price: `${money(w.price)} <span>per person</span>`,
    btn: `<button class="ws-book" type="button" data-ws="${w.id}" ${w.seats > 0 ? '' : 'disabled'}>${w.seats > 0 ? 'Book a seat' : 'Fully booked'}</button>`
  }));
  cards.push({
    n: two(cards.length + 1), title: 'Private & group', pic: cards.length % 2 === 1,
    lines: [`Book ${esc(first(SITE.artist))} for a school, studio, team or celebration.`, 'She brings every brush and canvas; you bring the people.'],
    price: '',
    btn: `<button class="ws-book" type="button" data-ws="private">Enquire</button>`
  });
  ws.innerHTML = `
    <div class="ws-head" data-rv>
      <h2 class="ws-title"><span class="rise">Workshops</span><span class="ws-rule"></span><span class="rise" style="--d:.12s"><i>with ${esc(first(SITE.artist))}</i></span></h2>
      <p class="ws-lede rise" style="--d:.2s">Small, unhurried classes where she shows how a painting is built, layer by layer. All materials are provided, and you take your own painting home.</p>
    </div>
    <div class="ws-cards">
      ${cards.map((c, i) => `
        <article class="ws-card ${c.pic ? 'ws-card--pic' : ''}" style="--i:${i}" data-rv>
          ${c.pic ? `<img class="ws-card-img" src="${Art.src(pics[(i * 3) % pics.length], 700)}" alt="">` : ''}
          <div class="ws-card-in rise" style="--d:${(i * 0.08).toFixed(2)}s">
            <h3 class="ws-card-title"><span>( ${c.n} )</span> ${esc(c.title)}</h3>
            <div class="ws-card-foot">
              ${c.lines.map(l => `<p>${l}</p>`).join('')}
              ${c.price ? `<p class="ws-card-price">${c.price}</p>` : ''}
              ${c.btn}
            </div>
          </div>
        </article>`).join('')}
    </div>
    ${upcoming.length ? '' : '<p class="ws-empty">New dates are being planned. Enquire to hear first.</p>'}`;
  // reveal like the rest of the page
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-shown'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
  $$('[data-rv]', ws).forEach(el => io.observe(el));

  // booking form, in a dialog
  function book(id) {
    const w = WORKSHOPS.find(x => x.id === id), priv = id === 'private';
    const dlg = document.createElement('dialog');
    dlg.className = 'sp-dialog';
    const options = upcoming.filter(x => x.seats > 0).map(x => `<option value="${x.id}" ${x.id === id ? 'selected' : ''}>${esc(x.title)} · ${day(x.date)} ${mon(x.date)}</option>`).join('');
    dlg.innerHTML = `
      <button class="sp-x" data-close aria-label="Close">✕</button>
      <p class="sp-eyebrow">${priv ? 'Private workshop' : 'Book a seat'}</p>
      <h3 class="sp-title">${priv ? 'Bring the studio to you' : esc(w.title)}</h3>
      ${priv ? '' : `<p class="sp-text">${wkd(w.date)} ${day(w.date)} ${mon(w.date)} · ${esc(w.time)} · ${esc(w.place)} · ${money(w.price)} per person</p>`}
      <form class="sp-form" novalidate>
        <label><span>Your name</span><input name="name" required autocomplete="name"></label>
        <label><span>Email</span><input name="email" type="email" required autocomplete="email"></label>
        <label><span>Phone</span><input name="phone" type="tel" autocomplete="tel"></label>
        ${priv ? `
          <div class="sp-two">
            <label><span>Group size</span><input name="people" type="number" min="2" value="8" required></label>
            <label><span>Preferred date</span><input name="date" type="date"></label>
          </div>
          <label><span>Where (city or venue)</span><input name="where" required></label>
          <label><span>Tell her about it</span><textarea name="message" rows="3" placeholder="A team day, a birthday, a school class…"></textarea></label>`
        : `
          <div class="sp-two">
            <label><span>Workshop</span><select name="workshop">${options}</select></label>
            <label><span>Seats</span><input name="seats" type="number" min="1" max="${w.seats}" value="1" required></label>
          </div>`}
        <p class="sp-error" hidden></p>
        <button class="sp-btn" type="submit">${priv ? 'Send enquiry' : 'Request my seat'}</button>
        <p class="sp-fine">${esc(first(SITE.artist))} confirms by email within ${SITE.replyHours} hours${priv ? ' with dates and a price' : ', with a payment link to hold your seat'}.</p>
      </form>`;
    document.body.appendChild(dlg);
    dlg.showModal();
    const shut = () => { dlg.close(); dlg.remove(); };
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) shut(); });
    dlg.addEventListener('cancel', e => { e.preventDefault(); shut(); });
    $('form', dlg).addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, err = $('.sp-error', f);
      if (!f.checkValidity()) { err.hidden = false; err.textContent = 'Please add your name, a valid email' + (priv ? ', the group size and where.' : ' and the number of seats.'); return; }
      const data = Object.fromEntries(new FormData(f));
      const chosen = priv ? null : WORKSHOPS.find(x => x.id === data.workshop) || w;
      const who = `\nName: ${data.name}\nEmail: ${data.email}${data.phone ? '\nPhone: ' + data.phone : ''}`;
      const msg = priv
        ? `Hello ${first(SITE.artist)}, I'd like to book a private workshop for ${data.people} people in ${data.where}${data.date ? ' around ' + data.date : ''}.${data.message ? '\n' + data.message : ''}${who}`
        : `Hello ${first(SITE.artist)}, I'd like ${data.seats} seat(s) at "${chosen.title}" on ${wkd(chosen.date)} ${day(chosen.date)} ${mon(chosen.date)}, ${chosen.time}.${who}`;
      const btn = $('[type=submit]', f);
      btn.disabled = true;
      let res;
      try { res = await send(priv ? 'workshop-private' : 'workshop', { workshop: chosen ? chosen.title : 'Private workshop', date: chosen ? chosen.date : data.date, ...data }, msg); }
      catch (x) { btn.disabled = false; err.hidden = false; err.innerHTML = failNote(msg); return; }
      dlg.innerHTML = `
        <button class="sp-x" data-close aria-label="Close">✕</button>
        <p class="sp-eyebrow">Thank you, ${esc(first(data.name))}</p>
        ${res.direct ? `<h3 class="sp-title">Almost done</h3>${directNote(res.url)}` : `
        <h3 class="sp-title">${priv ? 'Enquiry sent' : 'Seat requested'}</h3>
        <p class="sp-text">${priv ? 'She’ll reply' : 'She’ll confirm your seat'} at <strong>${esc(data.email)}</strong> within ${SITE.replyHours} hours.</p>
        <a class="sp-btn sp-btn--ghost" href="${wa(msg)}" target="_blank" rel="noopener">Or message her directly</a>`}`;
    });
  }
  ws.addEventListener('click', e => { const b = e.target.closest('[data-ws]'); if (b && !b.disabled) book(b.dataset.ws); });
})();
