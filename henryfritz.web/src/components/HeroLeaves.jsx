// HeroLeaves — production React component for the henryfritz.com hero (option 13a).
// Top-down view of wet dark stone after rain: autumn leaves (maple, sycamore, oak, elm, ginkgo)
// drift on the current, casting shadows; rain rings; a cool wobbling sky reflection down the middle.
// Engine code is extracted verbatim from the approved prototype; only the React wrapper is new.
/* eslint-disable react/prop-types */
import { useEffect, useRef } from 'react';

function perlinFactory() {
    const p = new Uint8Array(512);
    const base = [];
    for (let i = 0; i < 256; i++) base.push(i);
    let s = 1337;
    for (let i = 255; i > 0; i--) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const j = s % (i + 1);
      const t = base[i]; base[i] = base[j]; base[j] = t;
    }
    for (let i = 0; i < 512; i++) p[i] = base[i & 255];
    const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a, b, t) => a + t * (b - a);
    const grad = (h, x, y) => {
      const u = (h & 1) ? -x : x, v = (h & 2) ? -y : y;
      return u + v;
    };
    return (x, y) => {
      const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
      x -= Math.floor(x); y -= Math.floor(y);
      const u = fade(x), v = fade(y);
      const A = p[X] + Y, B = p[X + 1] + Y;
      const n = lerp(
        lerp(grad(p[A], x, y), grad(p[B], x - 1, y), u),
        lerp(grad(p[A + 1], x, y - 1), grad(p[B + 1], x - 1, y - 1), u), v);
      return Math.max(0, Math.min(1, n * 0.55 + 0.5));
    };
  }

function grid(w, h, C) {
    const cols = Math.ceil(w / C), rows = Math.ceil(h / C), n = cols * rows;
    return {
      C, cols, rows, ch: new Array(n), col: new Array(n), a: new Float32Array(n), bg: null,
      clear() { this.a.fill(0); if (this.bg) this.bg.fill(null); },
      setBg(x, y, c) { const cx = Math.floor(x / C), cy = Math.floor(y / C); if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return; if (!this.bg) this.bg = new Array(n).fill(null); this.bg[cy * cols + cx] = c; },
      put(x, y, ch, col, a, force) {
        const cx = Math.floor(x / C), cy = Math.floor(y / C);
        if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return;
        const i = cy * cols + cx;
        if (!force && a <= this.a[i]) return;
        this.a[i] = a; this.ch[i] = ch; this.col[i] = col;
      },
      draw(ctx) {
        ctx.clearRect(0, 0, w, h);
        ctx.font = '600 ' + Math.round(C * 0.95) + 'px ui-monospace, Menlo, monospace';
        ctx.textBaseline = 'top';
        let last = null;
        if (this.bg) { ctx.globalAlpha = 1; for (let i = 0; i < n; i++) { const b = this.bg[i]; if (!b) continue; if (b !== last) { ctx.fillStyle = b; last = b; } ctx.fillRect((i % cols) * C, ((i / cols) | 0) * C, C + 0.5, C + 0.5); } last = null; }
        for (let i = 0; i < n; i++) {
          const a = this.a[i];
          if (a <= 0.01) continue;
          if (this.col[i] !== last) { ctx.fillStyle = this.col[i]; last = this.col[i]; }
          ctx.globalAlpha = Math.min(1, a);
          ctx.fillText(this.ch[i], (i % cols) * C, ((i / cols) | 0) * C);
        }
        ctx.globalAlpha = 1;
      }
    };
  }

const setupLeaves = opts => ({ g: g0 }) => {
    // Grid-dependent values are mutable so a resize can swap the grid without re-rolling the scene.
    let g, C, cols, rows, gx, gy;
    const dims = ng => { g = ng; C = g.C; cols = g.cols; rows = g.rows; gx = cols * 0.56; gy = rows * 0.3; };
    dims(g0);
    const noise = perlinFactory();
    const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const street = opts.mode === 'street';
    const hx = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
    const cache = {};
    const dk = (hex, fr) => { const key = hex + fr; if (cache[key]) return cache[key]; const c = hx(hex); return cache[key] = 'rgb(' + ((c[0] * (1 - fr)) | 0) + ',' + ((c[1] * (1 - fr)) | 0) + ',' + ((c[2] * (1 - fr)) | 0) + ')'; };
    const W = street
      ? { bands: ['#111215', '#16181c', '#1c1f24'], cont: '#2c3036', glow: ['#1b2028', '#232a35', '#2e3745'], gcont: '#566274', shadow: '#08090b' }
      : { bands: ['#163a4c', '#1a4558', '#1f5166'], cont: '#3f7088', rip: '#d4ecf6', shadow: '#0d2633' };
    const axisCh = a => { const d = ((a % Math.PI) + Math.PI) % Math.PI; return d < 0.39 || d > 2.75 ? '-' : d < 1.18 ? '\\' : d < 1.96 ? '|' : '/'; };
    const PAL = [
      { c: ['#6e1a13', '#b0301e', '#dc532a', '#f0873a'], vein: '#f6c070', stem: '#4a150d' },
      { c: ['#9a5212', '#d4861f', '#ecb238', '#f6d468'], vein: '#fff0b8', stem: '#6a4010' },
      { c: ['#7e2616', '#c4561f', '#e69a36', '#f2ca58'], vein: '#ffe2a0', stem: '#5a2410', radial: true }
    ];
    const maple = (u, v, R) => {
      const r = Math.hypot(u, v), th = Math.atan2(v, u), at = Math.abs(th);
      const cl = Math.abs(Math.cos(th * 2.5));
      const lobe = Math.pow(cl, 0.6) * (1 + 0.28 * Math.pow(cl, 10));
      const short = 1 - 0.38 * Math.max(0, Math.min(1, (at - 1.9) / 0.9));
      const lim = R * (0.58 + 0.38 * lobe) * short * (1 + 0.035 * Math.sin(th * 26));
      return r <= lim ? r / lim : -1;
    };
    const ginkgo = (u, v, R) => {
      const uu = u + R * 0.5, r = Math.hypot(uu, v), th = Math.atan2(v, uu);
      if (Math.abs(th) > 0.95) return -1;
      const lim = R * (Math.abs(th) < 0.09 ? 0.8 : 1) * (1 - Math.abs(th) * 0.06) * (1 + 0.03 * Math.sin(th * 30)), inner = R * 0.15;
      return r <= lim && r >= inner ? (r - inner) / (lim - inner) : -1;
    };
    const VEINS = [0, 1.257, -1.257, 2.3, -2.3];
    const clamp01 = x => Math.max(0, Math.min(1, x));
    const syc = (u, v, R) => {
      const r = Math.hypot(u, v), th = Math.atan2(v, u), at = Math.abs(th), cl = Math.abs(Math.cos(th * 1.5));
      const lim = R * (0.55 + 0.42 * Math.pow(cl, 0.7) * (1 + 0.22 * Math.pow(cl, 10))) * (1 - 0.45 * clamp01((at - 2.2) / 0.6)) * (1 + 0.035 * Math.sin(th * 26));
      return r <= lim ? r / lim : -1;
    };
    const oak = (u, v, R) => {
      const r = Math.hypot(u, v / 0.55), th = Math.atan2(v / 0.55, u);
      const lim = R * (0.86 + 0.14 * Math.cos(th * 9)) * (1 - 0.18 * Math.max(0, -Math.cos(th)));
      return r <= lim ? r / lim : -1;
    };
    const elm = (u, v, R) => {
      const L0 = -0.85 * R, L1 = R; if (u < L0 || u > L1) return -1;
      const p = (u - L0) / (L1 - L0), wv = 0.46 * R * Math.pow(Math.sin(Math.PI * Math.pow(p, 0.85)), 0.9) * (1 + 0.07 * Math.sin(u * 2.6));
      if (wv <= 0.05) return -1; const q = Math.abs(v) / wv;
      return q <= 1 ? Math.max(q, Math.abs(p - 0.5) * 1.8) : -1;
    };
    // Aspen / birch: small rounded leaf with a fine crenate edge and a short point.
    const aspen = (u, v, R) => {
      const r = Math.hypot(u, v / 0.9), th = Math.atan2(v / 0.9, u);
      const lim = R * (0.8 + 0.1 * Math.cos(th) + 0.2 * Math.pow(Math.max(0, Math.cos(th)), 12)) * (1 + 0.04 * Math.sin(th * 22));
      return r <= lim ? r / lim : -1;
    };
    // Sweetgum: a star of five narrow, pointed lobes (sharper than the maple).
    const sweetgum = (u, v, R) => {
      const r = Math.hypot(u, v), th = Math.atan2(v, u), at = Math.abs(th), cl = Math.abs(Math.cos(th * 2.5));
      const short = 1 - 0.3 * clamp01((at - 2.0) / 0.8);
      const lim = R * (0.34 + 0.64 * Math.pow(cl, 2.4)) * short * (1 + 0.03 * Math.sin(th * 30));
      return r <= lim ? r / lim : -1;
    };
    const EXTRA = {
      russet: { c: ['#4a2a18', '#7a4424', '#a8663a', '#c98e58'], vein: '#e8c49a', stem: '#2e1a0e' },
      wine: { c: ['#4a1220', '#7a1e2e', '#a8303a', '#cc5a4a'], vein: '#f0a090', stem: '#2e0a12' },
      tan: { c: ['#8a6a3e', '#b8925a', '#d8b77e', '#efd8a8'], vein: '#fff4d8', stem: '#5a4024' },
      burnt: { c: ['#7a3210', '#b4521a', '#de7a26', '#f2a24a'], vein: '#ffd49a', stem: '#4a1e08' },
      // Red maple / sumac scarlet, sweetgum burgundy, aspen gold, and a half-turned aspen (gold with an olive base).
      scarlet: { c: ['#5a0c16', '#94162a', '#c42a34', '#e2523e'], vein: '#f8b090', stem: '#3a0a0e' },
      plum: { c: ['#3e1028', '#64183a', '#8e2a48', '#b44c56'], vein: '#eaa4a8', stem: '#2a0a18' },
      lemon: { c: ['#8a6a0e', '#c49a16', '#e8c22c', '#f8de6a'], vein: '#fff6c8', stem: '#5a4408' },
      turning: { c: ['#5a5418', '#8e8424', '#c4a832', '#e8cc58'], vein: '#fbf0b0', stem: '#3e3a10' }
    };
    const variety = opts.variety || 'classic';
    const pick = a => a[(Math.random() * a.length) | 0];
    const pickW = (items, wf) => {
      const ws = items.map(wf), tot = ws.reduce((a, b) => a + b, 0);
      let r = Math.random() * tot;
      for (let i = 0; i < items.length; i++) if ((r -= ws[i]) < 0) return items[i];
      return items[items.length - 1];
    };
    const TYPES = {
      maple: { shape: maple, R: [8, 11], veins: VEINS, stem: [0.15, 1.2] },
      syc: { shape: syc, R: [8, 10], veins: [0, 2.09, -2.09], stem: [0.15, 1.2] },
      oak: { shape: oak, R: [7, 9], veins: null, stem: [0.95, 1.25] },
      elm: { shape: elm, R: [6, 8], veins: null, stem: [0.85, 1.15] },
      gk: { shape: ginkgo, R: [6.5, 8], veins: null, stem: [0.6, 1.05] },
      aspen: { shape: aspen, R: [6, 7.5], veins: null, stem: [0.68, 1.3] },
      sweet: { shape: sweetgum, R: [8, 10], veins: VEINS, stem: [0.2, 1.15] }
    };
    // 'mixed' variety: each kind has its realistic autumn palettes, and a palette's colour family
    // (red / yellow / orange / brown) is down-weighted the more of it is already floating, so a scene
    // drifts toward a varied mix without a fixed quota. Browns are damped hardest once two are out.
    const FAMILY = new Map([[PAL[0], 'red'], [EXTRA.wine, 'red'], [EXTRA.scarlet, 'red'], [EXTRA.plum, 'red'],
      [PAL[1], 'yellow'], [EXTRA.lemon, 'yellow'], [EXTRA.turning, 'yellow'],
      [PAL[2], 'orange'], [EXTRA.burnt, 'orange'], [EXTRA.russet, 'brown'], [EXTRA.tan, 'brown']]);
    const MIX = {
      maple: { w: 0.24, pals: [PAL[0], PAL[1], PAL[2], EXTRA.wine, EXTRA.burnt, EXTRA.scarlet] },
      syc: { w: 0.12, pals: [PAL[0], PAL[1], PAL[2], EXTRA.wine, EXTRA.burnt] },
      oak: { w: 0.14, pals: [EXTRA.russet, EXTRA.tan, EXTRA.burnt, EXTRA.wine] },
      elm: { w: 0.12, pals: [PAL[1], EXTRA.tan, EXTRA.burnt, EXTRA.russet, EXTRA.lemon] },
      gk: { w: 0.12, pals: [PAL[1], EXTRA.lemon] },
      aspen: { w: 0.12, pals: [EXTRA.lemon, EXTRA.lemon, PAL[1], EXTRA.turning] },
      sweet: { w: 0.14, pals: [EXTRA.scarlet, EXTRA.plum, PAL[2], EXTRA.burnt, EXTRA.wine] }
    };
    const mixedLeaf = () => {
      const kinds = {}, fams = {};
      for (const L of leaves) { kinds[L.kind] = (kinds[L.kind] || 0) + 1; const f = FAMILY.get(L.pal); fams[f] = (fams[f] || 0) + 1; }
      const famW = p => { const f = FAMILY.get(p), n = fams[f] || 0; return 1 / (1 + 1.2 * n) * (f === 'brown' && n >= 2 ? 0.3 : 1); };
      const kind = pickW(Object.keys(MIX), k => MIX[k].w / (1 + 0.6 * (kinds[k] || 0)) * Math.max(...MIX[k].pals.map(famW)));
      return { kind, pal: pickW(MIX[kind].pals, famW) };
    };
    const mk = (x, y, fall, t) => {
      let kind, pal;
      if (variety === 'classic') { kind = Math.random() < 0.2 ? 'gk' : 'maple'; pal = kind === 'gk' ? PAL[1] : pick(PAL); }
      else if (variety === 'mixed') ({ kind, pal } = mixedLeaf());
      else {
        const r = Math.random();
        kind = r < 0.32 ? 'maple' : r < 0.5 ? 'syc' : r < 0.68 ? 'oak' : r < 0.84 ? 'elm' : 'gk';
        if (kind === 'gk') pal = PAL[1];
        else if (kind === 'oak') pal = pick([EXTRA.burnt, EXTRA.tan, PAL[1]]);
        else if (kind === 'elm') pal = pick([PAL[1], EXTRA.tan, EXTRA.burnt]);
        else pal = pick([PAL[1], PAL[2], EXTRA.burnt, EXTRA.tan]);
      }
      const T = TYPES[kind];
      return {
        kind, shape: T.shape, gk: kind === 'gk', veins: T.veins, stemR: T.stem, pal, x, y, rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.06, R: T.R[0] + Math.random() * (T.R[1] - T.R[0]), ph: Math.random() * 100, fall: fall ? t : -99, landed: !fall, next: t + 6 + Math.random() * 8,
        // Physics state for rain impacts (velocity, spin, vertical bob) and water beads.
        vx: 0, vy: 0, av: 0, z: 0, zv: 0, beads: []
      };
    };
    const leaves = [];
    const spots = [[0.18, 0.22], [0.5, 0.15], [0.82, 0.3], [0.68, 0.62], [0.35, 0.5]];
    const MAXL = opts.max || 6;
    if (MAXL > 6) spots.push([0.9, 0.78], [0.08, 0.6]);
    for (const [sx, sy] of spots) leaves.push(mk(cols * sx + (Math.random() - 0.5) * 6, rows * sy + (Math.random() - 0.5) * 4, false, 0));
    const rings = [], spray = [], drops = [];
    // o: { r0 start radius, push: shove nearby leaves when the wavefront reaches them, src: leaf that made it }
    const ring = (x, y, t, sp, life, amp, o = {}) => rings.push({ x, y, t0: t, sp, life, amp, r0: o.r0 ?? 0.5, push: !!o.push, src: o.src, hit: o.push ? new Set() : null });
    // Ease-out expansion: fast at impact, slowing as the ripple spreads.
    const ringR = (r, age) => { const k = Math.min(1, age / r.life); return r.r0 + r.sp * r.life * 0.9 * (1 - (1 - k) * (1 - k)); };
    // Rain takes its colour from the water it lands in: cool slate tones, brighter inside the sky
    // reflection, so ripples read as light on the wet surface. Ripple crests (lift 4) hold roughly
    // 3.5-4:1 contrast on the darkest bands and 4.5-5.5:1 in the reflection at full strength.
    const TONE = ['#2f353d', '#3d444e', '#4c5562', '#5d6878', '#717e90', '#8795a8', '#9eadc0'];
    let glow = null; // per-cell sky-reflection strength from the water pass
    const glowAt = (x, y) => { if (!glow) return 0; const cx = Math.max(0, Math.min(cols - 1, x | 0)), cy = Math.max(0, Math.min(rows - 1, y | 0)); return glow[cy * cols + cx] || 0; };
    const tone = (x, y, lift) => street ? TONE[Math.max(0, Math.min(TONE.length - 1, Math.round(lift + glowAt(x, y) * 2.5)))] : W.rip;
    const BEAD = '#b4bfcc';
    const splash = (x, y, t, n, speed) => {
      for (let i = 0; i < n; i++) {
        const an = Math.random() * 6.283, v = speed * (0.6 + Math.random() * 0.6);
        spray.push({ x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v * 0.85, t0: t, life: 0.22 + Math.random() * 0.2 });
      }
    };
    // Rain on a leaf: no ripple at the impact. A bead of water sits on the blade, a few droplets
    // bounce off, and the leaf is pressed into the water, so it bobs and sends a soft ring out from its edge.
    const hitLeaf = (L, u, v, t) => {
      L.beads.push({ u, v, t0: t }); if (L.beads.length > 3) L.beads.shift();
      L.zv += 4;
      L.av += (u * 0.6 + v) / L.R * 0.35 * (Math.random() < 0.5 ? -1 : 1);
      ring(L.x, L.y, t + 0.08, 1.6, 2.2, 0.35, { r0: L.R * 0.7, push: true, src: L });
    };
    let nextRain = 0.5, nextFall = 8;
    const drift = (o, t, k) => { o.x += (0.2 + (noise(o.x * 0.03 + o.ph, o.y * 0.03 + t * 0.02) - 0.5) * 0.5) * k / 60; o.y += (0.08 + (noise(o.y * 0.03 + 40, o.x * 0.03 + t * 0.02 + o.ph) - 0.5) * 0.4) * k / 60; };
    const frame = t => {
      if (!glow || glow.length !== cols * rows) glow = new Float32Array(cols * rows);
      for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
        const n = noise(cx * 0.035 + t * 0.01, cy * 0.05 - t * 0.006);
        let bg = W.bands[n < 0.42 ? 0 : n < 0.6 ? 1 : 2], cont = W.cont, gl = 0;
        if (street) {
          const wob = Math.sin(t * 0.9 + cy * 0.55) * 1.6 + Math.sin(t * 0.5 + cy * 0.21) * 1.2;
          gl = Math.exp(-Math.pow((cx + wob - gx) / (cols * 0.07), 2) - Math.pow((cy - gy) / (rows * 0.42), 2));
          const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(cy % 4) * 4 + (cx % 4)] / 16;
          const gi = Math.floor((gl - 0.15) / 0.28 + (B - 0.5) * 0.9);
          if (gi >= 0) { bg = W.glow[Math.min(2, gi)]; cont = W.gcont; }
        }
        glow[cy * cols + cx] = gl;
        g.setBg(cx * C, cy * C, bg);
        const v = noise(cx * 0.05 + t * 0.02, cy * 0.07 - t * 0.012) * 7, fr = v - Math.floor(v);
        if (fr < 0.07) g.put(cx * C, cy * C, hash(cx, cy) < 0.5 ? '~' : '-', cont, 0.55 + gl * 0.3, true);
      }
      if (t > nextRain) {
        const x = Math.random() * cols, y = Math.random() * rows;
        let onLeaf = null, lu = 0, lv = 0;
        for (let k = leaves.length - 1; k >= 0 && !onLeaf; k--) { // topmost leaf first
          const L = leaves[k]; if (!L.landed) continue;
          const dx = x - L.x, dy = y - L.y, cs = Math.cos(L.rot), sn = Math.sin(L.rot), u = dx * cs + dy * sn, v = -dx * sn + dy * cs;
          if (L.shape(u, v, L.R) >= 0) { onLeaf = L; lu = u; lv = v; }
        }
        if (onLeaf) { hitLeaf(onLeaf, lu, lv, t); splash(x, y, t, 3, 5); }
        else {
          drops.push({ x, y, t0: t });
          splash(x, y, t, 4 + ((Math.random() * 3) | 0), 7);
          ring(x, y, t, 2, 2.6, 1, { push: true });
          if (street) ring(x, y, t + 0.35, 2, 2.2, 0.75);
        }
        nextRain = t + (street ? 0.5 + Math.random() * 0.9 : 1.4 + Math.random() * 2.2);
      }
      for (let k = rings.length - 1; k >= 0; k--) {
        const r = rings[k], age = t - r.t0; if (age < 0) continue; if (age > r.life) { rings.splice(k, 1); continue; }
        const rr = ringR(r, age), steps = Math.max(12, Math.ceil(rr * 7)), fade = Math.pow(1 - age / r.life, 1.3), vis = Math.pow(1 - age / r.life, 0.75), cv = r.amp * vis;
        for (let s = 0; s < steps; s++) {
          const an = s / steps * 6.283, x = r.x + Math.cos(an) * rr, y = r.y + Math.sin(an) * rr;
          // Tangent-following strokes trace a round ring; a slow wobble keeps the edge from looking stamped.
          const al = Math.min(0.9, Math.ceil(r.amp * vis * (0.85 + 0.15 * Math.sin(an * 3 + r.t0 * 7)) * 8) / 8);
          // The crest cell itself catches light: a solid water-toned fill under the stroke, so the ring
          // reads as a lit band rather than a thin outline. It steps down a tone, then drops, as the ring ages.
          if (street && cv > 0.3) g.setBg(x * C, y * C, tone(x, y, cv > 0.65 ? 1 : 0));
          g.put(x * C, y * C, axisCh(an + Math.PI / 2), tone(x, y, 4), al, true);
        }
        // When the wavefront reaches a leaf it nudges it away, harder for close, fresh rings.
        if (r.push) for (const L of leaves) {
          if (!L.landed || L === r.src || r.hit.has(L)) continue;
          const dx = L.x - r.x, dy = L.y - r.y, d = Math.hypot(dx, dy) || 1, edge = d - L.R * 0.75;
          if (rr < edge) continue;
          r.hit.add(L);
          const f = 1.5 * r.amp * fade;
          L.vx += dx / d * f; L.vy += dy / d * f;
          L.av += (Math.random() - 0.5) * 0.4 * f;
          L.zv -= 0.9 * f; // the swell lifts it briefly
        }
      }
      if (t > nextFall) { if (leaves.length < MAXL) { const e = Math.random() < 0.6; leaves.push(mk(e ? -12 : Math.random() * cols * 0.8, e ? Math.random() * rows * 0.8 : -12, false, t)); } nextFall = t + (MAXL > 6 ? 7 + Math.random() * 6 : 12 + Math.random() * 8); }
      for (let k = leaves.length - 1; k >= 0; k--) {
        const L = leaves[k];
        const p = Math.min(1, (t - L.fall) / 1.6);
        if (!L.landed && p >= 1) { L.landed = true; ring(L.x, L.y, t, 2.6, 3.6, 0.75); ring(L.x, L.y, t + 0.5, 2.6, 3.2, 0.5); }
        if (p >= 1) {
          drift(L, t, 1); L.rot += L.spin / 60; if (t > L.next) { ring(L.x, L.y, t, 1.8, 3, 0.4); L.next = t + 8 + Math.random() * 8; }
          // Impact response: water drag on the push and spin, a damped spring for the bob.
          const dt = 1 / 60, drag = Math.exp(-1.3 * dt);
          L.x += L.vx * dt; L.y += L.vy * dt; L.rot += L.av * dt;
          L.vx *= drag; L.vy *= drag; L.av *= Math.exp(-1.1 * dt);
          L.zv += (-55 * L.z - 5.5 * L.zv) * dt; L.z = Math.max(-0.8, Math.min(0.8, L.z + L.zv * dt));
        }
        else L.rot += 0.9 / 60;
        if (L.x - L.R > cols + 2 || L.y - L.R > rows + 2) { leaves.splice(k, 1); const e = Math.random() < 0.6; leaves.push(mk(e ? -12 : Math.random() * cols, e ? Math.random() * rows : -12, false, t)); continue; }
        // A pressed-down leaf (z > 0) sits closer to its shadow and looks a touch smaller.
        const sc = (p < 1 ? 1 + (1 - p) * (1 - p) * 1.4 : 1) * (1 - 0.08 * L.z), R = L.R * sc, cs = Math.cos(L.rot), sn = Math.sin(L.rot);
        const so = 1.3 * (1 - 1.2 * L.z) + (p < 1 ? (1 - p) * 4 : 0);
        for (let cy = Math.floor(L.y - L.R * 1.4 + so); cy <= L.y + L.R * 1.4 + so; cy++) for (let cx = Math.floor(L.x - L.R * 1.4 + so); cx <= L.x + L.R * 1.4 + so; cx++) {
          const dx = cx - so - L.x, dy = cy - so * 1.3 - L.y;
          if (L.shape(dx * cs + dy * sn, -dx * sn + dy * cs, L.R) >= 0) g.setBg(cx * C, cy * C, W.shadow);
        }
        const P = L.pal, a = p < 1 ? 0.4 + p * 0.6 : 1;
        for (let cy = Math.floor(L.y - R * 1.4); cy <= L.y + R * 1.4; cy++) for (let cx = Math.floor(L.x - R * 1.4); cx <= L.x + R * 1.4; cx++) {
          const dx = cx - L.x, dy = cy - L.y, u = dx * cs + dy * sn, v = -dx * sn + dy * cs, px = cx * C, py = cy * C;
          const rn = L.shape(u, v, R);
          if (rn < 0) {
            if (Math.abs(v) < 0.5 && u < -R * L.stemR[0] && u > -R * L.stemR[1]) g.put(px, py, axisCh(L.rot), P.stem, a, true);
            continue;
          }
          let base = P.radial ? 1 - rn : (u / R + 1) * 0.3 + (1 - rn) * 0.45;
          base += (noise(cx * 0.25 + L.ph, cy * 0.25) - 0.5) * 0.35 - (dx + dy) / R * 0.12;
          const band = Math.max(0, Math.min(3, Math.floor(base * 4)));
          if (rn > 0.86) { if (p >= 1) g.setBg(px, py, dk(P.c[0], 0.35)); g.put(px, py, hash(cx, cy) < 0.5 ? "'" : ',', P.c[0], a, true); continue; }
          let vein = false, vch = '';
          if (L.veins) for (const va of L.veins) { const th = Math.atan2(v, u), d = Math.abs(Math.atan2(Math.sin(th - va), Math.cos(th - va))), r = Math.hypot(u, v); if (r * Math.sin(Math.min(d, 1.5)) < 0.42 && d < 0.5 && r < R * 0.7 && r > 0.6) { vein = true; vch = ':'; break; } }
          else if (L.gk) { if (Math.abs(v) < 0.42 && u < 0 && u > -R * 0.35) { vein = true; vch = ':'; } }
          else if (rn < 0.8) { const sp = R * 0.3, m = ((u - Math.abs(v) * 0.9) % sp + sp) % sp; if ((Math.abs(v) < 0.42 && u > -R * 0.75 && u < R * 0.8) || (m < 0.45 && Math.abs(v) > 0.6 && rn < 0.7)) { vein = true; vch = ':'; } }
          if (p >= 1) g.setBg(px, py, dk(P.c[band], 0.3));
          if (vein) g.put(px, py, vch, P.vein, 0.75 * a, true);
          else g.put(px, py, band >= 2 ? '%' : '#', P.c[Math.min(3, band + 1)], 0.7 * a, true);
        }
        // Beads ride along with the leaf in its own coordinates, shrinking as they soak in.
        for (let b = L.beads.length - 1; b >= 0; b--) {
          const B = L.beads[b], age = t - B.t0;
          if (age > 5) { L.beads.splice(b, 1); continue; }
          const u = B.u * sc, v = B.v * sc, x = L.x + u * cs - v * sn, y = L.y + u * sn + v * cs;
          g.put(x * C, y * C, age < 0.12 ? '*' : age < 2.6 ? 'o' : '.', BEAD, Math.min(0.85, (5 - age) / 1.6), true);
        }
      }
      // Impact flash for drops that hit open water.
      for (let k = drops.length - 1; k >= 0; k--) {
        const d = drops[k], age = t - d.t0;
        if (age > 0.22) { drops.splice(k, 1); continue; }
        g.put(d.x * C, d.y * C, age < 0.08 ? 'o' : '.', tone(d.x, d.y, 5), age < 0.08 ? 0.9 : 0.6, true);
      }
      // Spray arcs out and falls back, drawn above the leaves.
      for (let k = spray.length - 1; k >= 0; k--) {
        const s = spray[k], age = t - s.t0;
        if (age > s.life) { spray.splice(k, 1); continue; }
        const x = s.x + s.vx * age, y = s.y + s.vy * age, f = 1 - age / s.life;
        g.put(x * C, y * C, f > 0.5 ? "'" : '.', tone(x, y, 4), 0.65 * f + 0.2, true);
      }
    };
    frame.resize = dims;
    return frame;
  };

/**
 * Props
 *  cell      grid cell size in px (prototype: 8)
 *  maxLeaves leaf cap (approved: 9)
 *  className / style passed to the <canvas>
 * The canvas fills its positioned parent. The parent handles the scroll fade (see README).
 */
export default function HeroLeaves({ cell = 8, maxLeaves = 9, className, style }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0, visible = true, frame = null, g = null, ctx = null, t = 0, w = 0, h = 0;
    const build = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const nw = canvas.clientWidth, nh = canvas.clientHeight;
      if (!nw || !nh) return false;
      if (frame && nw === w && nh === h) return false; // e.g. mobile URL bar: nothing to redo
      w = nw; h = nh;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      g = grid(w, h, cell);
      // Keep the leaves, rings and slivers where they are; only the grid changes size.
      if (frame) frame.resize(g);
      else frame = setupLeaves({ mode: 'street', variety: 'mixed', max: maxLeaves })({ g });
      return true;
    };
    const paint = () => { g.clear(); frame(t); g.draw(ctx); };
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible || !frame) return;
      t += 1 / 60;
      paint();
    };
    // ResizeObserver fires before paint, so the canvas never shows a stretched bitmap.
    const ro = new ResizeObserver(() => { if (build()) paint(); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(canvas);
    if (reduced) { // one static frame, settled a little so rain rings have started; the ResizeObserver redraws it
      if (build()) { for (let i = 0; i < 29; i++) { t += 1 / 60; g.clear(); frame(t); } t += 1 / 60; paint(); }
    } else {
      build();
      tick(); // tick waits for a successful build, so a zero-size first mount still starts
    }
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [cell, maxLeaves]);
  return <canvas ref={ref} className={className} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', ...style }} />;
}
