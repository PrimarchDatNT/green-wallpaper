/* Green wallpaper generator — shared by the browser preview (generator.html) and Node (render.js).
   renderWallpaper(opts, env) -> canvas
     opts: { w, h, concept: 'A'|'B'|'C', seed, grain, ui }
     env:  { createCanvas(w, h), Path2D }                                                        */
(function (root) {
function renderWallpaper(opts, env) {
const W = opts.w || 2560, H = opts.h || 1440;
const CONCEPT = String(opts.concept || 'A').toUpperCase();
const SEED = opts.seed || 7;
const GRAIN = opts.grain ?? 5;
const S = H / 1440;                       // everything is designed at 1440p and scaled
const cv = env.createCanvas(W, H);
const ctx = cv.getContext('2d');

// ---------- palette ----------
const C = {
  void: '#030604', deep: '#07130d', forest: '#0b2a1d', moss: '#0f3b2b',
  pine: '#12543b', teal: '#0e7c6b', emerald: '#10b981', mint: '#6ee7b7',
  lime: '#b5f23d', ice: '#d9fbe9'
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
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.62)');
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

function conceptB() {
  const cx = W / 2, cy = H * 0.55, R = H * 0.30;
  background(cx, cy - 0.05 * H, H * 0.95);
  const X = x => cx + x * R, Y = y => cy + y * R;

  // halo rings + star field
  const halo = layer(), hc = halo.getContext('2d');
  [[0.95, 0.10], [1.22, 0.07], [1.6, 0.045]].forEach(([r, a], i) => {
    hc.strokeStyle = rgba(i ? C.emerald : C.mint, a); hc.lineWidth = 1.2 * S;
    hc.beginPath(); hc.arc(X(0), Y(0.05), r * R * 1.25, 0, Math.PI * 2); hc.stroke();
  });
  compositeGlow(halo, [[14, 0.6], [0, 1]]);
  particles(140, () => [rr(0, W), rr(0, H)], a => rgba(rand() < 0.25 ? C.lime : C.mint, a * 0.6));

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
  const F = layer(), fc = F.getContext('2d');
  // facets (shaded by a light from the upper left)
  for (const t of tris) {
    const A = pts[t.a], B = pts[t.b], Cc = pts[t.c];
    const gx = (A[0] + B[0] + Cc[0]) / 3, gy = (A[1] + B[1] + Cc[1]) / 3;
    const lit = clamp(1 - Math.hypot(gx + 0.2, gy + 0.3) / 1.6, 0, 1);
    const sh = clamp(lit + rr(-0.1, 0.1), 0, 1);
    fc.fillStyle = mix(C.forest, C.emerald, sh, 0.08 + 0.22 * sh * sh);
    fc.beginPath(); fc.moveTo(X(A[0]), Y(A[1])); fc.lineTo(X(B[0]), Y(B[1])); fc.lineTo(X(Cc[0]), Y(Cc[1])); fc.closePath(); fc.fill();
  }
  ctx.drawImage(F, 0, 0);

  // edges: unique, boundary edges brighter
  const L = layer(), lc = L.getContext('2d');
  lc.lineCap = 'round';
  const em = new Map();
  for (const t of tris) for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
    const k = u < v ? u + ',' + v : v + ',' + u; em.set(k, (em.get(k) || 0) + 1);
  }
  for (const [k, cnt] of em) {
    const [u, v] = k.split(',').map(Number), A = pts[u], B = pts[v];
    const outer = cnt === 1;
    lc.strokeStyle = outer ? rgba(C.mint, 0.85) : rgba(C.mint, 0.22);
    lc.lineWidth = (outer ? 1.8 : 1.0) * S;
    lc.beginPath(); lc.moveTo(X(A[0]), Y(A[1])); lc.lineTo(X(B[0]), Y(B[1])); lc.stroke();
  }
  // construction ellipses (Ubuntu-style line-art geometry)
  lc.lineWidth = 1 * S;
  for (const e of shapes) {
    lc.strokeStyle = rgba(C.emerald, 0.22);
    lc.beginPath(); lc.ellipse(X(e.x), Y(e.y), e.rx * R, e.ry * R, e.r, 0, Math.PI * 2); lc.stroke();
  }
  // vertices
  for (const [x, y] of pts) {
    const big = rand() < 0.07;
    lc.fillStyle = big ? rgba(C.lime, 0.9) : rgba(C.ice, 0.55);
    lc.beginPath(); lc.arc(X(x), Y(y), (big ? 2.4 : 1.3) * S, 0, Math.PI * 2); lc.fill();
  }
  // mouth, nostrils
  lc.strokeStyle = rgba(C.mint, 0.75); lc.lineWidth = 2 * S;
  lc.beginPath(); lc.moveTo(X(-0.46), Y(0.0)); lc.quadraticCurveTo(X(0), Y(0.13), X(0.46), Y(0.0)); lc.stroke();
  lc.fillStyle = rgba(C.ice, 0.8);
  [[-0.07, -0.13], [0.07, -0.13]].forEach(([x, y]) => { lc.beginPath(); lc.arc(X(x), Y(y), 2.6 * S, 0, Math.PI * 2); lc.fill(); });
  // toes with sticky pads
  const toes = (wx, wy, tips) => tips.forEach(([tx, ty]) => {
    lc.strokeStyle = rgba(C.mint, 0.8); lc.lineWidth = 2 * S;
    lc.beginPath(); lc.moveTo(X(wx), Y(wy)); lc.lineTo(X(tx), Y(ty)); lc.stroke();
    lc.fillStyle = rgba(C.lime, 0.9);
    lc.beginPath(); lc.arc(X(tx), Y(ty), 0.03 * R, 0, Math.PI * 2); lc.fill();
  });
  for (const s of [-1, 1]) {
    toes(s * 0.31, 0.74, [[s * 0.15, 0.82], [s * 0.25, 0.87], [s * 0.37, 0.87], [s * 0.46, 0.81]]);
    toes(s * 0.92, 0.70, [[s * 1.06, 0.62], [s * 1.10, 0.70], [s * 1.06, 0.78]]);
  }
  compositeGlow(L, [[24, 0.55], [6, 0.6], [0, 1]]);

  // eyes on top
  const eyes = layer(), ec = eyes.getContext('2d');
  for (const s of [-1, 1]) {
    const ex = X(s * 0.40), ey = Y(-0.38), er = 0.186 * R;
    ec.fillStyle = '#04110b'; ec.beginPath(); ec.arc(ex, ey, er * 1.08, 0, Math.PI * 2); ec.fill();
    const g = ec.createRadialGradient(ex - er * 0.25, ey - er * 0.25, er * 0.1, ex, ey, er);
    g.addColorStop(0, C.lime); g.addColorStop(0.6, C.emerald); g.addColorStop(1, '#0a4a33');
    ec.fillStyle = g; ec.beginPath(); ec.arc(ex, ey, er, 0, Math.PI * 2); ec.fill();
    ec.fillStyle = '#020604'; ec.beginPath(); ec.ellipse(ex, ey, er * 0.2, er * 0.72, 0, 0, Math.PI * 2); ec.fill();
    ec.fillStyle = rgba(C.ice, 0.95); ec.beginPath(); ec.arc(ex - er * 0.42, ey - er * 0.42, er * 0.12, 0, Math.PI * 2); ec.fill();
    ec.strokeStyle = rgba(C.mint, 0.9); ec.lineWidth = 2 * S;
    ec.beginPath(); ec.arc(ex, ey, er * 1.08, 0, Math.PI * 2); ec.stroke();
  }
  ctx.drawImage(eyes, 0, 0);
  compositeGlow(eyes, [[30, 0.35]]);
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
  g.addColorStop(0, '#020504'); g.addColorStop(1, '#03100a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const lx = W / 2 + 0.55 * H, ly = H * 0.12;
  g = ctx.createRadialGradient(lx, ly, 0, lx, ly, H * 1.2);
  g.addColorStop(0, rgba(C.pine, 0.6)); g.addColorStop(0.45, rgba(C.forest, 0.3)); g.addColorStop(1, rgba(C.deep, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  const layers = [
    { base: 0.24, slope: -0.30, amp: [0.07, 0.03], fr: [0.9, 2.1], ph: [0.3, 1.2], top: C.forest, hi: C.teal },
    { base: 0.40, slope: -0.27, amp: [0.09, 0.03], fr: [0.7, 1.9], ph: [2.0, 0.4], top: C.moss, hi: C.emerald },
    { base: 0.56, slope: -0.22, amp: [0.08, 0.035], fr: [1.1, 2.4], ph: [4.1, 2.2], top: C.pine, hi: C.mint },
    { base: 0.71, slope: -0.17, amp: [0.07, 0.03], fr: [0.8, 2.0], ph: [1.4, 3.3], top: C.forest, hi: C.emerald },
    { base: 0.86, slope: -0.11, amp: [0.05, 0.02], fr: [1.0, 2.6], ph: [3.0, 0.9], top: C.deep, hi: C.teal },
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
    fg.addColorStop(0, mix(Ly.top, Ly.hi, 0.55)); fg.addColorStop(0.22, Ly.top); fg.addColorStop(1, '#020604');
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 70 * S; ctx.shadowOffsetY = -14 * S;
    ctx.fillStyle = fg;
    ctx.beginPath(); edge.trace(ctx); ctx.lineTo(W + 20, H + 20); ctx.lineTo(-20, H + 20); ctx.closePath(); ctx.fill();
    ctx.restore();

    // lit edge with glow
    const eg = ctx.createLinearGradient(0, 0, W, 0);
    eg.addColorStop(0, rgba(Ly.hi, 0)); eg.addColorStop(0.35, rgba(Ly.hi, 0.55)); eg.addColorStop(0.7, rgba(C.mint, 0.75)); eg.addColorStop(1, rgba(Ly.hi, 0.1));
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
  const K = {
    void: hex('#020604'), deep: hex(C.deep), forest: hex(C.forest), pine: hex(C.pine),
    teal: hex(C.teal), emerald: hex(C.emerald), mint: hex(C.mint), lime: hex(C.lime)
  };
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const fx = 0.58, fy = 0.42;                      // focal point (fraction of W, H)
  for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) {
    const X = i * ds, Y = j * ds;
    const px = (X - W / 2) / H * 0.62, py = Y / H * 1.05;          // stretched → horizontal flow
    const q0 = fbm(N1, px, py), q1 = fbm(N1, px + 5.2, py + 1.3);
    const r0 = fbm(N2, px + 2.2 * q0 + 1.7, py + 2.2 * q1 + 9.2), r1 = fbm(N2, px + 2.2 * q0 + 8.3, py + 2.2 * q1 + 2.8);
    const f = clamp(0.45 + 1.4 * fbm(N1, px + 2.2 * r0, py + 2.2 * r1), 0, 1);
    let c = lerp3(K.void, K.forest, smooth(0.25, 0.8, f));
    c = lerp3(c, K.pine, clamp(Math.hypot(q0, q1) * 1.6, 0, 1) * smooth(0.3, 0.7, f) * 0.8);
    c = lerp3(c, K.teal, smooth(0.62, 0.92, f) * 0.45);
    c = lerp3(c, K.emerald, smooth(0.72, 0.98, f) * smooth(-0.05, 0.3, r0) * 0.85);
    c = lerp3(c, K.mint, smooth(0.78, 1.0, f) * smooth(0.15, 0.45, r0) * 0.7);
    c = lerp3(c, K.lime, smooth(0.86, 1.0, f) * smooth(0.3, 0.5, r1) * 0.35);
    const dx = X / W - fx, dy = Y / H - fy;
    const light = 0.12 + 0.88 * Math.exp(-(dx * dx * 3.0 + dy * dy * 4.5));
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
  ctx.fillStyle = '#020604'; ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  const B = layer(), bc = B.getContext('2d');
  bc.globalCompositeOperation = 'lighter';
  const blobs = [   // x, y, r, stretch, angle, color, alpha
    [cx + 0.55 * H, 0.20 * H, 0.62 * H, 0.65, -0.5, C.emerald, 0.75],
    [cx - 0.75 * H, 0.98 * H, 0.70 * H, 0.55, 0.3, C.teal, 0.7],
    [cx + 0.05 * H, 0.70 * H, 0.60 * H, 0.45, -0.2, C.pine, 0.95],
    [cx + 0.80 * H, 0.95 * H, 0.38 * H, 0.7, 0.6, C.teal, 0.45],
    [cx - 0.35 * H, 0.22 * H, 0.50 * H, 0.6, 0.2, C.moss, 0.9],
    [cx + 0.30 * H, 0.36 * H, 0.30 * H, 0.8, 0.0, C.mint, 0.28],
  ];
  for (const [x, y, r, k, a, c, al] of blobs) {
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
    g.addColorStop(0, rgba(C.mint, 0)); g.addColorStop(0.45, rgba(C.mint, a)); g.addColorStop(0.8, rgba(C.emerald, a * 0.5)); g.addColorStop(1, rgba(C.emerald, 0));
    ac.strokeStyle = g; ac.lineWidth = lw * S;
    ac.beginPath(); ac.arc(ox, oy, r * H, -Math.PI / 2 - 0.15, 0.1); ac.stroke();
  });
  compositeGlow(A, [[22, 0.9], [6, 0.6], [0, 1]]);
  vignette();
}

({ A: conceptA, B: conceptB, C: conceptC, D: conceptD, E: conceptE, F: conceptF })[CONCEPT]();
grain(GRAIN);
if (opts.ui) mockUI();
return cv;
}
if (typeof module !== 'undefined' && module.exports) module.exports = renderWallpaper;
else root.renderWallpaper = renderWallpaper;
})(this);
