/* Painted placeholders.
   Until a work has a real photo (work.image), this draws a soft abstract
   painting from the work's palette. The same work always gets the same
   painting, at any size: small for grids, large only when zoomed. */
(function () {
  const cache = new Map();

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  function lum(hex) {
    const n = parseInt(hex.slice(1), 16);
    return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  }

  let grain;
  function getGrain() {
    if (grain) return grain;
    grain = document.createElement('canvas');
    grain.width = grain.height = 180;
    const g = grain.getContext('2d');
    const d = g.createImageData(180, 180);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = Math.random() * 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return grain;
  }

  const STYLES = {
    bloom:   { washes: 11, strokes: 150, dabs: 150, gestures: 2,  angle: null, len: [0.05, 0.2],  width: [0.015, 0.06] },
    horizon: { washes: 10, strokes: 170, dabs: 20,  gestures: 1,  angle: 0,    len: [0.15, 0.5],  width: [0.015, 0.07] },
    gesture: { washes: 5,  strokes: 40,  dabs: 14,  gestures: 16, angle: null, len: [0.06, 0.22], width: [0.008, 0.03] }
  };

  function render(work, longest) {
    const ratio = work.w / work.h;
    const W = Math.round(ratio >= 1 ? longest : longest * ratio);
    const H = Math.round(ratio >= 1 ? longest / ratio : longest);
    const M = Math.max(W, H);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    const r = rng(hash(work.id));
    const P = work.palette;
    const st = STYLES[work.style] || STYLES.bloom;
    const pick = () => P[1 + Math.floor(r() * (P.length - 1))];
    const dark = P.slice().sort((a, b) => lum(a) - lum(b))[0];

    x.fillStyle = P[0];
    x.fillRect(0, 0, W, H);

    // Soft layers are drawn at quarter size, then blurred ONCE when placed.
    // (Blurring every stroke separately made each painting take seconds.)
    const Q = 0.25;
    const layer = () => {
      const l = document.createElement('canvas');
      l.width = Math.ceil(W * Q); l.height = Math.ceil(H * Q);
      const g = l.getContext('2d');
      g.scale(Q, Q); g.lineCap = 'round';
      return { l, g };
    };
    const place = (L, blur) => {
      x.save();
      x.filter = `blur(${(M * blur).toFixed(1)}px)`;
      x.drawImage(L.l, 0, 0, W, H);
      x.restore();
    };

    // 1. soft colour washes
    for (let i = 0; i < st.washes; i++) {
      const cx = r() * W, cy = r() * H, rad = (0.25 + r() * 0.45) * M;
      const col = pick(), a = 0.75 * (0.35 + r() * 0.65);
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
      x.save();
      if (st.angle === 0) { x.translate(cx, cy); x.scale(2, 0.42); x.translate(-cx, -cy); }
      x.fillStyle = g; x.fillRect(-W, -H, W * 3, H * 3);
      x.restore();
    }

    // 2. brush strokes made of bristles
    x.lineCap = 'round';
    const under = layer();
    let placed = false;
    for (let i = 0; i < st.strokes; i++) {
      const x0 = (r() * 1.2 - 0.1) * W, y0 = (r() * 1.2 - 0.1) * H;
      const ang = st.angle === null ? r() * Math.PI * 2 : st.angle + (r() - 0.5) * 0.3;
      const len = (st.len[0] + r() * (st.len[1] - st.len[0])) * M;
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
      const bend = (r() - 0.5) * len * 0.5;
      const qx = (x0 + x1) / 2 + Math.cos(ang + Math.PI / 2) * bend;
      const qy = (y0 + y1) / 2 + Math.sin(ang + Math.PI / 2) * bend;
      const wRel = st.width[0] + r() * (st.width[1] - st.width[0]);
      const w = wRel * M;
      const col = r() < 0.18 ? P[0] : pick();
      const soft = i < st.strokes * 0.6;            // first 60% = soft underpainting
      const alpha = soft ? 0.35 + r() * 0.35 : 0.25 + r() * 0.45;
      const n = Math.max(4, Math.min(16, Math.round(wRel * 340)));
      const ox = Math.cos(ang + Math.PI / 2), oy = Math.sin(ang + Math.PI / 2);
      const dx = Math.cos(ang), dy = Math.sin(ang);
      if (!soft && !placed) { place(under, 0.003); placed = true; }
      const g = soft ? under.g : x;
      for (let b = 0; b < n; b++) {
        const o = (b / (n - 1) - 0.5) * w;
        const jit = (r() - 0.5) * w * 0.25, taper = 0.55 + r() * 0.45;
        const s0 = r() * len * 0.18, s1 = r() * len * 0.3;   // ragged bristle ends
        g.strokeStyle = rgba(col, alpha * (0.3 + r() * 0.7));
        g.lineWidth = (w / n) * (1.1 + r() * 1.6);
        g.beginPath();
        g.moveTo(x0 + ox * o + dx * s0, y0 + oy * o + dy * s0);
        g.quadraticCurveTo(qx + ox * (o + jit), qy + oy * (o + jit), x1 + ox * o * taper - dx * s1, y1 + oy * o * taper - dy * s1);
        g.stroke();
      }
    }
    if (!placed) place(under, 0.003);

    // 3. petals / dabs clustered around a few focal points
    const petals = layer();
    const foci = Array.from({ length: 3 + Math.floor(r() * 3) }, () => [0.15 + r() * 0.7, 0.15 + r() * 0.7]);
    for (let i = 0; i < st.dabs; i++) {
      const f = foci[Math.floor(r() * foci.length)];
      const spread = 0.28;
      const cx = (f[0] + (r() + r() + r() - 1.5) * spread) * W;
      const cy = (f[1] + (r() + r() + r() - 1.5) * spread) * H;
      const rr = (0.006 + r() * 0.022) * M;
      const soft = r() < 0.55;
      const g = soft ? petals.g : x;
      g.fillStyle = rgba(pick(), soft ? 0.5 + r() * 0.4 : 0.25 + r() * 0.4);
      g.beginPath();
      g.ellipse(cx, cy, rr * (1 + r()), rr * (0.45 + r() * 0.6), r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    place(petals, 0.002);

    // 4. calligraphic gestures
    for (let i = 0; i < st.gestures; i++) {
      let px = r() * W, py = r() * H, ang = r() * Math.PI * 2;
      const steps = 18 + Math.floor(r() * 34);
      const base = (0.002 + r() * 0.006) * M;
      x.strokeStyle = rgba(dark, 0.55 + r() * 0.4);
      for (let k = 0; k < steps; k++) {
        ang += (r() - 0.5) * 1.1;
        const L = (0.01 + r() * 0.025) * M;
        const nx = px + Math.cos(ang) * L, ny = py + Math.sin(ang) * L;
        x.lineWidth = base * (0.4 + r() * 1.6);
        x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke();
        px = nx; py = ny;
      }
    }

    // 5. a few light highlights
    for (let i = 0; i < 26; i++) {
      const x0 = r() * W, y0 = r() * H, ang = st.angle === null ? r() * 6.28 : (r() - 0.5) * 0.3;
      const len = (0.02 + r() * 0.08) * M;
      x.strokeStyle = rgba('#fbf8f2', 0.25 + r() * 0.45);
      x.lineWidth = (0.002 + r() * 0.008) * M;
      x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len); x.stroke();
    }

    // 6. canvas grain
    x.globalCompositeOperation = 'overlay';
    x.globalAlpha = 0.09;
    x.fillStyle = x.createPattern(getGrain(), 'repeat');
    x.fillRect(0, 0, W, H);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';

    return c.toDataURL('image/jpeg', 0.86);
  }

  window.Art = {
    src(work, longest) {
      if (work.image) return work.image;
      if (work.stock) {        // temporary stock landscape, cropped to the painting's proportions
        const ar = work.w / work.h, step = n => Math.max(80, Math.round(n / 40) * 40);
        const W = step(ar >= 1 ? longest : longest * ar), H = step(ar >= 1 ? longest / ar : longest);
        return `https://picsum.photos/id/${work.stock}/${W}/${H}`;
      }
      const key = work.id + '@' + longest;
      if (!cache.has(key)) cache.set(key, render(work, longest));
      return cache.get(key);
    }
  };
})();
