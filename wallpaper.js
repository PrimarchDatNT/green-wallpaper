/* Green wallpaper generator — shared by the browser preview (generator.html) and Node (render.js).
   renderWallpaper(opts, env) -> canvas
     opts: { w, h, concept: 'A'..'U', tone: 'frog'|'emerald'|'lime' (N-U only), seed, grain, ui, bright: 0..1, frog, frogStyle: 'round'|'cute'|'simple'|'flat'|'ghost', frogPos: 'br'|'bl'|'tr'|'tl'|'center', frogOpacity, frogSize }
     env:  { createCanvas(w, h), Path2D }                                                        */
(function (root) {
function renderWallpaper(opts, env) {
const W = opts.w || 2560, H = opts.h || 1440;
const CONCEPT = String(opts.concept || 'A').toUpperCase();
const SEED = opts.seed || 7;
const GRAIN = opts.grain ?? ('GHIJKLM'.includes(CONCEPT) ? 0 : 'NOPQRSTU'.includes(CONCEPT) ? 1 : 5);   // flat concepts stay clean; 1 only hides banding
const BR = Math.max(0, Math.min(1, +(opts.bright || 0)));   // 0 = default, 1 = bright variant
const S = H / 1440;                       // everything is designed at 1440p and scaled
const cv = env.createCanvas(W, H);
const ctx = cv.getContext('2d');

// ---------- palette ----------
const C = {
  void: '#030604', deep: '#07130d', forest: '#0b2a1d', moss: '#0f3b2b',
  pine: '#12543b', teal: '#0e7c6b', emerald: '#10b981', mint: '#6ee7b7',
  lime: '#b5f23d', ice: '#d9fbe9',
  g900: '#14532d', g800: '#166534', g700: '#15803d', g600: '#16a34a', g500: '#22c55e', g400: '#4ade80', spring: '#2fe07d'
};
const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const rgba = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };
const mix = (h1, h2, t, a = 1) => {
  const A = hex(h1), B = hex(h2);
  return `rgba(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')},${a})`;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

// ---------- rng / noise ----------
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rand = mulberry32(SEED);
const rr = (a, b) => a + (b - a) * rand();

function makeNoise(seed) {
  const r = mulberry32(seed), perm = [...Array(256).keys()], p = new Uint16Array(512);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const gx = new Float32Array(256), gy = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y, xi = X & 255, yi = Y & 255;
    const g = (ix, iy, dx, dy) => { const h = p[p[ix] + iy]; return gx[h] * dx + gy[h] * dy; };
    const n00 = g(xi, yi, xf, yf), n10 = g(xi + 1, yi, xf - 1, yf);
    const n01 = g(xi, yi + 1, xf, yf - 1), n11 = g(xi + 1, yi + 1, xf - 1, yf - 1);
    const u = fade(xf), v = fade(yf), a = n00 + (n10 - n00) * u, b = n01 + (n11 - n01) * u;
    return a + (b - a) * v;
  };
}

// ---------- shared layers ----------
function layer() { return env.createCanvas(W, H); }

function compositeGlow(src, passes) {          // passes: [[blurPx@1440p, alpha], ...]
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [b, a] of passes) {
    ctx.filter = b ? `blur(${b * S}px)` : 'none';
    ctx.globalAlpha = a;
    ctx.drawImage(src, 0, 0);
  }
  ctx.restore();
}

function background(fx, fy, r) {
  let g = ctx.createLinearGradient(0, 0, W * 0.35, H);
  g.addColorStop(0, '#020504'); g.addColorStop(1, '#050e09');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  g = ctx.createRadialGradient(fx, fy, 0, fx, fy, r);
  g.addColorStop(0, rgba(C.pine, 0.50));
  g.addColorStop(0.35, rgba(C.forest, 0.42));
  g.addColorStop(0.7, rgba(C.deep, 0.25));
  g.addColorStop(1, rgba(C.deep, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

function vignette() {
  const cx = W / 2, cy = H / 2;
  let g = ctx.createRadialGradient(cx, cy, H * 0.3, cx, cy, Math.hypot(W, H) * 0.62);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${0.62 * (1 - 0.45 * BR)})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // keep the top bar area calm
  g = ctx.createLinearGradient(0, 0, 0, H * 0.07);
  g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.07);
}

function grain(amount) {
  if (!amount) return;
  const img = ctx.getImageData(0, 0, W, H), d = img.data, r = mulberry32(SEED * 31 + 1);
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() + r() - 1) * amount;      // triangular dither: kills gradient banding
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

function particles(n, pick, colorFn) {
  const L = layer(), lc = L.getContext('2d');
  for (let i = 0; i < n; i++) {
    const [x, y] = pick();
    const big = rand() < 0.12, r = (big ? rr(2.2, 4.5) : rr(0.6, 1.8)) * S;
    lc.fillStyle = colorFn(rr(0.25, big ? 0.55 : 0.85));
    lc.beginPath(); lc.arc(x, y, r, 0, Math.PI * 2); lc.fill();
  }
  compositeGlow(L, [[10, 0.8], [0, 1]]);
}

// =====================================================================
// A — Aurora Ribbons: twisted silk ribbons made of hundreds of strands
// =====================================================================
function drawRibbon(L, o) {
  const steps = 320, chunk = 4;
  const spine = t => [
    o.x0 + (o.x1 - o.x0) * t,
    o.y0 + (o.y1 - o.y0) * t + o.bend * Math.sin(Math.PI * t) + o.wave * Math.sin(t * Math.PI * 2 * o.wf + o.wp)
  ];
  const sp = [], nm = [];
  for (let j = 0; j <= steps; j++) {
    const t = j / steps, a = spine(t), b = spine(Math.min(1, t + 1e-3)), c = spine(Math.max(0, t - 1e-3));
    const dx = b[0] - c[0], dy = b[1] - c[1], l = Math.hypot(dx, dy);
    sp.push(a); nm.push([-dy / l, dx / l]);
  }
  L.lineWidth = o.lw * S; L.lineCap = 'butt'; L.lineJoin = 'round';
  for (let i = 0; i < o.n; i++) {
    const k = i / (o.n - 1), ph = o.phase + k * Math.PI;
    let pts = [];
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      const env = Math.pow(Math.sin(Math.PI * t), 0.45) * (0.65 + 0.35 * Math.sin(Math.PI * 2 * t * 0.8 + o.phase * 2));
      const ang = ph + o.twist * Math.PI * 2 * t;
      const off = o.width * env * Math.sin(ang);
      pts.push([sp[j][0] + nm[j][0] * off, sp[j][1] + nm[j][1] * off, ang]);
      if (j % chunk === 0 && pts.length > 1) {
        const tm = (j - chunk / 2) / steps, depth = 0.5 + 0.5 * Math.cos(pts[pts.length >> 1][2]);
        const a = o.alpha * (0.25 + 0.75 * depth * depth) * smooth(0, 0.12, tm) * smooth(1, 0.88, tm);
        L.strokeStyle = mix(o.c0, o.c1, clamp(tm * 1.2 - 0.1 + depth * 0.25, 0, 1), a);
        L.beginPath(); L.moveTo(pts[0][0], pts[0][1]);
        for (let q = 1; q < pts.length; q++) L.lineTo(pts[q][0], pts[q][1]);
        L.stroke();
        pts = [pts[pts.length - 1]];
      }
    }
  }
}

function conceptA() {
  const cx = W / 2;
  background(cx + 0.1 * H, H * 0.5, H * 1.0);
  const L = layer(), lc = L.getContext('2d');
  lc.globalCompositeOperation = 'lighter';
  const ribbons = [
    { x0: cx - 1.2 * H, y0: H * 1.05, x1: cx + 1.25 * H, y1: H * 0.16, bend: -0.12 * H, wave: 0.06 * H, wf: 1.2, wp: 0.4,
      width: 0.14 * H, twist: 1.25, phase: 0.3, n: 140, c0: C.teal, c1: C.mint, alpha: 0.3, lw: 1.0 },
    { x0: cx - 1.25 * H, y0: H * 0.86, x1: cx + 1.2 * H, y1: H * 0.66, bend: 0.12 * H, wave: 0.05 * H, wf: 1.6, wp: 2.0,
      width: 0.075 * H, twist: 1.8, phase: 1.1, n: 90, c0: C.teal, c1: C.emerald, alpha: 0.2, lw: 0.9 },
    { x0: cx - 1.15 * H, y0: H * 0.44, x1: cx + 1.25 * H, y1: -0.06 * H, bend: -0.05 * H, wave: 0.03 * H, wf: 0.9, wp: 1.0,
      width: 0.05 * H, twist: 0.9, phase: 2.2, n: 60, c0: C.pine, c1: C.emerald, alpha: 0.14, lw: 0.8 },
  ];
  for (const o of ribbons) drawRibbon(lc, o);
  compositeGlow(L, [[70, 0.7], [18, 0.6], [0, 1]]);
  particles(90, () => {
    const t = rand(), x = cx - 1.0 * H + 2.0 * H * t;
    const y = H * (0.95 - 0.78 * t) - 0.12 * H * Math.sin(Math.PI * t) + rr(-0.22, 0.22) * H;
    return [x, y];
  }, a => rgba(rand() < 0.2 ? C.lime : C.mint, a));
  vignette();
}

// =====================================================================
// B — Geometric Frog: low-poly tree frog mascot with construction lines
// =====================================================================
function delaunay(pts) {
  const n = pts.length;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  const dm = Math.max(maxX - minX, maxY - minY) * 20, mx = (minX + maxX) / 2, my = (minY + maxY) / 2;
  const Pt = pts.concat([[mx - dm, my - dm], [mx, my + dm], [mx + dm, my - dm]]);
  const circ = (a, b, c) => {
    const [ax, ay] = Pt[a], [bx, by] = Pt[b], [cx, cy] = Pt[c];
    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    const A = ax * ax + ay * ay, B = bx * bx + by * by, Cc = cx * cx + cy * cy;
    const ux = (A * (by - cy) + B * (cy - ay) + Cc * (ay - by)) / d;
    const uy = (A * (cx - bx) + B * (ax - cx) + Cc * (bx - ax)) / d;
    return { a, b, c, x: ux, y: uy, r2: (ax - ux) ** 2 + (ay - uy) ** 2 };
  };
  let tris = [circ(n, n + 1, n + 2)];
  for (let i = 0; i < n; i++) {
    const [px, py] = Pt[i], edges = new Map(), keep = [];
    for (const t of tris) {
      if ((px - t.x) ** 2 + (py - t.y) ** 2 < t.r2) {
        for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
          const k = u < v ? u + ',' + v : v + ',' + u;
          edges.set(k, edges.has(k) ? null : [u, v]);
        }
      } else keep.push(t);
    }
    for (const e of edges.values()) if (e) keep.push(circ(e[0], e[1], i));
    tris = keep;
  }
  return tris.filter(t => t.a < n && t.b < n && t.c < n);
}

// Low-poly tree frog. style 'neon' = glowing green (concept B), 'ghost' = faint white line-art overlay.
function drawFrog(cx, cy, R, style = 'neon', opacity = 1) {
  const ghost = style === 'ghost', WH = '#f2fff7';
  const X = x => cx + x * R, Y = y => cy + y * R;

  // silhouette = union of ellipses (unit space, y down)
  const E = (x, y, rx, ry, r = 0) => ({ x, y, rx, ry, r });
  const shapes = [
    E(0, -0.10, 0.60, 0.34),                     // head
    E(-0.40, -0.38, 0.20, 0.20), E(0.40, -0.38, 0.20, 0.20),   // eyes
    E(0, 0.28, 0.50, 0.42),                      // body
    E(-0.55, 0.47, 0.31, 0.20, 0.45), E(0.55, 0.47, 0.31, 0.20, -0.45), // haunches
    E(-0.31, 0.52, 0.085, 0.25, -0.12), E(0.31, 0.52, 0.085, 0.25, 0.12),  // arms
    E(-0.82, 0.70, 0.22, 0.06, -0.12), E(0.82, 0.70, 0.22, 0.06, 0.12),  // back feet
  ];
  const inE = (e, x, y, s = 1) => {
    const dx = x - e.x, dy = y - e.y, c = Math.cos(e.r), sn = Math.sin(e.r);
    const u = (dx * c + dy * sn) / (e.rx * s), v = (-dx * sn + dy * c) / (e.ry * s);
    return u * u + v * v <= 1;
  };
  const inU = (x, y, s = 1) => shapes.some(e => inE(e, x, y, s));

  const pts = [], dmin = 0.072, bsp = 0.05;
  const far = (x, y, d) => pts.every(([px, py]) => (px - x) ** 2 + (py - y) ** 2 > d * d);
  for (const e of shapes) {
    const per = Math.PI * (3 * (e.rx + e.ry) - Math.sqrt((3 * e.rx + e.ry) * (e.rx + 3 * e.ry)));
    const m = Math.ceil(per / bsp), c = Math.cos(e.r), sn = Math.sin(e.r);
    for (let i = 0; i < m; i++) {
      const th = i / m * Math.PI * 2, lx = e.rx * Math.cos(th), ly = e.ry * Math.sin(th);
      const x = e.x + lx * c - ly * sn, y = e.y + lx * sn + ly * c;
      if (shapes.some(o => o !== e && inE(o, x, y, 0.985))) continue;
      if (far(x, y, bsp * 0.6)) pts.push([x, y]);
    }
  }
  for (let t = 0; t < 30000; t++) {
    const x = rr(-1.1, 1.1), y = rr(-0.62, 0.8);
    if (inU(x, y, 0.97) && far(x, y, dmin)) pts.push([x, y]);
  }
  // eye outlines are perfect circles -> cocircular points break Bowyer-Watson; jitter slightly
  for (const q of pts) { q[0] += rr(-0.0015, 0.0015); q[1] += rr(-0.0015, 0.0015); }
  const tris = delaunay(pts).filter(t => {
    const A = pts[t.a], B = pts[t.b], Cc = pts[t.c];
    const mids = [[(A[0] + B[0] + Cc[0]) / 3, (A[1] + B[1] + Cc[1]) / 3],
      [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], [(B[0] + Cc[0]) / 2, (B[1] + Cc[1]) / 2], [(A[0] + Cc[0]) / 2, (A[1] + Cc[1]) / 2]];
    return mids.every(([x, y]) => inU(x, y, 1.03));
  });
  if (env.debug) env.debug({ tris, pts, shapes });

  // facets (shaded by a light from the upper left)
  const F = layer(), fc = F.getContext('2d');
  for (const t of tris) {
    const A = pts[t.a], B = pts[t.b], Cc = pts[t.c];
    const gx = (A[0] + B[0] + Cc[0]) / 3, gy = (A[1] + B[1] + Cc[1]) / 3;
    const lit = clamp(1 - Math.hypot(gx + 0.2, gy + 0.3) / 1.6, 0, 1);
    const sh = clamp(lit + rr(-0.1, 0.1), 0, 1);
    fc.fillStyle = ghost ? rgba(WH, 0.025 + 0.09 * sh * sh) : mix(C.forest, C.emerald, sh, 0.08 + 0.22 * sh * sh);
    fc.beginPath(); fc.moveTo(X(A[0]), Y(A[1])); fc.lineTo(X(B[0]), Y(B[1])); fc.lineTo(X(Cc[0]), Y(Cc[1])); fc.closePath(); fc.fill();
  }

  // lines: unique mesh edges (outline brighter), construction ellipses, vertices, face details
  const L = layer(), lc = L.getContext('2d');
  lc.lineCap = 'round';
  const em = new Map();
  for (const t of tris) for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
    const k = u < v ? u + ',' + v : v + ',' + u; em.set(k, (em.get(k) || 0) + 1);
  }
  for (const [k, cnt] of em) {
    const [u, v] = k.split(',').map(Number), A = pts[u], B = pts[v], outer = cnt === 1;
    lc.strokeStyle = ghost ? rgba(WH, outer ? 0.7 : 0.16) : rgba(C.mint, outer ? 0.85 : 0.22);
    lc.lineWidth = (outer ? 1.8 : 1.0) * S;
    lc.beginPath(); lc.moveTo(X(A[0]), Y(A[1])); lc.lineTo(X(B[0]), Y(B[1])); lc.stroke();
  }
  lc.lineWidth = 1 * S;
  for (const e of shapes) {
    lc.strokeStyle = ghost ? rgba(WH, 0.08) : rgba(C.emerald, 0.22);
    lc.beginPath(); lc.ellipse(X(e.x), Y(e.y), e.rx * R, e.ry * R, e.r, 0, Math.PI * 2); lc.stroke();
  }
  for (const [x, y] of pts) {
    const big = rand() < 0.07;
    lc.fillStyle = ghost ? rgba(WH, big ? 0.8 : 0.35) : (big ? rgba(C.lime, 0.9) : rgba(C.ice, 0.55));
    lc.beginPath(); lc.arc(X(x), Y(y), (big ? 2.4 : 1.3) * S, 0, Math.PI * 2); lc.fill();
  }
  lc.strokeStyle = ghost ? rgba(WH, 0.6) : rgba(C.mint, 0.75); lc.lineWidth = 2 * S;
  lc.beginPath(); lc.moveTo(X(-0.46), Y(0.0)); lc.quadraticCurveTo(X(0), Y(0.13), X(0.46), Y(0.0)); lc.stroke();
  lc.fillStyle = ghost ? rgba(WH, 0.7) : rgba(C.ice, 0.8);
  [[-0.07, -0.13], [0.07, -0.13]].forEach(([x, y]) => { lc.beginPath(); lc.arc(X(x), Y(y), 2.6 * S, 0, Math.PI * 2); lc.fill(); });
  const toes = (wx, wy, tips) => tips.forEach(([tx, ty]) => {
    lc.strokeStyle = ghost ? rgba(WH, 0.5) : rgba(C.mint, 0.8); lc.lineWidth = 2 * S;
    lc.beginPath(); lc.moveTo(X(wx), Y(wy)); lc.lineTo(X(tx), Y(ty)); lc.stroke();
    lc.fillStyle = ghost ? rgba(WH, 0.5) : rgba(C.lime, 0.9);
    lc.beginPath(); lc.arc(X(tx), Y(ty), 0.03 * R, 0, Math.PI * 2); lc.fill();
  });
  for (const s of [-1, 1]) {
    toes(s * 0.31, 0.74, [[s * 0.15, 0.82], [s * 0.25, 0.87], [s * 0.37, 0.87], [s * 0.46, 0.81]]);
    toes(s * 0.92, 0.70, [[s * 1.06, 0.62], [s * 1.10, 0.70], [s * 1.06, 0.78]]);
  }

  // eyes: clear the mesh under them first, then draw
  const eyeAt = s => [X(s * 0.40), Y(-0.38), 0.186 * R];
  for (const c2 of [fc, lc]) {
    c2.save(); c2.globalCompositeOperation = 'destination-out';
    for (const s of [-1, 1]) { const [ex, ey, er] = eyeAt(s); c2.beginPath(); c2.arc(ex, ey, er * 1.08, 0, Math.PI * 2); c2.fill(); }
    c2.restore();
  }
  const EY = layer(), ec = EY.getContext('2d');
  for (const s of [-1, 1]) {
    const [ex, ey, er] = eyeAt(s);
    if (ghost) {
      const g = ec.createRadialGradient(ex - er * 0.3, ey - er * 0.3, er * 0.1, ex, ey, er);
      g.addColorStop(0, rgba(WH, 0.32)); g.addColorStop(1, rgba(WH, 0.08));
      ec.fillStyle = g; ec.beginPath(); ec.arc(ex, ey, er, 0, Math.PI * 2); ec.fill();
      ec.fillStyle = 'rgba(2,10,6,0.35)'; ec.beginPath(); ec.ellipse(ex, ey, er * 0.2, er * 0.72, 0, 0, Math.PI * 2); ec.fill();
      ec.strokeStyle = rgba(WH, 0.55); ec.lineWidth = 1.4 * S; ec.stroke();
      ec.fillStyle = rgba(WH, 0.9); ec.beginPath(); ec.arc(ex - er * 0.42, ey - er * 0.42, er * 0.12, 0, Math.PI * 2); ec.fill();
      ec.strokeStyle = rgba(WH, 0.8); ec.lineWidth = 2 * S;
      ec.beginPath(); ec.arc(ex, ey, er * 1.08, 0, Math.PI * 2); ec.stroke();
    } else {
      ec.fillStyle = '#04110b'; ec.beginPath(); ec.arc(ex, ey, er * 1.08, 0, Math.PI * 2); ec.fill();
      const g = ec.createRadialGradient(ex - er * 0.25, ey - er * 0.25, er * 0.1, ex, ey, er);
      g.addColorStop(0, C.lime); g.addColorStop(0.6, C.emerald); g.addColorStop(1, '#0a4a33');
      ec.fillStyle = g; ec.beginPath(); ec.arc(ex, ey, er, 0, Math.PI * 2); ec.fill();
      ec.fillStyle = '#020604'; ec.beginPath(); ec.ellipse(ex, ey, er * 0.2, er * 0.72, 0, 0, Math.PI * 2); ec.fill();
      ec.fillStyle = rgba(C.ice, 0.95); ec.beginPath(); ec.arc(ex - er * 0.42, ey - er * 0.42, er * 0.12, 0, Math.PI * 2); ec.fill();
      ec.strokeStyle = rgba(C.mint, 0.9); ec.lineWidth = 2 * S;
      ec.beginPath(); ec.arc(ex, ey, er * 1.08, 0, Math.PI * 2); ec.stroke();
    }
  }

  if (ghost) {
    ctx.save(); ctx.globalAlpha = opacity;
    ctx.drawImage(F, 0, 0); ctx.drawImage(L, 0, 0); ctx.drawImage(EY, 0, 0);
    ctx.restore();
    compositeGlow(L, [[16, 0.3 * opacity]]);
    compositeGlow(EY, [[20, 0.25 * opacity]]);
  } else {
    ctx.drawImage(F, 0, 0);
    compositeGlow(L, [[24, 0.55], [6, 0.6], [0, 1]]);
    ctx.drawImage(EY, 0, 0);
    compositeGlow(EY, [[30, 0.35]]);
  }
}

// Flat frog: one translucent white silhouette, parts separated by thin cut-out gaps,
// face details (eye rings, pupils, mouth, nostrils) punched out so the background shows through.
// Simple frog: a single translucent silhouette; only the two pupils and the smile are punched out.
// Cute frog: chibi proportions, one smooth "metaball" silhouette (parts melt together with soft
// fillets), two-tone belly, big pupils with a catch-light, blush cheeks and a small smile.
// Round frog: head and body are one round "mochi" shape; eye bumps and two little feet melt into it.
// Face = two punched-out pupils (with a catch-light) and a small smile. Nothing else.
function drawRoundFrog(cx, cy, R, opacity = 0.4) {
  const X = x => cx + x * R, Y = y => cy + y * R, WH = [242, 255, 247];
  const ell = (c, x, y, rx, ry, r = 0) => { c.beginPath(); c.ellipse(X(x), Y(y), rx * R, ry * R, r, 0, Math.PI * 2); };
  const A = layer(), a = A.getContext('2d');
  a.fillStyle = '#fff';
  for (const s of [
    [0, 0.08, 0.68, 0.48],                                 // head + body as one round shape
    [-0.36, -0.42, 0.22, 0.22], [0.36, -0.42, 0.22, 0.22], // eye bumps
    [-0.30, 0.56, 0.17, 0.08], [0.30, 0.56, 0.17, 0.08],   // little feet
  ]) { ell(a, ...s); a.fill(); }

  // metaball smoothing: blur the union, then threshold its alpha with a ~1.5px anti-aliased edge
  const B = layer(), b = B.getContext('2d');
  b.filter = `blur(${0.035 * R}px)`; b.drawImage(A, 0, 0); b.filter = 'none';
  const x0 = Math.max(0, Math.floor(X(-1.0))), y0 = Math.max(0, Math.floor(Y(-0.9)));
  const w = Math.min(W - x0, Math.ceil(2.0 * R)), h = Math.min(H - y0, Math.ceil(1.8 * R));
  const img = b.getImageData(x0, y0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const t = smooth(0.47, 0.53, d[i + 3] / 255);
    d[i] = WH[0]; d[i + 1] = WH[1]; d[i + 2] = WH[2]; d[i + 3] = Math.round(t * 255);
  }
  const F = layer(), f = F.getContext('2d');
  f.putImageData(img, x0, y0);

  f.save(); f.globalCompositeOperation = 'destination-out';
  for (const s of [-1, 1]) { ell(f, s * 0.36, -0.41, 0.105, 0.105); f.fill(); }      // pupils
  f.lineWidth = 0.045 * R; f.lineCap = 'round';
  f.beginPath(); f.moveTo(X(-0.17), Y(-0.07)); f.quadraticCurveTo(X(0), Y(0.04), X(0.17), Y(-0.07)); f.stroke();
  f.restore();
  f.fillStyle = `rgb(${WH})`;
  for (const s of [-1, 1]) { ell(f, s * 0.36 + 0.035, -0.45, 0.034, 0.034); f.fill(); } // catch-lights

  ctx.save(); ctx.globalAlpha = opacity; ctx.drawImage(F, 0, 0); ctx.restore();
}

function drawCuteFrog(cx, cy, R, opacity = 0.4) {
  const X = x => cx + x * R, Y = y => cy + y * R, WH = [242, 255, 247];
  const ell = (c, x, y, rx, ry, r = 0) => { c.beginPath(); c.ellipse(X(x), Y(y), rx * R, ry * R, r, 0, Math.PI * 2); };
  const A = layer(), a = A.getContext('2d');
  a.fillStyle = '#fff';
  for (const s of [
    [0, -0.14, 0.64, 0.38],                               // head
    [-0.38, -0.46, 0.24, 0.24], [0.38, -0.46, 0.24, 0.24], // eye bumps
    [0, 0.28, 0.44, 0.38],                                // body
    [-0.48, 0.50, 0.26, 0.21, -0.35], [0.48, 0.50, 0.26, 0.21, 0.35], // thighs
    [-0.16, 0.70, 0.12, 0.07], [0.16, 0.70, 0.12, 0.07],   // front feet
    [-0.76, 0.69, 0.15, 0.065], [0.76, 0.69, 0.15, 0.065], // back feet
  ]) { ell(a, ...s); a.fill(); }

  // metaball smoothing: blur the union, then threshold its alpha with a ~1.5px anti-aliased edge
  const B = layer(), b = B.getContext('2d');
  b.filter = `blur(${0.028 * R}px)`; b.drawImage(A, 0, 0); b.filter = 'none';
  const x0 = Math.max(0, Math.floor(X(-1.2))), y0 = Math.max(0, Math.floor(Y(-1.0)));
  const w = Math.min(W - x0, Math.ceil(2.4 * R)), h = Math.min(H - y0, Math.ceil(2.1 * R));
  const img = b.getImageData(x0, y0, w, h), d = img.data, BASE = 0.72;
  for (let i = 0; i < d.length; i += 4) {
    const t = smooth(0.47, 0.53, d[i + 3] / 255);
    d[i] = WH[0]; d[i + 1] = WH[1]; d[i + 2] = WH[2]; d[i + 3] = Math.round(t * BASE * 255);
  }
  const F = layer(), f = F.getContext('2d');
  f.putImageData(img, x0, y0);

  f.fillStyle = `rgb(${WH})`;  ell(f, 0, 0.32, 0.26, 0.22); f.fill();               // lighter belly
  f.save(); f.globalCompositeOperation = 'destination-out';
  for (const s of [-1, 1]) { ell(f, s * 0.38, -0.45, 0.115, 0.115); f.fill(); }     // pupils
  f.lineWidth = 0.042 * R; f.lineCap = 'round';
  f.beginPath(); f.moveTo(X(-0.2), Y(-0.03)); f.quadraticCurveTo(X(0), Y(0.09), X(0.2), Y(-0.03)); f.stroke();
  // thin cut lines that define the thighs and front feet (flat-illustration style)
  f.lineWidth = 0.028 * R;
  for (const s of [-1, 1]) {
    const k = Math.PI / 180, thigh = [s * 0.48, 0.50, 0.26, 0.21, s * 0.35];
    const [a0, a1] = s < 0 ? [-120 * k, 25 * k] : [155 * k, 300 * k];
    f.beginPath(); f.ellipse(X(thigh[0]), Y(thigh[1]), thigh[2] * R, thigh[3] * R, thigh[4], a0, a1); f.stroke();
    f.beginPath(); f.ellipse(X(s * 0.16), Y(0.70), 0.12 * R, 0.07 * R, 0, -165 * k, -15 * k); f.stroke();
    for (const t of [-0.04, 0.04]) {                                                  // two toe notches
      f.beginPath(); f.moveTo(X(s * 0.16 + t), Y(0.72)); f.lineTo(X(s * 0.16 + t), Y(0.77)); f.stroke();
    }
  }
  f.restore();
  f.fillStyle = `rgb(${WH})`;
  for (const s of [-1, 1]) { ell(f, s * 0.38 + 0.04, -0.495, 0.037, 0.037); f.fill(); } // catch-lights

  ctx.save(); ctx.globalAlpha = Math.min(1, opacity / BASE); ctx.drawImage(F, 0, 0);
  // blush goes straight onto the canvas, stronger than the body: faint pink over green turns grey
  ctx.globalAlpha = Math.min(1, opacity * 1.8); ctx.fillStyle = '#ff9fb8';
  for (const s of [-1, 1]) { ell(ctx, s * 0.43, -0.02, 0.095, 0.058); ctx.fill(); }
  ctx.restore();
}

function drawSimpleFrog(cx, cy, R, opacity = 0.4) {
  const X = x => cx + x * R, Y = y => cy + y * R;
  const Lr = layer(), c = Lr.getContext('2d');
  const ell = (x, y, rx, ry, r = 0) => { c.beginPath(); c.ellipse(X(x), Y(y), rx * R, ry * R, r, 0, Math.PI * 2); };
  c.fillStyle = '#f2fff7';
  for (const s of [
    [0, -0.08, 0.62, 0.36], [-0.38, -0.36, 0.2, 0.2], [0.38, -0.36, 0.2, 0.2],        // head + eye bumps
    [0, 0.30, 0.54, 0.42],                                                            // body
    [-0.52, 0.52, 0.28, 0.18, 0.4], [0.52, 0.52, 0.28, 0.18, -0.4],                   // thighs
    [-0.3, 0.74, 0.16, 0.06], [0.3, 0.74, 0.16, 0.06],                                // feet
  ]) { ell(...s); c.fill(); }
  c.save(); c.globalCompositeOperation = 'destination-out';
  for (const s of [-1, 1]) { ell(s * 0.38, -0.35, 0.075, 0.075); c.fill(); }
  c.lineWidth = 0.035 * R; c.lineCap = 'round';
  c.beginPath(); c.moveTo(X(-0.3), Y(0.02)); c.quadraticCurveTo(X(0), Y(0.14), X(0.3), Y(0.02)); c.stroke();
  c.restore();
  ctx.save(); ctx.globalAlpha = opacity; ctx.drawImage(Lr, 0, 0); ctx.restore();
}

function drawFlatFrog(cx, cy, R, opacity = 0.4) {
  const X = x => cx + x * R, Y = y => cy + y * R, WH = '#f2fff7';
  const Lr = layer(), c = Lr.getContext('2d');
  c.lineCap = 'round';
  const gap = 0.022 * R;
  const ell = (x, y, rx, ry, r = 0) => { c.beginPath(); c.ellipse(X(x), Y(y), rx * R, ry * R, r, 0, Math.PI * 2); };
  const fill = shapes => { c.fillStyle = WH; for (const s of shapes) { ell(...s); c.fill(); } };
  const cut = fn => { c.save(); c.globalCompositeOperation = 'destination-out'; fn(); c.restore(); };
  const separate = shapes => cut(() => { c.lineWidth = gap * 2; for (const s of shapes) { ell(...s); c.stroke(); } });
  const part = shapes => { separate(shapes); fill(shapes); };   // cut a gap around, then fill on top

  for (const s of [-1, 1]) {
    // back foot + toes, then the folded thigh over it
    part([[s * 0.77, 0.70, 0.21, 0.058, s * 0.12], [s * 0.97, 0.655, 0.045, 0.045], [s * 1.00, 0.735, 0.045, 0.045]]);
  }
  part([[-0.55, 0.47, 0.31, 0.20, 0.45], [0.55, 0.47, 0.31, 0.20, -0.45]]);
  // head, eye bumps, body
  part([[0, -0.10, 0.60, 0.34], [-0.40, -0.38, 0.20, 0.20], [0.40, -0.38, 0.20, 0.20], [0, 0.28, 0.50, 0.42]]);
  for (const s of [-1, 1]) {
    // arm + three round finger pads
    part([[s * 0.31, 0.52, 0.085, 0.25, s * 0.12], [s * 0.20, 0.80, 0.05, 0.05], [s * 0.31, 0.835, 0.05, 0.05], [s * 0.42, 0.80, 0.05, 0.05]]);
  }
  // face
  cut(() => {
    for (const s of [-1, 1]) {
      const ex = s * 0.40, ey = -0.38;
      c.lineWidth = 0.02 * R; ell(ex, ey, 0.14, 0.14); c.stroke();          // iris ring
      ell(ex + s * 0.015, ey + 0.01, 0.075, 0.085); c.fill();                 // pupil
      ell(s * 0.07, -0.13, 0.018, 0.018); c.fill();                           // nostril
    }
    c.lineWidth = 0.026 * R;
    c.beginPath(); c.moveTo(X(-0.40), Y(0.0)); c.quadraticCurveTo(X(0), Y(0.12), X(0.40), Y(0.0)); c.stroke();
  });
  c.fillStyle = WH;
  for (const s of [-1, 1]) { ell(s * 0.40 - 0.025, -0.405, 0.024, 0.024); c.fill(); }  // catch-lights

  ctx.save(); ctx.globalAlpha = opacity; ctx.drawImage(Lr, 0, 0); ctx.restore();
}

function conceptB() {
  const cx = W / 2, cy = H * 0.55, R = H * 0.30;
  background(cx, cy - 0.05 * H, H * 0.95);
  // halo rings + star field
  const halo = layer(), hc = halo.getContext('2d');
  [[0.95, 0.10], [1.22, 0.07], [1.6, 0.045]].forEach(([r, a], i) => {
    hc.strokeStyle = rgba(i ? C.emerald : C.mint, a); hc.lineWidth = 1.2 * S;
    hc.beginPath(); hc.arc(cx, cy + 0.05 * R, r * R * 1.25, 0, Math.PI * 2); hc.stroke();
  });
  compositeGlow(halo, [[14, 0.6], [0, 1]]);
  particles(140, () => [rr(0, W), rr(0, H)], a => rgba(rand() < 0.25 ? C.lime : C.mint, a * 0.6));
  drawFrog(cx, cy, R, 'neon');
  vignette();
}

// =====================================================================
// C — Topo Leaf: topographic contours wrapped around a leaf "island"
// =====================================================================
function conceptC() {
  const cx = W / 2, cy = H * 0.52;
  background(cx, cy, H * 0.95);
  const ang = -0.6, da = [Math.cos(ang), Math.sin(ang)], db = [-Math.sin(ang), Math.cos(ang)];
  const Lh = 0.44 * H, w = 0.16 * H, e = (Lh * Lh / w - w) / 2, Rc = (Lh * Lh / w + w) / 2;
  const bendK = 0.08 * Lh, taperK = 0.22;
  const N = makeNoise(SEED);
  const fbm = (x, y) => { let s = 0, a = 0.5, f = 1; for (let o = 0; o < 4; o++) { s += a * N(x * f + o * 17.3, y * f - o * 9.1); f *= 2.03; a *= 0.5; } return s; };

  const leafF = (px, py) => {
    const qx = px - cx, qy = py - cy, a = qx * da[0] + qy * da[1];
    let b = qx * db[0] + qy * db[1];
    const an = clamp(a / Lh, -1.6, 1.6);
    b = (b + bendK * (1 - an * an)) * (1 + taperK * an);
    return Math.max(Math.hypot(a, b - e) - Rc, Math.hypot(a, b + e) - Rc);
  };
  const field = (px, py) => {
    const f = leafF(px, py);
    const amp = H * (0.006 + 0.12 * smooth(0, 0.5 * H, f));
    return f + amp * fbm(px / (0.42 * H), py / (0.42 * H));
  };

  const step = Math.max(2, Math.round(3 * S)), gw = Math.ceil(W / step) + 1, gh = Math.ceil(H / step) + 1;
  const Fv = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) Fv[j * gw + i] = field(i * step, j * step);

  const sp = 0.021 * H, paths = new Map();
  const getP = k => { let p = paths.get(k); if (!p) { p = new env.Path2D(); paths.set(k, p); } return p; };
  for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
    const v0 = Fv[j * gw + i], v1 = Fv[j * gw + i + 1], v2 = Fv[(j + 1) * gw + i + 1], v3 = Fv[(j + 1) * gw + i];
    const lo = Math.min(v0, v1, v2, v3), hi = Math.max(v0, v1, v2, v3);
    const x0 = i * step, y0 = j * step;
    for (let k = Math.ceil(lo / sp); k * sp <= hi; k++) {
      const t = k * sp, q = [];
      if ((v0 < t) !== (v1 < t)) q.push([x0 + step * (t - v0) / (v1 - v0), y0]);
      if ((v1 < t) !== (v2 < t)) q.push([x0 + step, y0 + step * (t - v1) / (v2 - v1)]);
      if ((v3 < t) !== (v2 < t)) q.push([x0 + step * (t - v3) / (v2 - v3), y0 + step]);
      if ((v0 < t) !== (v3 < t)) q.push([x0, y0 + step * (t - v0) / (v3 - v0)]);
      if (q.length < 2) continue;
      const p = getP(k);
      p.moveTo(q[0][0], q[0][1]); p.lineTo(q[1][0], q[1][1]);
      if (q.length === 4) { p.moveTo(q[2][0], q[2][1]); p.lineTo(q[3][0], q[3][1]); }
    }
  }

  const L = layer(), lc = L.getContext('2d');
  lc.lineCap = 'round'; lc.lineJoin = 'round';
  const kIn = Math.floor(-w / sp);
  for (const [k, p] of paths) {
    if (k < 0) {
      const t = k / kIn;                          // 0 at the edge → 1 at the midrib
      lc.strokeStyle = mix(C.emerald, C.lime, t * 0.8, 0.5 + 0.2 * t); lc.lineWidth = 1.2 * S;
    } else if (k === 0) {
      lc.strokeStyle = mix(C.mint, C.ice, 0.3, 0.95); lc.lineWidth = 2.4 * S;
    } else {
      const idx = k % 5 === 0, a = (0.40 * Math.exp(-k / 13) + 0.05) * (idx ? 1.7 : 1);
      lc.strokeStyle = mix(C.emerald, C.teal, clamp(k / 30, 0, 1), clamp(a, 0, 0.8)); lc.lineWidth = (idx ? 1.6 : 1.0) * S;
    }
    lc.stroke(p);
  }

  // midrib, petiole and veins
  const toWorld = (a, bs) => {
    const an = clamp(a / Lh, -1.6, 1.6), b = bs / (1 + taperK * an) - bendK * (1 - an * an);
    return [cx + a * da[0] + b * db[0], cy + a * da[1] + b * db[1]];
  };
  lc.strokeStyle = rgba(C.lime, 0.85); lc.lineWidth = 2.2 * S;
  lc.beginPath();
  for (let i = 0; i <= 100; i++) { const a = -1.22 * Lh + 2.17 * Lh * i / 100, [x, y] = toWorld(a, 0); i ? lc.lineTo(x, y) : lc.moveTo(x, y); }
  lc.stroke();
  const wa = a => Math.sqrt(Math.max(0, Rc * Rc - a * a)) - e;
  lc.strokeStyle = rgba(C.mint, 0.3); lc.lineWidth = 1.3 * S;
  for (let i = 1; i <= 6; i++) {
    const a0 = -0.8 * Lh + i * (1.45 * Lh / 7), a1 = a0 + 0.36 * Lh;
    if (a1 > 0.92 * Lh) continue;
    for (const s of [-1, 1]) {
      const [x0, y0] = toWorld(a0, 0), [xc, yc] = toWorld(a0 + 0.08 * Lh, s * 0.4 * wa(a1)), [x1, y1] = toWorld(a1, s * 0.82 * wa(a1));
      lc.beginPath(); lc.moveTo(x0, y0); lc.quadraticCurveTo(xc, yc, x1, y1); lc.stroke();
    }
  }
  compositeGlow(L, [[45, 0.45], [10, 0.55], [0, 1]]);
  vignette();
}

// ---------- mock desktop UI for readability checks ----------
function mockUI() {
  const bh = 32 * S;
  ctx.fillStyle = 'rgba(0,0,0,0.92)'; ctx.fillRect(0, 0, W, bh);
  ctx.fillStyle = '#f2f2f2'; ctx.font = `600 ${14 * S}px Ubuntu, "Helvetica Neue", sans-serif`;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText('Mon Nov 9  11:24', W / 2, bh / 2);
  ctx.textAlign = 'left'; ctx.fillText('Activities', 16 * S, bh / 2);
  const dw = 64 * S;
  ctx.fillStyle = 'rgba(20,20,20,0.55)'; ctx.fillRect(0, bh, dw, H - bh);
  const cols = ['#e95420', '#3d8fd1', '#f6c344', '#7a7a7a', '#2bb673', '#c23b5a', '#4a4a4a'];
  cols.forEach((c, i) => {
    ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(10 * S, bh + 12 * S + i * 58 * S, 44 * S, 44 * S, 10 * S); ctx.fill();
  });
}

// =====================================================================
// D — Fluid Folds: stacked wave layers, soft shadows and lit edges
// =====================================================================
function conceptD() {
  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mix('#020504', C.g900, 0.3 * BR)); g.addColorStop(1, mix('#03100a', C.g800, 0.35 * BR));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const lx = W / 2 + 0.55 * H, ly = H * 0.12;
  g = ctx.createRadialGradient(lx, ly, 0, lx, ly, H * 1.2);
  g.addColorStop(0, rgba(C.g700, 0.6 + 0.3 * BR)); g.addColorStop(0.45, rgba(C.g900, 0.35 + 0.25 * BR)); g.addColorStop(1, rgba(C.deep, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  const layers = [
    { base: 0.24, slope: -0.30, amp: [0.07, 0.03], fr: [0.9, 2.1], ph: [0.3, 1.2], top: C.g900, hi: C.g500 },
    { base: 0.40, slope: -0.27, amp: [0.09, 0.03], fr: [0.7, 1.9], ph: [2.0, 0.4], top: C.g800, hi: C.g400 },
    { base: 0.56, slope: -0.22, amp: [0.08, 0.035], fr: [1.1, 2.4], ph: [4.1, 2.2], top: C.g700, hi: C.lime },
    { base: 0.71, slope: -0.17, amp: [0.07, 0.03], fr: [0.8, 2.0], ph: [1.4, 3.3], top: C.g800, hi: C.spring },
    { base: 0.86, slope: -0.11, amp: [0.05, 0.02], fr: [1.0, 2.6], ph: [3.0, 0.9], top: C.g900, hi: C.g400 },
  ];
  const stepX = Math.max(4, 6 * S);
  for (const Ly of layers) {
    const yAt = x => { const u = (x - W / 2) / H;
      return H * (Ly.base + Ly.slope * u + Ly.amp[0] * Math.sin(Ly.fr[0] * u * Math.PI + Ly.ph[0]) + Ly.amp[1] * Math.sin(Ly.fr[1] * u * Math.PI + Ly.ph[1])); };
    const edge = new Path2DLike();
    for (let x = -20; x <= W + 20; x += stepX) edge.pts.push([x, yAt(x)]);

    // fill: gradient runs along the layer's normal so every crest catches light
    const nl = Math.hypot(Ly.slope, 1), nx = -Ly.slope / nl, ny = 1 / nl;   // (u,y) normal, u ~ x/H
    const sx = W / 2, sy = H * (Ly.base - Ly.amp[0] - Ly.amp[1]);
    const fg = ctx.createLinearGradient(sx, sy, sx + nx * 0.55 * H, sy + ny * 0.55 * H);
    fg.addColorStop(0, mix(Ly.top, Ly.hi, 0.68 + 0.17 * BR)); fg.addColorStop(0.26, mix(Ly.top, Ly.hi, 0.28 * BR)); fg.addColorStop(1, mix('#020604', Ly.top, 0.4 * BR));
    ctx.save();
    ctx.shadowColor = `rgba(0,0,0,${0.75 - 0.2 * BR})`; ctx.shadowBlur = 70 * S; ctx.shadowOffsetY = -14 * S;
    ctx.fillStyle = fg;
    ctx.beginPath(); edge.trace(ctx); ctx.lineTo(W + 20, H + 20); ctx.lineTo(-20, H + 20); ctx.closePath(); ctx.fill();
    ctx.restore();

    // lit edge with glow
    const eg = ctx.createLinearGradient(0, 0, W, 0);
    eg.addColorStop(0, rgba(Ly.hi, 0.1)); eg.addColorStop(0.35, rgba(Ly.hi, 0.75)); eg.addColorStop(0.7, mix(Ly.hi, '#ffffff', 0.35, 0.95)); eg.addColorStop(1, rgba(Ly.hi, 0.25));
    ctx.save();
    ctx.shadowColor = rgba(Ly.hi, 0.9); ctx.shadowBlur = 22 * S;
    ctx.strokeStyle = eg; ctx.lineWidth = 1.6 * S;
    ctx.beginPath(); edge.trace(ctx); ctx.stroke();
    ctx.restore();
  }
  vignette();
}
function Path2DLike() { this.pts = []; this.trace = c => this.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); }

// =====================================================================
// E — Liquid: domain-warped noise mapped onto the green palette
// =====================================================================
function conceptE() {
  const N1 = makeNoise(SEED), N2 = makeNoise(SEED + 101);
  const fbm = (N, x, y) => { let s = 0, a = 0.55, f = 1; for (let o = 0; o < 3; o++) { s += a * N(x * f, y * f); f *= 1.9; a *= 0.45; } return s; };
  const ds = Math.max(1, Math.round(2 * S)), lw = Math.ceil(W / ds), lh = Math.ceil(H / ds);
  const L = env.createCanvas(lw, lh), lc = L.getContext('2d'), img = lc.createImageData(lw, lh), d = img.data;
  const K = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, hex(v)]));
  K.void = hex('#020604');
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const fx = 0.58, fy = 0.42;                      // focal point (fraction of W, H)
  for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) {
    const X = i * ds, Y = j * ds;
    const px = (X - W / 2) / H * 0.62, py = Y / H * 1.05;          // stretched → horizontal flow
    const q0 = fbm(N1, px, py), q1 = fbm(N1, px + 5.2, py + 1.3);
    const r0 = fbm(N2, px + 2.2 * q0 + 1.7, py + 2.2 * q1 + 9.2), r1 = fbm(N2, px + 2.2 * q0 + 8.3, py + 2.2 * q1 + 2.8);
    const f = clamp(0.45 + 0.09 * BR + 1.4 * fbm(N1, px + 2.2 * r0, py + 2.2 * r1), 0, 1);
    let c = lerp3(K.void, K.g900, smooth(0.2, 0.75, f));
    c = lerp3(c, K.g800, clamp(Math.hypot(q0, q1) * 1.6, 0, 1) * smooth(0.3, 0.7, f) * 0.9);
    c = lerp3(c, K.g600, smooth(0.55, 0.9, f) * 0.7);
    c = lerp3(c, K.g500, smooth(0.66, 0.96, f) * smooth(-0.1, 0.3, r0));
    c = lerp3(c, K.g400, smooth(0.78, 1.0, f) * smooth(0.1, 0.4, r0) * 0.85);
    c = lerp3(c, K.lime, smooth(0.84, 1.0, f) * smooth(0.2, 0.45, r1) * 0.55);
    const dx = X / W - fx, dy = Y / H - fy;
    const light = 0.18 + 0.24 * BR + (0.82 - 0.24 * BR) * Math.exp(-(dx * dx * 2.4 + dy * dy * 3.6));
    const k = (j * lw + i) * 4;
    d[k] = c[0] * light; d[k + 1] = c[1] * light; d[k + 2] = c[2] * light; d[k + 3] = 255;
  }
  lc.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(L, 0, 0, W, H);
  vignette();
}

// =====================================================================
// F — Soft Orbs: mesh-gradient color fields + thin luminous arcs
// =====================================================================
function conceptF() {
  ctx.fillStyle = mix('#020604', C.g900, 0.45 * BR); ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  const B = layer(), bc = B.getContext('2d');
  bc.globalCompositeOperation = 'lighter';
  const blobs = [   // x, y, r, stretch, angle, color, alpha
    [cx + 0.55 * H, 0.20 * H, 0.62 * H, 0.65, -0.5, C.g500, 0.8],
    [cx - 0.75 * H, 0.98 * H, 0.70 * H, 0.55, 0.3, C.g600, 0.75],
    [cx + 0.05 * H, 0.70 * H, 0.60 * H, 0.45, -0.2, C.g800, 0.95],
    [cx + 0.80 * H, 0.95 * H, 0.38 * H, 0.7, 0.6, C.spring, 0.45],
    [cx - 0.35 * H, 0.22 * H, 0.50 * H, 0.6, 0.2, C.g900, 0.9],
    [cx + 0.30 * H, 0.36 * H, 0.30 * H, 0.8, 0.0, C.g400, 0.4],
  ];
  for (const [x, y, r, k, a, c, al0] of blobs) {
    const al = Math.min(1, al0 * (1 + 0.4 * BR));
    bc.save(); bc.translate(x, y); bc.rotate(a); bc.scale(1, k);
    const g = bc.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba(c, al)); g.addColorStop(0.5, rgba(c, al * 0.45)); g.addColorStop(1, rgba(c, 0));
    bc.fillStyle = g; bc.beginPath(); bc.arc(0, 0, r, 0, Math.PI * 2); bc.fill();
    bc.restore();
  }
  ctx.save(); ctx.filter = `blur(${50 * S}px)`; ctx.drawImage(B, 0, 0); ctx.restore();

  // luminous arcs sweeping from the lower left
  const A = layer(), ac = A.getContext('2d');
  const ox = cx - 1.05 * H, oy = 1.45 * H;
  [[1.25, 0.85, 2.0], [1.42, 0.55, 1.3], [1.62, 0.3, 1.0]].forEach(([r, a, lw]) => {
    const g = ac.createLinearGradient(ox, oy - r * H, ox + r * H, oy);
    g.addColorStop(0, rgba(C.g400, 0)); g.addColorStop(0.45, rgba(C.lime, a)); g.addColorStop(0.8, rgba(C.g400, a * 0.6)); g.addColorStop(1, rgba(C.g500, 0));
    ac.strokeStyle = g; ac.lineWidth = lw * S;
    ac.beginPath(); ac.arc(ox, oy, r * H, -Math.PI / 2 - 0.15, 0.1); ac.stroke();
  });
  compositeGlow(A, [[22, 0.9], [6, 0.6], [0, 1]]);
  vignette();
}

// ---------- flat / cartoon helpers: solid fills only, no gradients, shadows or glow ----------
function waveFn(L) {
  return x => { const u = (x - W / 2) / H;
    return H * (L.base + L.slope * u + L.amp[0] * Math.sin(L.fr[0] * u * Math.PI + L.ph[0]) + L.amp[1] * Math.sin(L.fr[1] * u * Math.PI + L.ph[1])); };
}
function flatFill(yAt, color) {
  const stepX = Math.max(3, 4 * S);
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-20, yAt(-20));
  for (let x = -20; x <= W + 20; x += stepX) ctx.lineTo(x, yAt(x));
  ctx.lineTo(W + 20, H + 20); ctx.lineTo(-20, H + 20); ctx.closePath(); ctx.fill();
}
function sparkle(x, y, r, color) {             // cartoon 4-point star
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill();
}

// =====================================================================
// G — Flat Waves: the Fluid Folds composition in solid cartoon colors
// =====================================================================
function conceptG() {
  ctx.fillStyle = '#0a2214'; ctx.fillRect(0, 0, W, H);
  const sx = W / 2 + 0.62 * H, sy = H * 0.2;              // big flat disc behind the waves
  [[0.62, '#0d2a19'], [0.46, '#10331e'], [0.32, '#143d24']].forEach(([r, c]) => {
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(sx, sy, r * H, 0, Math.PI * 2); ctx.fill();
  });
  const layers = [
    { base: 0.24, slope: -0.30, amp: [0.07, 0.03], fr: [0.9, 2.1], ph: [0.3, 1.2], c: '#14532d' },
    { base: 0.40, slope: -0.27, amp: [0.09, 0.03], fr: [0.7, 1.9], ph: [2.0, 0.4], c: '#1a6b38' },
    { base: 0.56, slope: -0.22, amp: [0.08, 0.035], fr: [1.1, 2.4], ph: [4.1, 2.2], c: '#7ed957' },
    { base: 0.71, slope: -0.17, amp: [0.07, 0.03], fr: [0.8, 2.0], ph: [1.4, 3.3], c: '#1f8a45' },
    { base: 0.86, slope: -0.11, amp: [0.05, 0.02], fr: [1.0, 2.6], ph: [3.0, 0.9], c: '#2fae5a' },
  ];
  for (const L of layers) flatFill(waveFn(L), L.c);
}

// =====================================================================
// H — Flat Hills: cartoon night landscape (stepped moon halo, stars, trees)
// =====================================================================
function conceptH() {
  ctx.fillStyle = '#071a0e'; ctx.fillRect(0, 0, W, H);
  const mx = W / 2 + 0.5 * H, my = H * 0.27, mr = 0.1 * H;
  [[5.2, '#0a2214'], [3.9, '#0d2a19'], [2.8, '#10331e'], [1.9, '#143d24']].forEach(([k, c]) => {
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(mx, my, mr * k, 0, Math.PI * 2); ctx.fill();
  });
  // stars (kept out of the top bar strip)
  for (let i = 0; i < 70; i++) {
    const x = rr(0, W), y = rr(0.06, 0.55) * H;
    if (Math.hypot(x - mx, y - my) < mr * 1.6) continue;
    ctx.fillStyle = rand() < 0.3 ? '#d9f99d' : '#bbf7d0';
    ctx.beginPath(); ctx.arc(x, y, rr(1, 2.4) * S, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 7; i++) {
    const x = rr(0.05, 0.95) * W, y = rr(0.1, 0.45) * H;
    if (Math.hypot(x - mx, y - my) < mr * 2) continue;
    sparkle(x, y, rr(6, 11) * S, '#d9f99d');
  }
  // moon with flat craters
  ctx.fillStyle = '#e8fbc4'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cdeea0';
  [[-0.35, -0.2, 0.2], [0.3, 0.25, 0.14], [0.15, -0.45, 0.09]].forEach(([dx, dy, r]) => {
    ctx.beginPath(); ctx.arc(mx + dx * mr, my + dy * mr, r * mr, 0, Math.PI * 2); ctx.fill();
  });
  // flat clouds
  const cloud = (x, y, s, c) => {
    ctx.fillStyle = c; ctx.beginPath();
    ctx.roundRect(x - 1.6 * s, y - 0.35 * s, 3.2 * s, 0.7 * s, 0.35 * s); ctx.fill();
    [[-0.7, -0.35, 0.55], [0.1, -0.55, 0.75], [0.85, -0.3, 0.5]].forEach(([dx, dy, r]) => {
      ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
    });
  };
  cloud(mx - 0.42 * H, my + 0.08 * H, 0.07 * H, '#163f26');
  cloud(W / 2 - 0.55 * H, H * 0.22, 0.055 * H, '#10301d');
  cloud(mx + 0.3 * H, my + 0.17 * H, 0.045 * H, '#123622');

  const hills = [
    { base: 0.58, slope: -0.05, amp: [0.06, 0.02], fr: [1.3, 3.1], ph: [0.5, 1.0], c: '#124a2a' },
    { base: 0.68, slope: 0.04, amp: [0.05, 0.015], fr: [1.0, 2.7], ph: [2.3, 0.3], c: '#18633a' },
    { base: 0.79, slope: -0.06, amp: [0.045, 0.015], fr: [1.5, 3.3], ph: [4.0, 2.0], c: '#1f8048' },
    { base: 0.90, slope: 0.05, amp: [0.04, 0.01], fr: [1.2, 2.9], ph: [1.0, 0.7], c: '#2ea35a' },
  ].map(L => ({ ...L, y: waveFn(L) }));
  hills.forEach((L, i) => {
    flatFill(L.y, L.c);
    // silhouette trees in the hill's own color, sitting on its ridge
    ctx.fillStyle = L.c;
    if (i === 0) for (let k = 0; k < 9; k++) {                    // pines on the far hill
      const x = rr(0.03, 0.97) * W, y = L.y(x) + 4 * S, h = rr(0.05, 0.08) * H, w = h * 0.62;
      for (const [top, bot, ww] of [[0, 0.62, 0.72], [0.3, 1, 1]]) {   // two-tier cartoon pine
        ctx.beginPath(); ctx.moveTo(x, y - h * (1 - top)); ctx.lineTo(x + w * ww / 2, y - h * (1 - bot)); ctx.lineTo(x - w * ww / 2, y - h * (1 - bot)); ctx.closePath(); ctx.fill();
      }
    }
    if (i === 1) for (let k = 0; k < 6; k++) {                    // round trees on the middle hill
      const x = rr(0.05, 0.9) * W, y = L.y(x) + 4 * S, h = rr(0.05, 0.08) * H, r = h * 0.42;
      ctx.fillRect(x - 0.04 * h, y - h * 0.6, 0.08 * h, h * 0.6);
      ctx.beginPath(); ctx.arc(x, y - h * 0.6 - r * 0.7, r, 0, Math.PI * 2); ctx.fill();
    }
  });
}

// ---------- flat abstract set (I–M): shared flat palette, solid fills only ----------
const FP = {
  f0: '#071a0e', f1: '#0a2214', f2: '#0d2a19', f3: '#124a2a', f4: '#18633a',
  f5: '#1f8048', f6: '#2ea35a', f7: '#45c46a', lime: '#7ed957', pale: '#e8fbc4'
};
const pick = arr => arr[Math.floor(rand() * arr.length)];
const circle = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };

// I — Flat Blobs: organic paper-cut shapes, an outline blob and a dot-grid patch
function blobPath(x, y, r) {
  const p = [rr(0, 6.28), rr(0, 6.28), rr(0, 6.28)], a = [rr(0.05, 0.1), rr(0.03, 0.06), rr(0.01, 0.025)];
  ctx.beginPath();
  for (let i = 0; i <= 200; i++) {
    const t = i / 200 * Math.PI * 2;
    const k = 1 + a[0] * Math.sin(2 * t + p[0]) + a[1] * Math.sin(3 * t + p[1]) + a[2] * Math.sin(5 * t + p[2]);
    const px = x + r * k * Math.cos(t), py = y + r * k * Math.sin(t);
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}
function conceptI() {
  ctx.fillStyle = FP.f1; ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  for (const [x, y, r, c] of [
    [0.98, 0.02, 0.58, FP.f3], [-0.98, 1.02, 0.62, FP.f4], [-0.38, 0.30, 0.22, FP.f2],
    [0.32, 0.64, 0.38, FP.f5], [1.05, 0.98, 0.32, FP.f4], [0.66, 0.40, 0.19, FP.lime],
    [-0.62, 0.74, 0.17, FP.f6], [0.02, 1.0, 0.24, FP.f6],
  ]) { ctx.fillStyle = c; blobPath(cx + x * H, y * H, r * H); ctx.fill(); }
  ctx.strokeStyle = FP.lime; ctx.lineWidth = 5 * S; blobPath(cx - 0.12 * H, 0.56 * H, 0.27 * H); ctx.stroke();
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++)
    circle(cx - 0.82 * H + i * 0.034 * H, 0.2 * H + j * 0.034 * H, 3.5 * S, FP.f5);
  for (const [x, y, r] of [[0.15, 0.22, 10], [-0.2, 0.78, 7], [0.85, 0.66, 8], [-0.75, 0.48, 6]])
    circle(cx + x * H, y * H, r * S, FP.pale);
}

// J — Bauhaus Tiles: square grid, each tile a flat geometric motif
function conceptJ() {
  const size = Math.round(H / 4), cols = Math.ceil(W / size), ox = Math.round((W - cols * size) / 2);
  const bgs = [FP.f1, FP.f1, FP.f2, FP.f2, FP.f3, FP.f4];
  const fgs = [FP.f3, FP.f4, FP.f5, FP.f6, FP.f6, FP.f7, FP.lime];
  for (let r = 0; r < 4; r++) for (let c = 0; c < cols; c++) {
    const x = ox + c * size, y = r * size, frogX = W - H * 0.055 - 1.1 * 0.09 * H;
    const calm = (r === 0 && c < 3) || (r === 3 && x <= frogX && x + size >= frogX);   // quiet top-left + frog tile
    const bg = calm ? FP.f1 : pick(bgs);
    let fg = calm ? FP.f3 : pick(fgs); while (fg === bg) fg = pick(fgs);
    ctx.fillStyle = bg; ctx.fillRect(x, y, size + 1, size + 1);
    ctx.save(); ctx.translate(x + size / 2, y + size / 2); ctx.rotate(Math.floor(rand() * 4) * Math.PI / 2); ctx.translate(-size / 2, -size / 2);
    ctx.beginPath(); ctx.rect(0, 0, size, size); ctx.clip();
    ctx.fillStyle = fg; ctx.beginPath();
    const s = size, m = calm && r === 3 ? 7 : (rand() < 0.06 ? 7 : Math.floor(rand() * 7));
    if (m === 0) { ctx.moveTo(0, 0); ctx.arc(0, 0, s, 0, Math.PI / 2); }                         // quarter circle
    else if (m === 1) { ctx.arc(s / 2, s, s / 2, Math.PI, 2 * Math.PI); }                         // half circle
    else if (m === 2) { ctx.arc(s / 2, s / 2, s * 0.36, 0, Math.PI * 2); }                        // circle
    else if (m === 3) { ctx.arc(s / 2, s / 2, s * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(s / 2, s / 2, s * 0.2, 0, Math.PI * 2); } // ring
    else if (m === 4) { ctx.moveTo(s, 0); ctx.arc(0, 0, s, 0, Math.PI / 2); ctx.arc(s, s, s, Math.PI, 1.5 * Math.PI); } // petal
    else if (m === 5) { ctx.moveTo(0, 0); ctx.lineTo(s, 0); ctx.lineTo(0, s); }                 // triangle
    else if (m === 6) { ctx.moveTo(0, 0); ctx.arc(0, 0, s / 2, 0, Math.PI / 2); ctx.moveTo(s, s); ctx.arc(s, s, s / 2, Math.PI, 1.5 * Math.PI); } // twin quarters
    ctx.fill();                                                                                   // m === 7: plain tile
    ctx.restore();
  }
}

// K — Flat Terraces: a smooth noise field posterized into stepped bands (anti-aliased per pixel)
function conceptK() {
  const N = makeNoise(SEED + 7);
  const fbm = (x, y) => { let s = 0, a = 0.6, f = 1; for (let o = 0; o < 2; o++) { s += a * N(x * f, y * f); f *= 2.3; a *= 0.3; } return s; };
  const ramp = [FP.f0, FP.f1, FP.f2, FP.f3, FP.f4, FP.f5, FP.f6, FP.lime].map(hex), n = ramp.length;
  const st = 2, gw = Math.ceil(W / st) + 2, gh = Math.ceil(H / st) + 2, G = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const u = (i * st - W / 2) / H, v = j * st / H;
    G[j * gw + i] = clamp(0.48 + 1.25 * fbm(u * 1.35 + 3.1, v * 1.35 + 7.7) + 0.22 * (v - 0.5) + 0.1 * u, 0, 0.9999) * n;
  }
  const img = ctx.createImageData(W, H), d = img.data;
  for (let y = 0; y < H; y++) {
    const gy = y / st, j = Math.floor(gy), ty = gy - j;
    for (let x = 0; x < W; x++) {
      const gx = x / st, i = Math.floor(gx), tx = gx - i, k = j * gw + i;
      const a = G[k], b = G[k + 1], c = G[k + gw], e = G[k + gw + 1];
      const val = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + e * tx) * ty;
      const dx = ((b - a) * (1 - ty) + (e - c) * ty) / st, dy = ((c - a) * (1 - tx) + (e - b) * tx) / st;
      const lev = Math.min(n - 1, Math.floor(val)), fr = val - lev, grad = Math.hypot(dx, dy) + 1e-6;
      const nb = fr < 0.5 ? Math.max(0, lev - 1) : Math.min(n - 1, lev + 1);
      const dist = (fr < 0.5 ? fr : 1 - fr) / grad;                 // px to the nearest band edge
      const t = clamp(0.5 - dist, 0, 0.5), A = ramp[lev], B = ramp[nb], q = (y * W + x) * 4;
      d[q] = A[0] + (B[0] - A[0]) * t; d[q + 1] = A[1] + (B[1] - A[1]) * t; d[q + 2] = A[2] + (B[2] - A[2]) * t; d[q + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

// L — Flat Leaves: big almond leaves sprouting from two corners, flat fireflies
function leaf(x, y, len, wid, ang, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.25, -wid * 1.25, len * 0.7, -wid * 0.9, len, 0);
  ctx.bezierCurveTo(len * 0.7, wid * 0.9, len * 0.25, wid * 1.25, 0, 0);
  ctx.fill();
  ctx.strokeStyle = mix(color, '#000000', 0.28); ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, len * 0.013);
  ctx.beginPath(); ctx.moveTo(-len * 0.15, 0); ctx.lineTo(len * 0.86, 0); ctx.stroke();
  ctx.lineWidth = Math.max(1.5, len * 0.008);
  for (let k = 1; k <= 4; k++) for (const s of [-1, 1]) {
    const a = len * (0.12 + k * 0.15);
    ctx.beginPath(); ctx.moveTo(a, 0); ctx.quadraticCurveTo(a + len * 0.05, s * wid * 0.35, a + len * 0.11, s * wid * 0.62); ctx.stroke();
  }
  ctx.restore();
}
function conceptL() {
  ctx.fillStyle = FP.f1; ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  const flies = [];
  for (let i = 0; i < 14; i++) flies.push([cx + rr(-0.75, 0.75) * H, rr(0.15, 0.8) * H, rr(3, 5.5) * S]);
  for (const [x, y, r] of flies) circle(x, y, r * 4.2, FP.f2);                              // flat halos
  const cluster = (bx, by, a0, a1, lens, cols) => cols.forEach((c, i) => {
    const t = cols.length > 1 ? i / (cols.length - 1) : 0.5, L = lens[i] * H;
    leaf(bx, by, L, L * 0.2, a0 + (a1 - a0) * t, c);
  });
  cluster(cx - 1.02 * H, 1.1 * H, -1.45, -0.25, [0.62, 0.78, 0.86, 0.74, 0.58], [FP.f3, FP.f5, FP.f4, FP.f6, FP.lime]);
  cluster(cx + 1.02 * H, -0.1 * H, 1.75, 2.95, [0.58, 0.8, 0.72, 0.6], [FP.f3, FP.f4, FP.f5, FP.f3]);
  leaf(cx - 0.2 * H, 0.22 * H, 0.16 * H, 0.035 * H, 0.6, FP.f3);                         // a few drifting leaves
  leaf(cx + 0.3 * H, 0.7 * H, 0.13 * H, 0.03 * H, -0.9, FP.f4);
  for (const [x, y, r] of flies) circle(x, y, r, FP.pale);
}

// M — Sunburst: retro rays and a stepped rising sun
function conceptM() {
  ctx.fillStyle = FP.f1; ctx.fillRect(0, 0, W, H);
  const ox = W / 2 + 0.3 * H, oy = H * 1.12, n = 30, far = Math.hypot(W, H) * 1.5;
  ctx.fillStyle = FP.f2;
  for (let i = 0; i < n; i += 2) {
    const a0 = Math.PI + i * Math.PI / n, a1 = a0 + Math.PI / n;
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + far * Math.cos(a0), oy + far * Math.sin(a0));
    ctx.lineTo(ox + far * Math.cos(a1), oy + far * Math.sin(a1)); ctx.closePath(); ctx.fill();
  }
  [[0.78, FP.f3], [0.64, FP.f4], [0.5, FP.f5], [0.36, FP.f6], [0.22, FP.lime]].forEach(([r, c]) => circle(ox, oy, r * H, c));
  for (const [x, y, r] of [[-0.7, 0.3, 0.05], [-0.95, 0.62, 0.025], [0.95, 0.22, 0.035], [-0.3, 0.12, 0.018]])
    circle(W / 2 + x * H, y * H, r * H, FP.f3);
}

// =====================================================================
// N–U: flat landscapes. Layers of plain shapes colored by one dark -> light ramp (opts.tone);
// distance is shown only by the step on the ramp and a gradient that fades each layer into mist.
// =====================================================================
const TONES = {
  frog:    ['#050f0a', '#0c3323', '#15693f', '#2fae62', '#8fdc74', '#eafbc8'],   // the theme's own greens
  emerald: ['#020d09', '#05382b', '#056b4f', '#0fae7c', '#6fe3b6', '#dcfdee'],
  lime:    ['#060e05', '#183a12', '#34701a', '#6cb327', '#b9ea55', '#f3fcc8']
};
const toLin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const toSrgb = v => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
function oklab(h) {
  const [r, g, b] = hex(h).map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
function makeTone() {                           // (t in 0..1, alpha) -> css color, interpolated in OKLab so mid tones stay clean
  const tone = opts.tone || 'frog';
  if (!Object.hasOwn(TONES, tone)) throw new Error(`unknown tone "${tone}": use ${Object.keys(TONES).join(', ')}`);
  const stops = TONES[tone].map(oklab);
  return (t, alpha = 1) => {
    const p = clamp(t, 0, 1) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(p)), f = p - k;
    const [L, a, b] = stops[k].map((v, q) => v + (stops[k + 1][q] - v) * f);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
                 -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s].map(v => Math.round(toSrgb(clamp(v, 0, 1))));
    return `rgba(${rgb.join(',')},${alpha})`;
  };
}
const lerp = (a, b, t) => a + (b - a) * t;
function vgrad(y0, y1, ...stops) {              // vertical gradient, stops = [position, color]
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([p, c]) => g.addColorStop(p, c));
  return g;
}
const fade = (c, y0, y1, ...ts) => {              // vertical gradient through ramp positions ts, following the ramp in between
  const n = 6 * (ts.length - 1), at = i => { const q = i / 6, k = Math.min(ts.length - 2, Math.floor(q)); return lerp(ts[k], ts[k + 1], q - k); };
  return vgrad(y0, y1, ...Array.from({ length: n + 1 }, (_, i) => [i / n, c(at(i))]));
};
const wash = fill => { ctx.fillStyle = fill; ctx.fillRect(0, 0, W, H); };

// crest line: sharp peaks (ridged) or soft hills, fractal noise with `rough` falloff
function crest(N, { base, amp, f, off, rough = 0.5, sharp = false, slope = 0 }) {
  return x => {
    const u = (x - W / 2) / H;
    let s = 0, a = 1, sum = 0, q = f;
    for (let k = 0; k < 6; k++) {
      const n = N(u * q + off + k * 17.3, off * 1.7 + k * 3.1);
      s += a * (sharp ? 1 - 3.2 * Math.abs(n) : 1.7 * n); sum += a; a *= rough; q *= 2.07;
    }
    return H * (base - amp * s / sum + slope * u);
  };
}

function pine(x, y, h) {                        // adds one conifer to the current path
  const n = Math.round(clamp(h / H * 40, 6, 13)), side = dir => {
    const p = [];
    for (let i = 1; i <= n; i++) {
      const t = i / n, w = h * 0.21 * Math.pow(t, 0.82) * rr(0.84, 1.12), yy = y - h + h * 0.93 * t;
      p.push([x + dir * w, yy + h * 0.012], [x + dir * w * 0.42, yy - h * 0.022]);
    }
    return p;
  };
  const right = side(1), left = side(-1).reverse(), tr = h * 0.016;
  ctx.moveTo(x, y - h);
  for (const [a, b] of right) ctx.lineTo(a, b);
  ctx.lineTo(x + tr, y - h * 0.08); ctx.lineTo(x + tr, y + h * 0.05); ctx.lineTo(x - tr, y + h * 0.05); ctx.lineTo(x - tr, y - h * 0.08);
  for (const [a, b] of left) ctx.lineTo(a, b);
  ctx.closePath();
}
function pines(yAt, { step, h, fill, where = () => 1 }) {      // a row of conifers standing on a crest line
  ctx.fillStyle = fill; ctx.beginPath();
  for (let x = -0.05 * H; x < W + 0.05 * H; x += step * H * rr(0.55, 1.45)) {
    const k = where((x - W / 2) / H); if (rand() > k) continue;
    const hh = H * rr(h[0], h[1]) * (0.7 + 0.3 * k);
    pine(x, yAt(x) + 0.1 * hh + 0.003 * H, hh);
  }
  ctx.fill();
}
function discWithHalo(c, x, y, r, t, a) {       // sun or moon: a flat disc and two flat rings of light
  circle(x, y, r * 3.3, c(t, a * 0.55)); circle(x, y, r * 1.95, c(t, a)); circle(x, y, r, c(t));
}
function starField(c, n, yMax, keepOut) {
  for (let i = 0; i < n; i++) {
    const x = rr(0, W), y = rr(0.045, yMax) * H, big = rand() < 0.12;
    if (keepOut && keepOut(x, y)) continue;
    if (big) sparkle(x, y, rr(5, 9) * S, c(0.95, 0.9)); else circle(x, y, rr(0.8, 2) * S, c(0.92, rr(0.35, 0.9)));
  }
}

// N — Misty Ridges: mountain ranges stepping out of the morning haze
function conceptN() {
  const c = makeTone(), N = makeNoise(SEED);
  wash(fade(c, 0, 0.72 * H, 0.24, 0.48, 0.8));
  const sx = W / 2 + 0.36 * H, sy = 0.33 * H;
  discWithHalo(c, sx, sy, 0.075 * H, 0.98, 0.13);
  ctx.strokeStyle = c(0.12, 0.75); ctx.lineCap = 'round'; ctx.lineWidth = 2.2 * S;           // birds
  for (const [bx, by, b] of [[-0.3, 0.02, 1], [-0.36, 0.055, 0.8], [-0.23, 0.06, 0.7], [-0.42, 0.015, 0.6], [-0.17, 0.035, 0.55]]) {
    const x = sx + bx * H, y = sy + by * H, s = 0.013 * H * b;
    ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.35); ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.6, x, y); ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.6, x + s, y - s * 0.35); ctx.stroke();
  }
  const n = 7;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), t = lerp(0.62, 0.04, Math.pow(k, 0.75)), base = lerp(0.56, 1.0, Math.pow(k, 1.1)), amp = lerp(0.2, 0.07, k);
    const y = crest(N, { base, amp, f: lerp(0.95, 0.8, k), off: 4.7 * i + 1.3, rough: i < 4 ? 0.46 : 0.3, sharp: i < 4 });
    const fill = vgrad(H * (base - amp * 0.8), H * (base + 0.2), [0, c(t)], [1, c(t + lerp(0.2, 0.05, k))]);
    if (i === 3) pines(y, { step: 0.02, h: [0.018, 0.032], fill, where: u => 0.8 });
    if (i === 4) pines(y, { step: 0.026, h: [0.035, 0.06], fill, where: u => 0.75 });
    if (i === 5) pines(y, { step: 0.036, h: [0.06, 0.105], fill, where: u => 0.7 });
    if (i === 6) pines(y, { step: 0.055, h: [0.13, 0.24], fill, where: u => smooth(0.25, 0.85, Math.abs(u + 0.1)) });
    flatFill(y, fill);
  }
}

// O — Pine Fog: rows of conifers sinking into fog
function conceptO() {
  const c = makeTone(), N = makeNoise(SEED);
  wash(fade(c, 0, 0.62 * H, 0.2, 0.42, 0.7));
  discWithHalo(c, W / 2 - 0.42 * H, 0.27 * H, 0.06 * H, 0.95, 0.1);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), t = [0.5, 0.39, 0.28, 0.17, 0.085, 0.015][i], base = [0.53, 0.6, 0.69, 0.81, 0.99, 1.13][i], h = [0.08, 0.12, 0.19, 0.29, 0.44, 0.64][i];
    const y = crest(N, { base, amp: lerp(0.09, 0.05, k), f: 0.7, off: 5.1 * i + 2.4, rough: 0.3 });
    const fill = vgrad(H * (base - h * 0.95), H * (base + 0.06), [0, c(t)], [0.4, c(t + 0.02)], [1, c(t + lerp(0.17, 0.12, k))]);
    pines(y, { step: lerp(0.02, 0.12, k), h: [h * 0.6, h], fill, where: i === n - 1 ? u => smooth(0.2, 0.75, Math.abs(u - 0.12)) : () => 0.93 });
    flatFill(y, fill);
  }
}

// P — Moon Lake: still water mirroring the peaks
function conceptP() {
  const c = makeTone(), N = makeNoise(SEED), yh = 0.6 * H, mx = W / 2 + 0.22 * H, my = 0.25 * H, mr = 0.07 * H;
  const ranges = [0, 1, 2].map(i => crest(N, { base: [0.52, 0.57, 0.598][i], amp: [0.17, 0.09, 0.028][i], f: [0.95, 1.2, 1.9][i], off: 7.7 * i + 3.9, rough: 0.46, sharp: i < 2 }));
  const land = () => {
    ranges.forEach((y, i) => flatFill(y, vgrad(H * [0.32, 0.45, 0.56][i], yh, [0, c([0.33, 0.22, 0.12][i])], [1, c([0.45, 0.3, 0.15][i])])));
  };
  wash(fade(c, 0, yh, 0.02, 0.18, 0.42));
  starField(c, 130, 0.4, (x, y) => Math.hypot(x - mx, y - my) < mr * 2.2);
  discWithHalo(c, mx, my, mr, 0.98, 0.09);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, yh); ctx.clip(); land(); ctx.restore();
  // water: the same scene upside down, tinted
  ctx.save(); ctx.beginPath(); ctx.rect(0, yh, W, H - yh); ctx.clip();
  wash(vgrad(yh, H, [0, c(0.4)], [0.5, c(0.2)], [1, c(0.05)]));
  ctx.save(); ctx.translate(0, 2 * yh); ctx.scale(1, -1); ctx.globalAlpha = 0.75; land(); ctx.restore();
  ctx.fillStyle = vgrad(yh, H, [0, c(0.2, 0.1)], [1, c(0.02, 0.75)]); ctx.fillRect(0, yh, W, H - yh);
  const streak = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, h, h / 2); ctx.fill(); };
  for (let i = 0; i < 34; i++) {                                                            // moonlight on the water
    const p = Math.pow(i / 33, 1.25), y = yh + (0.012 + 0.33 * p) * H, w = (0.05 + 0.11 * Math.sin(Math.PI * Math.min(1, p * 1.25 + 0.1))) * H * rr(0.35, 1.1);
    streak(mx + rr(-0.025, 0.025) * H * (0.4 + p), y, w, (0.0022 + 0.0045 * p) * H, c(0.93, lerp(0.85, 0.35, p)));
  }
  for (let i = 0; i < 46; i++) { const p = rand(), y = yh + (0.01 + 0.36 * p) * H; streak(rr(0, W), y, rr(0.05, 0.22) * H * (0.4 + p), (0.0012 + 0.002 * p) * H, c(0.6, rr(0.08, 0.2))); }
  ctx.restore();
  ctx.fillStyle = c(0.5, 0.5); ctx.fillRect(0, yh - 0.0012 * H, W, 0.0024 * H);
  // near shore, open in the middle
  const shore = x => { const u = (x - W / 2) / H; return H * (1.03 - 0.17 * smooth(0.3, 0.95, Math.abs(u + 0.06)) + 0.012 * N(u * 5, 9.1)); };
  const near = vgrad(0.5 * H, H, [0, c(0.05)], [1, c(0.01)]);
  pines(shore, { step: 0.05, h: [0.16, 0.42], fill: near, where: u => Math.abs(u + 0.03) < 0.62 ? 0 : smooth(0.4, 0.8, Math.abs(u + 0.03)) });
  flatFill(shore, near);
}

// Q — Rice Terraces: flooded steps following the hillside
function conceptQ() {
  const c = makeTone(), N = makeNoise(SEED);
  wash(fade(c, 0, 0.45 * H, 0.26, 0.5, 0.82));
  discWithHalo(c, W / 2 - 0.4 * H, 0.2 * H, 0.055 * H, 0.98, 0.14);
  for (let i = 0; i < 3; i++) {
    const base = 0.36 + 0.05 * i, y = crest(N, { base, amp: 0.13 - 0.03 * i, f: 0.9, off: 6.1 * i + 0.7, rough: 0.42, sharp: true });
    flatFill(y, vgrad(H * (base - 0.12), H * (base + 0.12), [0, c(0.6 - 0.1 * i)], [1, c(0.74 - 0.1 * i)]));
  }
  const y0 = 0.42 * H, M = makeNoise(SEED + 31), hill = (u, p) => {                        // height of the slope, falling toward the viewer
    const z = 0.32 + p, X = u / z;
    return 6.4 - 11.5 * Math.pow(p, 0.72) + (2.2 + 1.9 * p) * M(X * 0.8 + 3.3, Math.log(z) * 1.5 + 1.7) + 0.55 * M(X * 1.7 + 7.7, Math.log(z) * 3.4) + 0.35 * u;
  };
  const edge = crest(N, { base: 0.455, amp: 0.035, f: 0.8, off: 30.4, rough: 0.3 }), img = ctx.getImageData(0, 0, W, H), d = img.data;
  const lut = Array.from({ length: 513 }, (_, i) => c(i / 512).match(/\d+/g).slice(0, 3).map(Number)), tone = t => lut[Math.round(clamp(t, 0, 1) * 512)];
  const jitter = Array.from({ length: 64 }, () => rr(-0.05, 0.05));
  for (let x = 0; x < W; x++) {
    const u = (x + 0.5 - W / 2) / H, top = Math.max(0, Math.floor(edge(x)));
    for (let y = top; y < H; y++) {
      const p = clamp((y + 0.5 - y0) / (H - y0), 0, 1), h = hill(u, p), step = Math.floor(h), f = h - step, 
        sl = Math.hypot(hill(u, p + 1 / (H - y0)) - h, hill(u + 1 / H, p) - h) + 1e-4;              // steps per px, for antialiased edges
      const sun = Math.exp(-((u + 0.3) ** 2) * 1.1), base = lerp(0.62, 0.27, Math.pow(p, 0.8)) + jitter[(step + 640) % 64];
      const water = base + 0.2 * sun * (1 - 0.45 * p) + 0.1 * (f - 0.5), wall = lerp(0.36, 0.05, Math.pow(p, 0.6)), lip = wall + 0.2;
      // from the edge of the upper step (f near 1) down: earth wall, then water, then the grass lip (f near 0)
      const w1 = smooth(0.72 - sl, 0.72 + sl, f), w2 = 1 - smooth(0.09 - sl, 0.09 + sl, f), 
        seam = Math.max(0, 0.5 - Math.min(f, 1 - f) / sl), t = lerp(lerp(lerp(water, wall, w1), lip, w2), f < 0.5 ? wall : lip, seam);
      const cov = clamp(y + 1 - edge(x), 0, 1), q = tone(t), k = (y * W + x) * 4;
      for (let m = 0; m < 3; m++) d[k + m] = lerp(d[k + m], q[m], cov);
    }
  }
  ctx.putImageData(img, 0, 0);
  pines(edge, { step: 0.03, h: [0.03, 0.055], fill: c(0.2), where: u => (u > 0.32 && u < 0.62) || u < -0.72 ? 0.85 : 0 });
}

// R — Bamboo: stalks in receding planes
function conceptR() {
  const c = makeTone();
  wash(fade(c, 0, H, 0.6, 0.52, 0.24));
  discWithHalo(c, W / 2 + 0.28 * H, 0.34 * H, 0.1 * H, 0.96, 0.14);
  const leaf1 = (x, y, len, ang, col) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.3, -len * 0.105, len, 0); ctx.quadraticCurveTo(len * 0.3, len * 0.085, 0, 0); ctx.fill(); ctx.restore();
  };
  const planes = [[15, 0.011, 0.47, 0.05], [10, 0.02, 0.34, 0.075], [7, 0.034, 0.2, 0.11], [4, 0.058, 0.06, 0.17]];
  planes.forEach(([n, w0, t, len], pi) => {
    for (let i = 0; i < n; i++) {
      const q = pi === 3 ? [0.045, 0.17, 0.86, 0.965][i] : (i + rr(0.15, 0.85)) / n, w = w0 * H * rr(0.82, 1.12);
      ctx.save(); ctx.translate(q * W, H * 1.03); ctx.rotate(rr(-0.045, 0.045));
      const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
      g.addColorStop(0, c(t + 0.13)); g.addColorStop(0.3, c(t + 0.06)); g.addColorStop(1, c(t - 0.03));
      let y = 0; const seg = w * rr(5.4, 6.8), sprigs = [];
      while (y > -1.12 * H) {
        const s = seg * rr(0.92, 1.08);
        ctx.fillStyle = g; ctx.fillRect(-w / 2, y - s, w, s + 1);
        ctx.fillStyle = c(t - 0.05); ctx.beginPath(); ctx.roundRect(-w * 0.55, y - s - w * 0.05, w * 1.1, w * 0.1, w * 0.05); ctx.fill();
        ctx.fillStyle = c(t + 0.2); ctx.beginPath(); ctx.roundRect(-w * 0.55, y - s - w * 0.13, w * 1.1, w * 0.08, w * 0.04); ctx.fill();
        y -= s;
        if (y < -0.3 * H && rand() < 0.42) sprigs.push([y, rand() < 0.5 ? -1 : 1]);
      }
      for (const [sy, dir] of sprigs) {
        const L = len * H * rr(0.8, 1.2), ex = dir * L * 0.75, ey = sy - L * 0.32;
        ctx.strokeStyle = c(t); ctx.lineWidth = Math.max(1, w * 0.09); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(dir * w * 0.45, sy); ctx.quadraticCurveTo(ex * 0.5, sy - L * 0.32, ex, ey); ctx.stroke();
        for (let m = 0; m < 5; m++) { const a = 0.95 - 0.38 * m + rr(-0.1, 0.1); leaf1(ex * (1 - 0.06 * m), ey, L * rr(0.75, 1.05), dir > 0 ? a : Math.PI - a, c(t + (m % 2 ? 0.05 : 0))); }
      }
      ctx.restore();
    }
    if (pi < 3) wash(vgrad(0, H, [0, c(0.62, 0.09)], [1, c(0.4, 0.2)]));                          // haze between the planes
  });
}

// S — Aurora: curtains of light over a dark ridge
function conceptS() {
  const c = makeTone(), N = makeNoise(SEED);
  wash(fade(c, 0, 0.85 * H, 0.01, 0.1, 0.28));
  starField(c, 170, 0.62);
  const col = Math.max(1, Math.round(1.5 * S));
  for (const [base, tall, a, off, hi] of [[0.42, 0.34, 0.42, 3.3, 0.56], [0.57, 0.44, 0.95, 9.2, 0.72], [0.69, 0.28, 0.6, 15.8, 0.62]]) {
    for (let x = 0; x < W; x += col) {
      const u = (x - W / 2) / H;
      const y = H * (base + 0.2 * N(u * 0.75 + off, off) + 0.05 * N(u * 2.4 + off, 2.2) - 0.05 * u);
      const ray = 0.62 + 0.55 * N(u * 7 + off, 5.5) + 0.3 * N(u * 23, off), h = H * tall * clamp(ray + 0.3, 0.25, 1.5);
      const al = a * clamp(0.75 + 0.9 * N(u * 1.6 + off, 8.8), 0.12, 1) * clamp(0.75 + 0.5 * ray, 0.5, 1.15);
      ctx.fillStyle = vgrad(y - h, y + 0.012 * H, [0, c(0.42, 0)], [0.5, c(0.5, al * 0.3)], [0.82, c(hi - 0.1, al * 0.72)], [0.95, c(hi, al)], [1, c(hi, 0)]);
      ctx.fillRect(x, y - h, col, h + 0.012 * H);
    }
  }
  const far = crest(N, { base: 0.82, amp: 0.13, f: 0.9, off: 2.1, rough: 0.46, sharp: true });
  flatFill(far, vgrad(0.68 * H, 0.95 * H, [0, c(0.15)], [1, c(0.24)]));
  const mid = crest(N, { base: 0.89, amp: 0.05, f: 0.9, off: 8.4, rough: 0.35 }), midFill = vgrad(0.8 * H, H, [0, c(0.085)], [1, c(0.14)]);
  pines(mid, { step: 0.024, h: [0.03, 0.06], fill: midFill, where: () => 0.9 }); flatFill(mid, midFill);
  const near = crest(N, { base: 0.99, amp: 0.05, f: 0.7, off: 12.6, rough: 0.3 });
  pines(near, { step: 0.045, h: [0.09, 0.22], fill: c(0.02), where: u => smooth(0.1, 0.8, Math.abs(u + 0.25)) }); flatFill(near, c(0.02));
}

// T — River Valley: a bright river winding down from the hills
function conceptT() {
  const c = makeTone(), N = makeNoise(SEED), yh = 0.47 * H;
  wash(fade(c, 0, yh, 0.24, 0.5, 0.82));
  discWithHalo(c, W / 2 + 0.06 * H, 0.35 * H, 0.07 * H, 0.98, 0.14);
  for (let i = 0; i < 4; i++) {
    const base = 0.44 + 0.022 * i, y = crest(N, { base, amp: 0.17 - 0.035 * i, f: 0.95 + 0.1 * i, off: 5.3 * i + 6.2, rough: 0.45, sharp: true });
    const y2 = x => { const u = Math.abs((x - W / 2) / H - 0.06); return y(x) + H * 0.1 * (1 - smooth(0, 0.55, u)); };           // a gap where the river comes from
    flatFill(y2, vgrad(H * (base - 0.14), H * (base + 0.08), [0, c(0.62 - 0.1 * i)], [1, c(0.76 - 0.09 * i)]));
  }
  const plain = i => { const p = i / 6, base = lerp(0.49, 1.0, Math.pow(p, 1.3)); return [p, crest(N, { base, amp: i ? 0.012 + 0.03 * p : 0, f: 0.8, off: 3.7 * i + 21, rough: 0.3 })]; };
  for (let i = 0; i < 7; i++) { const [p, y] = plain(i); flatFill(y, c(lerp(0.5, 0.13, Math.pow(p, 0.7)))); }
  const mid = p => W / 2 + H * (0.06 + 0.42 * Math.sin(p * 5.4 - 0.2) * Math.pow(p, 0.8) * (1 - 0.25 * p)), half = p => H * (0.004 + 0.17 * Math.pow(p, 1.8));
  const river = (grow, fill) => {
    ctx.fillStyle = fill; ctx.beginPath();
    for (let i = 0; i <= 160; i++) { const p = i / 160 * 1.05; ctx.lineTo(mid(p) - half(p) * (1 + 0.18 * N(p * 6, 1.1)) - grow * p, yh + 0.02 * H + p * (H - yh)); }
    for (let i = 160; i >= 0; i--) { const p = i / 160 * 1.05; ctx.lineTo(mid(p) + half(p) * (1 + 0.18 * N(p * 6, 7.7)) + grow * p, yh + 0.02 * H + p * (H - yh)); }
    ctx.closePath(); ctx.fill();
  };
  river(0.014 * H, c(0.1, 0.45));
  river(0, vgrad(yh, H, [0, c(0.95)], [0.45, c(0.78)], [1, c(0.48)]));
  const trees = [];
  for (let i = 0; i < 260; i++) { const p = Math.pow(rand(), 0.75), x = rr(-0.02, 1.02) * W; if (p > 0.07) trees.push([p, x]); }
  trees.sort((a, b) => a[0] - b[0]);
  for (const [p, x] of trees) {
    const y = yh + 0.02 * H + p * (H - yh), h = H * (0.018 + 0.23 * Math.pow(p, 1.25)) * rr(0.75, 1.15), d = Math.abs(x - mid(p));
    if (d < half(p) * 1.25 + 0.05 * H * p + 0.012 * H || (p > 0.45 && d < 0.5 * H * p)) continue;
    const t = lerp(0.42, 0.03, Math.pow(p, 0.6));
    ctx.fillStyle = vgrad(y - h, y, [0, c(t)], [1, c(t + 0.05)]); ctx.beginPath(); pine(x, y, h); ctx.fill();
  }
}

// U — Lily Pond: pads and lotus flowers from above, clear water in the middle
function conceptU() {
  const c = makeTone();
  let g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, c(0.2)); g.addColorStop(0.5, c(0.12)); g.addColorStop(1, c(0.06)); wash(g);
  ctx.lineWidth = 1.6 * S;
  for (const [x, y, n] of [[-0.12, 0.42, 5], [0.42, 0.68, 4]]) for (let i = 1; i <= n; i++) { ctx.strokeStyle = c(0.55, 0.26 * (1 - i / (n + 1))); ctx.beginPath(); ctx.arc(W / 2 + x * H, y * H, (0.03 + 0.045 * i) * H, 0, Math.PI * 2); ctx.stroke(); }
  const pads = [], asp = W / H / 2;
  const free = (x, y, r, gap) => pads.every(p => Math.hypot(p[0] - x, p[1] - y) > (p[2] + r) * gap);
  for (const [lo, hi, tries, gap] of [[0.12, 0.165, 260, 0.99], [0.065, 0.1, 420, 1.03], [0.025, 0.045, 420, 1.12]]) for (let i = 0; i < tries; i++) {
    const x = rr(-asp - 0.05, asp + 0.05), y = rr(-0.05, 1.05), r = rr(lo, hi), e = Math.hypot((x + 0.02) / (asp * 0.98), (y - 0.5) / 0.66);
    if (e > 0.8 + 0.12 * Math.sin(Math.atan2(y - 0.5, x) * 3 + 0.6) && free(x, y, r, gap)) pads.push([x, y, r]);
  }
  for (const [x, y, r0] of pads) {
    const X = W / 2 + x * H, Y = y * H, r = r0 * H, a = rr(0, 6.28), cut = rr(0.13, 0.24), t = rr(0.34, 0.58);
    const shape = (dx, dy) => { ctx.beginPath(); ctx.moveTo(X + dx + Math.cos(a) * r * 0.08, Y + dy + Math.sin(a) * r * 0.08); ctx.arc(X + dx, Y + dy, r, a + cut, a - cut + Math.PI * 2); ctx.closePath(); };
    ctx.fillStyle = c(0, 0.38); shape(0.012 * H, 0.016 * H); ctx.fill();
    g = ctx.createLinearGradient(X - r * 0.7, Y - r * 0.7, X + r * 0.7, Y + r * 0.7); g.addColorStop(0, c(t + 0.14)); g.addColorStop(1, c(t - 0.08));
    ctx.fillStyle = g; shape(0, 0); ctx.fill();
    ctx.strokeStyle = c(t + 0.26, 0.4); ctx.lineWidth = Math.max(1, r * 0.012); ctx.lineCap = 'round';
    for (let v = 0; v < 11; v++) { const b = a + cut + 0.2 + (Math.PI * 2 - 2 * cut - 0.4) * v / 10; ctx.beginPath(); ctx.moveTo(X + Math.cos(b) * r * 0.1, Y + Math.sin(b) * r * 0.1); ctx.lineTo(X + Math.cos(b) * r * 0.86, Y + Math.sin(b) * r * 0.86); ctx.stroke(); }
  }
  const lotus = (x, y, r) => {
    const X = W / 2 + x * H, Y = y * H, R = r * H, turn = rr(0, 1);
    const ring = (n, len, wid, off, t0, t1) => { for (let i = 0; i < n; i++) {
      ctx.save(); ctx.translate(X, Y); ctx.rotate(turn + off + i * Math.PI * 2 / n);
      const p = ctx.createLinearGradient(0, 0, len, 0); p.addColorStop(0, c(t0)); p.addColorStop(1, c(t1)); ctx.fillStyle = p;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(len * 0.35, -wid, len * 0.8, -wid * 0.7, len, 0); ctx.bezierCurveTo(len * 0.8, wid * 0.7, len * 0.35, wid, 0, 0); ctx.fill(); ctx.restore(); } };
    circle(X + 0.01 * H, Y + 0.014 * H, R * 0.86, c(0, 0.3));
    ring(9, R, R * 0.3, 0, 0.62, 0.88); ring(9, R * 0.8, R * 0.26, 0.35, 0.72, 0.95); ring(7, R * 0.55, R * 0.2, 0.1, 0.8, 1); circle(X, Y, R * 0.15, c(0.7));
  };
  lotus(-asp * 0.72, 0.7, 0.085); lotus(-asp * 0.58, 0.86, 0.055); lotus(asp * 0.7, 0.24, 0.075);
}

({ A: conceptA, B: conceptB, C: conceptC, D: conceptD, E: conceptE, F: conceptF, G: conceptG, H: conceptH,
   I: conceptI, J: conceptJ, K: conceptK, L: conceptL, M: conceptM,
   N: conceptN, O: conceptO, P: conceptP, Q: conceptQ, R: conceptR, S: conceptS, T: conceptT, U: conceptU })[CONCEPT]();
if (opts.frog) {
  // frog spans x ±1.1R, y -0.6R..+0.9R around its anchor; pos = br | bl | tr | tl | center
  const pos = opts.frogPos || 'br', fr = H * (opts.frogSize || (pos === 'center' ? 0.27 : 0.09)), m = H * 0.055;
  const fx = pos === 'center' ? W / 2 : pos.includes('l') ? m + 1.1 * fr + 64 * S : W - m - 1.1 * fr;   // 64px: Ubuntu dock
  const fy = pos === 'center' ? H * 0.53 : pos.includes('t') ? 32 * S + m + 0.6 * fr : H - m - 0.9 * fr; // 32px: top bar
  const style = opts.frogStyle || 'round';
  if (style === 'round') drawRoundFrog(fx, fy, fr, opts.frogOpacity ?? 0.4);
  else if (style === 'cute') drawCuteFrog(fx, fy, fr, opts.frogOpacity ?? 0.4);
  else if (style === 'simple') drawSimpleFrog(fx, fy, fr, opts.frogOpacity ?? 0.4);
  else if (style === 'flat') drawFlatFrog(fx, fy, fr, opts.frogOpacity ?? 0.4);
  else drawFrog(fx, fy, fr, 'ghost', opts.frogOpacity ?? 0.85);
}
grain(GRAIN);
if (opts.ui) mockUI();
return cv;
}
if (typeof module !== 'undefined' && module.exports) module.exports = renderWallpaper;
else root.renderWallpaper = renderWallpaper;
})(this);
