// ---------------------------------------------------------------------------
// Light on things: the shadows the sun throws along the ground, sunlight on walls, the grain
// of each kind of surface, and the small life in the air. Everything here is shared by all the
// scenes and is only drawing: it reads the scene and never changes it.
// The key light itself (S.key: side, height, colours) is worked out in 04_scenekit.js.
// ---------------------------------------------------------------------------

// ---- vertical shading as a strip -------------------------------------------------------------------
// A canvas gradient over a big area is dear on a phone; a picture one pixel wide stretched across the
// same area is not. stops: [[0 bottom .. 1 top, 'rgba()'], ...]. It is drawn with kxVFill, in a view
// whose y runs up, over any part (ya to yb) of the whole height (y0 to y1) the shading covers.
const kxVGrads = {};
function kxVGrad(name, stops) {
  let c = kxVGrads[name]; if (c) return c;
  c = kxVGrads[name] = kxCanvas(1, 256); const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  for (let i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
  g.fillStyle = gr; g.fillRect(0, 0, 1, 256); return c;
}
function kxVFill(ctx, pic, x, w, y0, y1, ya, yb) {
  if (ya < y0) ya = y0; if (yb > y1) yb = y1; if (yb <= ya || w <= 0) return;
  // (row by row it changes by less than one step of colour, so smoothing it would only cost time)
  const k = 256 / (y1 - y0), sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(pic, 0, (ya - y0) * k, 1, Math.max(0.01, (yb - ya) * k), x, ya, w, yb - ya); ctx.imageSmoothingEnabled = sm;
}

// ---- shadows along the ground ---------------------------------------------------------------
// Anything that stands on a plane can say so with kxCast. All the shadows of one plane are one
// shape and one fill, laid just before the first thing that throws one, so they never darken
// each other where they cross and cost very little.
//   shape 'post' (default), 'box', 'tree' (trunk and a round crown), 'pine'
function kxCast(S, P, x, w, h, o) {
  if (!S.key || S.key.hard < 0.12 || S.pal.dark > 0.5) return;
  o = o || {};
  if (!P._casts) { P._casts = []; P.add({ x0: -1e6, x1: 1e6, layer: 0, cast: true, draw(ctx, env) { kxCastsDraw(ctx, env, S, P); } }); }
  P._casts.push({ x, w, h, y: o.y === undefined ? (P.groundY || 0) : o.y, k: o.shape || 'post', up: o.up || 0 });
}
const kxCastPts = [];
// Where a point of a shadow falls on the card: X metres across, dz metres toward the viewer.
function kxCastRing(ctx, e, d, eyr, y, pts) {
  // every ring winds the same way, so overlaps fill instead of cutting holes
  let ar = 0; const n = pts.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; ar += pts[i] * pts[j + 1] - pts[j] * pts[i + 1]; }
  for (let q = 0; q < n; q += 2) { const i = ar < 0 ? n - 2 - q : q, h = (eyr * pts[i + 1]) / Math.max(1, d - pts[i + 1]), X = e.ex + (pts[i] - e.ex) * (1 + h / eyr); if (q) ctx.lineTo(X, y - h); else ctx.moveTo(X, y - h); }
  ctx.closePath();
}
function kxCastsDraw(ctx, env, S, P) {
  const e = kxSee(env, P), k = S.key, L = P._casts; if (!e.ok) return;
  P._tilt = kxTilt(e, P, P.groundY || 0);
  const d = P.z - e.ez, run = k.run, sd = -k.dir, px = env.px; if (d < 20) return;
  let any = false; ctx.beginPath();
  for (let i = 0; i < L.length; i++) {
    const c = L[i], H = c.h, len = H * run, dx = sd * len * 0.8, dz = Math.min(len * 0.75, d * 0.4), eyr = e.ey - c.y; if (eyr < 1.5) continue;
    const a = Math.min(c.x, c.x + dx) - c.w - (c.k === 'tree' || c.k === 'pine' ? H * 0.5 : 0), b = Math.max(c.x, c.x + dx) + c.w + (c.k === 'tree' || c.k === 'pine' ? H * 0.5 : 0);
    if (b < env.x0 || a > env.x1 || c.y < env.y0 - 1) continue;
    const w = Math.max(c.w / 2, px * 0.7), p = kxCastPts; p.length = 0; any = true;
    if (c.k === 'tree') {
      const t = 0.6; p.push(c.x - w, 0, c.x + w, 0, c.x + w * 0.6 + dx * t, dz * t, c.x - w * 0.6 + dx * t, dz * t); kxCastRing(ctx, e, d, eyr, c.y, p);
      p.length = 0; const cx = c.x + dx * 0.78, cz = dz * 0.78, rx = Math.max(H * 0.36, Math.abs(dx) * 0.3), rz = Math.max(0.5, H * 0.3); for (let q = 0; q < 14; q++) { const an = (q / 14) * TAU, r = 1 + 0.12 * Math.sin(q * 2.4 + c.x); p.push(cx + Math.cos(an) * rx * r, Math.max(0, cz + Math.sin(an) * rz * r)); } kxCastRing(ctx, e, d, eyr, c.y, p);
    } else if (c.k === 'pine') {
      const bw = H * 0.3; p.push(c.x - w, 0, c.x + w, 0, c.x + w + dx * 0.1, dz * 0.1, c.x + bw + dx * 0.08, dz * 0.12, c.x + bw * 0.5 + dx * 0.42, dz * 0.42, c.x + bw * 0.62 + dx * 0.44, dz * 0.44, c.x + dx, dz, c.x - bw * 0.62 + dx * 0.44, dz * 0.5, c.x - bw * 0.5 + dx * 0.42, dz * 0.46, c.x - bw + dx * 0.08, dz * 0.16); kxCastRing(ctx, e, d, eyr, c.y, p);
    } else {
      const u = c.up / Math.max(0.1, H); p.push(c.x - w + dx * u, dz * u, c.x + w + dx * u, dz * u, c.x + w + dx, dz, c.x - w + dx, dz); kxCastRing(ctx, e, d, eyr, c.y, p);
    }
  }
  if (!any) return;
  ctx.fillStyle = k.shade; const ga = ctx.globalAlpha; ctx.globalAlpha = ga * kxCastAlpha(S); ctx.fill(); ctx.globalAlpha = ga;
}
function kxCastAlpha(S) { return (S.time === 'day' ? 0.26 : S.time === 'snow' ? 0.2 : 0.3) * S.key.hard; }

// ---- cloud shadow ----------------------------------------------------------------------------
// On a day of broken cloud, broad soft shadows slide over open ground with the wind. Each is
// two flat ovals inside each other: soft enough at that size, and far cheaper than a blur.
function kxCloudShade(S, P, o) {
  const heaps = S.look && S.look.sky && S.look.sky.heaps !== undefined ? S.look.sky.heaps : 0.6;
  if (S.pal.dark > 0.3 || S.weather !== 'clear' || heaps < 0.2) return null;
  const D = makeRng(Math.round(P.z * 7) + 41), L = [], span = Math.max(220, P.z * 1.1), n = Math.round(3 + heaps * 4), dep = o.depth || 26;
  for (let i = 0; i < n; i++) L.push([span * (i + D.f() * 0.7) / n, D.r(0.06, 0.95), D.r(0.055, 0.13) * span, D.r(0.7, 1.3), D.f()]);
  const col = S.key.shade, sp = (o.speed || 2.2) * ((S.look && S.look.sky && S.look.sky.drift) || 1);
  return function (ctx, env, yTop, yLow) {
    if (yTop <= env.y0 || yTop - yLow < env.px * 6) return;
    const off = env.t * sp * (env.wind < 0 ? -1 : 1), ga = ctx.globalAlpha, hh = Math.min(dep, yTop - yLow);
    ctx.fillStyle = col; ctx.save(); ctx.beginPath(); ctx.rect(env.x0, yTop - dep * 1.3, env.x1 - env.x0, dep * 1.3); ctx.clip();
    for (let r = 0; r < 2; r++) {
      ctx.beginPath(); let any = false;
      for (let i = 0; i < L.length; i++) {
        const c = L[i], x = ((((c[0] + off * c[3]) % span) + span) % span) - span / 2, k = 1 - r * 0.22, rx = c[2] * k, y = yTop - c[1] * hh, ry = Math.max(0.6, rx * 0.075) * (1 + c[1]);
        if (x + rx < env.x0 || x - rx > env.x1) continue; any = true;
        ctx.moveTo(x + rx, y); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.moveTo(x + rx * 1.15, y - ry * 0.45); ctx.ellipse(x + rx * 0.5, y - ry * 0.45, rx * 0.65, ry * 0.7, 0, 0, TAU);
      }
      if (any) { ctx.globalAlpha = ga * 0.075; ctx.fill(); }
    }
    ctx.restore(); ctx.globalAlpha = ga;
  };
}

// ---- the grain of a surface -----------------------------------------------------------------
// Small tiles of light and dark, painted once, laid over flat colour as a repeating pattern. A
// pattern drawn at its own size costs about as much as a flat fill, so each kind is kept in a few
// sizes and the nearest is used: it stays crisp however far the scope is zoomed in, and it is
// left off when it would be too fine to see.
//   'stucco'   trowelled plaster and cast concrete: soft blotches and pin holes
//   'asphalt'  tarmac: chips of pale stone and dark tar
//   'earth'    bare ground, gravel, ballast
//   'grass'    short blades     'snow'  wind-packed snow with a glitter
//   'wood'     long grain
const kxGrainPics = new Map();
const KX_GRAIN = { stucco: 4, asphalt: 3, earth: 5, grass: 5, snow: 8, wood: 3 };      // metres one tile covers
function kxGrainTile(kind, N) {
  const key = kind + N; let t = kxGrainPics.get(key); if (t) return t;
  const c = kxCanvas(N, N), g = c.getContext('2d'), R = makeRng(hashStr(kind) % 9973 + 5), m = N / KX_GRAIN[kind];
  const wrap = (x, y, r, f) => { for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const X = x + ox * N, Y = y + oy * N; if (X + r < 0 || X - r > N || Y + r < 0 || Y - r > N) continue; f(X, Y); } };
  const dot = (x, y, rx, ry, col) => { g.fillStyle = col; wrap(x, y, Math.max(rx, ry), (X, Y) => { g.beginPath(); g.ellipse(X, Y, rx, ry, 0, 0, TAU); g.fill(); }); };
  const dk = (a) => 'rgba(0,0,0,' + a + ')', lt = (a) => 'rgba(255,255,255,' + a + ')';
  if (kind === 'stucco') {
    for (let i = 0; i < 46; i++) dot(R.r(0, N), R.r(0, N), R.r(0.12, 0.5) * m, R.r(0.05, 0.16) * m, i % 2 ? dk(0.022) : lt(0.022));
    for (let i = 0; i < 260; i++) dot(R.r(0, N), R.r(0, N), Math.max(0.45, R.r(0.004, 0.013) * m), Math.max(0.45, R.r(0.004, 0.011) * m), i % 3 ? dk(R.r(0.05, 0.14)) : lt(R.r(0.05, 0.12)));
    g.lineWidth = Math.max(0.7, 0.006 * m); for (let i = 0; i < 26; i++) { const x = R.r(0, N), y = R.r(0, N), l = R.r(0.1, 0.4) * m, a = R.r(-0.5, 0.5); g.strokeStyle = i % 2 ? dk(0.05) : lt(0.05); wrap(x, y, l, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + l * 0.5, Y + a * l * 0.5, X + l, Y + a * l * 0.2); g.stroke(); }); }
  } else if (kind === 'asphalt' || kind === 'earth') {
    const e = kind === 'earth', q = e ? 1.5 : 1;
    for (let i = 0; i < 24; i++) dot(R.r(0, N), R.r(0, N), R.r(0.15, 0.55) * m, R.r(0.05, 0.14) * m, i % 2 ? dk(0.03) : lt(0.02));
    for (let i = 0; i < 620; i++) dot(R.r(0, N), R.r(0, N), Math.max(0.5, R.r(0.005, 0.017) * m * q), Math.max(0.42, R.r(0.003, 0.009) * m * q), i % 5 < 2 ? lt(R.r(0.05, 0.17)) : dk(R.r(0.06, 0.2)));
  } else if (kind === 'grass') {
    for (let i = 0; i < 26; i++) dot(R.r(0, N), R.r(0, N), R.r(0.2, 0.7) * m, R.r(0.05, 0.14) * m, i % 2 ? dk(0.03) : lt(0.03));
    g.lineCap = 'round'; for (let i = 0; i < 520; i++) { const x = R.r(0, N), y = R.r(0, N), l = R.r(0.05, 0.13) * m, a = R.r(-0.5, 0.5); g.strokeStyle = i % 5 < 2 ? lt(R.r(0.05, 0.13)) : dk(R.r(0.05, 0.14)); g.lineWidth = Math.max(0.6, 0.011 * m); wrap(x, y, l, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.lineTo(X + a * l, Y - l); g.stroke(); }); }
  } else if (kind === 'snow') {
    for (let i = 0; i < 30; i++) dot(R.r(0, N), R.r(0, N), R.r(0.3, 1.2) * m, R.r(0.03, 0.09) * m, i % 2 ? 'rgba(90,120,170,0.045)' : lt(0.14));
    for (let i = 0; i < 90; i++) { const x = R.r(0, N), y = R.r(0, N); dot(x, y, R.r(0.05, 0.22) * m, Math.max(0.5, 0.008 * m), 'rgba(90,120,170,0.09)'); }
    for (let i = 0; i < 90; i++) dot(R.r(0, N), R.r(0, N), Math.max(0.55, 0.008 * m), Math.max(0.55, 0.008 * m), i % 3 ? lt(0.6) : 'rgba(80,110,160,0.16)');
  } else {
    for (let i = 0; i < 90; i++) { const x = R.r(0, N), y = R.r(0, N), l = R.r(0.4, 1.5) * m, b = R.r(-0.02, 0.02) * m; g.strokeStyle = i % 3 ? dk(R.r(0.04, 0.12)) : lt(R.r(0.03, 0.08)); g.lineWidth = Math.max(0.6, R.r(0.004, 0.012) * m); wrap(x, y, l, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + l * 0.5, Y + b, X + l, Y); g.stroke(); }); }
  }
  t = { c }; kxGrainPics.set(key, t); return t;
}
// The tile resized once for the zoom being used. Laid at exactly its own size a pattern costs what a
// flat fill does; stretched, eight times as much. Sizes go up in steps of 8 percent. A few are kept, up to
// three megapixels in all: the oldest go first. (Only the pattern is kept; the canvas it was made on is let go.)
const kxGrainFits = new Map(); let kxGrainPx = 0;
function kxGrainFit(ctx, kind, N, M) {
  const key = kind + N + 'x' + M; let t = kxGrainFits.get(key);
  if (t && t.ctx === ctx) return t.pat;
  if (t) { kxGrainFits.delete(key); kxGrainPx -= t.px; }
  const px = N * M; while (kxGrainFits.size && kxGrainPx + px > 3e6) { const k0 = kxGrainFits.keys().next().value; kxGrainPx -= kxGrainFits.get(k0).px; kxGrainFits.delete(k0); }
  const c = kxCanvas(N, M), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(kxGrainTile(kind, 640).c, 0, 0, N, M);
  t = { ctx, kind, N, M, pat: ctx.createPattern(c, 'repeat'), px }; c.width = c.height = 0;
  kxGrainFits.set(key, t); kxGrainPx += px; return t.pat;
}
// The kept size nearest to the one wanted, while that one is still too new to be worth making; null when
// it is there already, has been asked for often enough, or there is nothing to stand in for it.
const kxGrainAsk = new Map();
function kxGrainNear(ctx, kind, N, M) {
  const key = kind + N + 'x' + M, have = kxGrainFits.get(key); if (have && have.ctx === ctx) return null;
  const n = (kxGrainAsk.get(key) || 0) + 1; if (n > 5) { kxGrainAsk.clear(); return null; }
  if (kxGrainAsk.size > 40) kxGrainAsk.clear(); kxGrainAsk.set(key, n);
  let best = null, bd = 0.7; kxGrainFits.forEach((t) => { if (t.ctx !== ctx || t.kind !== kind) return; const d = Math.abs(Math.log(t.N / N)) + 0.3 * Math.abs(Math.log(t.M / t.N * N / M)); if (d < bd) { bd = d; best = t; } });
  return best;
}
// Lay the grain of a surface over a rectangle of it. sq squashes it for ground seen at a slant.
// path: true fills the path that is current instead of the rectangle.
function kxGrain(ctx, env, kind, x, y, w, h, a, sq) {
  const m = kxM(ctx); if (m.b || m.c) return;
  let want = KX_GRAIN[kind] * Math.abs(m.a); const fade = clamp((want - 80) / 80, 0, 1) * a; if (fade < 0.2) return;   // (too fine to see is not worth painting)
  const x0 = Math.max(x, env.x0), x1 = Math.min(x + w, env.x1), y0 = Math.max(y, env.y0), y1 = Math.min(y + h, env.y1); if (x1 <= x0 || y1 <= y0) return;
  while (want > 960) want /= 2;
  const N = Math.round(Math.pow(1.08, Math.round(Math.log(want) / Math.log(1.08)))), M = Math.max(16, Math.round(N * (sq || 1)));
  // (while the zoom turns the size is new every other frame: until it settles, the nearest size there is
  // is laid down scaled, instead of making and throwing away a picture each time)
  const near = kxGrainNear(ctx, kind, N, M), pat = near ? near.pat : kxGrainFit(ctx, kind, N, M), kx = near ? N / near.N : 1, ky = near ? M / near.M : 1;
  const ox = Math.round(m.e) % N, oy = Math.round(m.f) % M, ga = ctx.globalAlpha, sm = ctx.imageSmoothingEnabled;
  const px0 = Math.round(m.a * x0 + m.e), px1 = Math.round(m.a * x1 + m.e), py0 = Math.round(m.d * y1 + m.f), py1 = Math.round(m.d * y0 + m.f);
  if (near) { ctx.imageSmoothingEnabled = false; ctx.setTransform(kx, 0, 0, ky, ox, oy); } else ctx.setTransform(1, 0, 0, 1, ox, oy);
  ctx.globalAlpha = ga * fade; ctx.fillStyle = pat; ctx.fillRect((px0 - ox) / kx, (py0 - oy) / ky, (px1 - px0) / kx, (py1 - py0) / ky); ctx.imageSmoothingEnabled = sm;
  ctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f); ctx.globalAlpha = ga;
}

// ---- sunlight on a wall -----------------------------------------------------------------------
// What clear sun does to a front: the shade of a roofline across the way lying over the lower
// floors with its edge stepped by chimneys, a warm wash above it, and the short hard shadows that
// make a wall look built: under the cornice and the sills and beside every downpipe.
function kxSunWall(S, P, B, o) {
  const k = S.key; if (!k || k.hard < 0.3 || S.pal.dark > 0.5) return;
  const x = B.x, w = B.w, base = B.base, H = B.floors * B.fh + B.para, D = makeRng(Math.round(x * 31 + w * 7) + 977), sd = -k.dir, low = S.time === 'dusk' || S.time === 'dawn';
  // the roofline: a run of steps, wandering up and down round the middle of the wall
  const st = [], lvl = H * (low ? 0.34 + 0.2 * kxH(x, w) : 0.12 + 0.12 * kxH(x, w)), sl = low ? 0.11 * sd : 0.05 * sd; let X = x - 6;
  while (X < x + w + 6) { const ww = D.r(4, 9), hh = lvl + D.r(-0.09, 0.09) * H; st.push(X, hh, X + ww, hh); if (D.chance(0.5)) { const cx = X + ww * D.r(0.2, 0.7), cw = D.r(0.5, 0.9), ch = D.r(0.8, 1.6); st.splice(st.length - 2, 0, cx, hh, cx, hh + ch, cx + cw, hh + ch, cx + cw, hh); } X += ww; }
  const warm = rgba(k.col, low ? 0.2 : 0.1), cool = rgba(k.shade, low ? 0.34 : 0.2), wins = Object.keys(B.wins).map((q) => B.wins[q]).filter((q) => q.glass && !q.door);
  const shadeAt = (px) => { for (let i = 0; i < st.length - 2; i += 2) if (px >= st[i] && px <= st[i + 2]) return st[i + 1]; return lvl; };
  const roof = (ctx, a, b) => { ctx.moveTo(a, base); let on = false; for (let i = 0; i < st.length; i += 2) { const px = st[i], py = base + clamp(st[i + 1] + (px - x - w / 2) * sl, 0.4, H); if (px < a) continue; if (px > b) break; if (!on) { ctx.lineTo(a, py); on = true; } ctx.lineTo(px, py); if (i + 2 < st.length && st[i + 2] > b) { ctx.lineTo(b, py); } } ctx.lineTo(b, base); ctx.closePath(); };
  P.add({ x0: x, x1: x + w, layer: 0, draw(ctx, env) {
    const s = env.s, px = env.px; if (s < 0.8) return;
    const a = x, b = x + w;
    if (low) { ctx.fillStyle = warm; ctx.fillRect(Math.max(a, env.x0), Math.max(base, env.y0), Math.min(b, env.x1) - Math.max(a, env.x0), Math.min(base + H, env.y1) - Math.max(base, env.y0)); }
    ctx.fillStyle = cool; ctx.beginPath(); roof(ctx, a, b);
    if (s > 3.5 && !(o && o.style === 'glass')) {
      const hh = low ? 0.34 : 0.7, dx = sd * (low ? 0.4 : 0.22), ry = B.roofY - 0.14; // the cornice
      if (ry > env.y0 && ry - hh < env.y1) { ctx.moveTo(a, ry); ctx.lineTo(a, ry - hh); ctx.lineTo(b, ry - hh); ctx.lineTo(b, ry); ctx.closePath(); }
      if (s > 6) {
        const sh = low ? 0.16 : 0.3;
        for (let i = 0; i < wins.length; i++) { const q = wins[i]; if (q.x + q.w < env.x0 - 1 || q.x > env.x1 + 1 || q.y > env.y1 + 1 || q.y + q.h < env.y0 - 1) continue; if (q.y - base < shadeAt(q.x + q.w / 2) + (q.x - x - w / 2) * sl) continue;
          const y0 = q.y - 0.13; ctx.moveTo(q.x - 0.12, y0); ctx.lineTo(q.x - 0.12 + dx, y0 - sh); ctx.lineTo(q.x + q.w + 0.12 + dx, y0 - sh); ctx.lineTo(q.x + q.w + 0.12, y0); ctx.closePath();
        }
      }
      if (s > 9 && B.pipes) for (let i = 0; i < B.pipes.length; i++) { const q = B.pipes[i] + sd * 0.17; ctx.rect(q - 0.06, base, 0.12, B.floors * B.fh - 0.3); }
    }
    ctx.fill('nonzero'); void px;
  } });
  // the reveals: glass sits back in the wall, so the head and one side of every window are in shadow
  P.add({ x0: x, x1: x + w, layer: 1, draw(ctx, env) {
    if (env.s < 9) return; ctx.fillStyle = rgba(k.shade, 0.34); ctx.beginPath(); let any = false;
    for (let i = 0; i < wins.length; i++) { const q = wins[i]; if (q.x + q.w < env.x0 || q.x > env.x1 || q.y > env.y1 || q.y + q.h < env.y0) continue; any = true; const t = 0.12, r = 0.1; ctx.rect(q.x, q.y + q.h - t, q.w, t); if (k.dir < 0) ctx.rect(q.x, q.y, r, q.h - t); else ctx.rect(q.x + q.w - r, q.y, r, q.h - t); }
    if (any) ctx.fill();
  } });
}

// ---- the things that throw shadows ---------------------------------------------------------------
// The shared props are told about here, so each one's own drawing stays as it was.
{
  const flat = (P, y) => Math.abs((y || 0) - (P.groundY || 0)) < 0.35;
  const before = (name, f) => { const base = K[name]; if (!base) return; K[name] = function (S, P) { f.apply(null, arguments); return base.apply(this, arguments); }; };
  before('lamp', (S, P, x, h, zone, o) => { o = o || {}; if (!o.wall && (o.y === undefined || flat(P, o.y)) && h > 2) kxCast(S, P, x, 0.16, h, { y: o.y }); });
  before('bench', (S, P, x, o) => kxCast(S, P, x, 1.8, 0.8, { y: o && o.y, up: 0.3 }));
  before('table', (S, P, x, o) => { kxCast(S, P, x, 1.1, 0.75, { y: o && o.y, up: 0.6 }); if (o && o.umbrella) kxCast(S, P, x, 2.8, 2.7, { y: o.y, up: 2.3 }); });
  before('box', (S, P, x, y, w, h, col, o) => { if (flat(P, y) && h < 14 && w < 60 && !(o && (o.layer || o.selfLit))) kxCast(S, P, x + w / 2, w, Math.min(h, 7), { y }); });
  before('container', (S, P, x, y) => { if (flat(P, y)) kxCast(S, P, x + 3.05, 6.1, 2.6, { y }); });
  before('tower', (S, P, x, h, o) => { kxCast(S, P, x - 0.9, 0.2, h, { y: o && o.y }); kxCast(S, P, x + 0.9, 0.2, h, { y: o && o.y }); kxCast(S, P, x, 2.4, h + 2.2, { y: o && o.y, up: h }); });
  before('fence', (S, P, x0, x1, h, o) => { if (o && o.y !== undefined && !flat(P, o.y)) return; if (o && (o.kind === 'wall' || o.kind === 'board')) kxCast(S, P, (x0 + x1) / 2, x1 - x0, h, {}); });
}

// ---- light lying on the ground after dark ------------------------------------------------------
// Every lit window, shop front and lamp standing just behind a street is found once. On dry ground
// the low ones lay a patch of their light on the paving outside; on wet ground all of them run down
// toward you as long broken smears of colour, the way they do on a rainy street.
function kxGlowList(S, P) {
  if (P._glows) return P._glows;
  const L = P._glows = [];
  for (let i = 0; i < S.planes.length; i++) {
    const Q = S.planes[i]; if (Q.z < P.z - 0.1 || Q.z > P.z + 45 || Q.z > P.z * 1.25) continue;
    const gy = P._floor || 0;
    for (let j = 0; j < Q.openings.length; j++) { const op = Q.openings[j]; if (op.roof || !op.room || op.w > 40 || op.y < gy || op.y > gy + 22) continue; L.push({ Q, x: op.x, w: op.w, y: op.y - gy, h: op.h, op, col: op.tint || '#ffd98a' }); }
  }
  for (let i = 0; i < S.objects.length; i++) { const ob = S.objects[i]; if (ob.kind === 'lamp' && ob.plane && ob.plane.z >= P.z - 0.1 && ob.plane.z < P.z + 45) L.push({ Q: ob.plane, x: ob.x - 0.35, w: 0.7, y: ob.y - (P._floor || 0), h: 0.5, lamp: ob, col: ob.col || S.lampCol || '#ffe196' }); }
  // the higher a light, the fainter and the farther down its smear; only so many are worth drawing
  L.sort((a, b) => a.x - b.x); return L;
}
function kxGroundGlow(ctx, env, S, P, e, y, bot, wet, dark) {
  const L = kxGlowList(S, P); if (!L.length || y <= bot) return;
  const ga = ctx.globalAlpha, op0 = ctx.globalCompositeOperation; let on = false;
  for (let i = 0; i < L.length; i++) {
    const g = L[i], xa = kxOnX(e, P, g.x, g.Q.z), xb = kxOnX(e, P, g.x + g.w, g.Q.z), w = xb - xa; if (xb < env.x0 - 2 || xa > env.x1 + 2) continue;
    if (g.lamp ? !g.lamp.alive || g.lamp.on === false : !(S.rooms[g.op.room] && S.rooms[g.op.room].lit)) continue;
    if (!wet && (g.lamp || g.y > 2.4 || g.Q.z - P.z > 1)) continue;
    if (!on) { on = true; ctx.globalCompositeOperation = 'lighter'; }
    const pic = kxStripDown(g.col);
    if (wet) {
      const k = (P.z - e.ez) / Math.max(1, g.Q.z - e.ez), y1 = y - g.y * k * 0.55, len = (g.h + 1.6 + g.y * 0.5) * k * 1.25, top = Math.min(y, y1 + len * 0.35), low = y1 - len, a = wet * dark * (g.lamp ? 0.5 : 0.3) / (1 + g.y * 0.06), hh = top - low;
      // eight lengths, each a little out of line with the next and never quite still
      for (let b = 0; b < 8; b++) { const v0 = b / 8, v1 = (b + 1) / 8, ya = top - hh * v1, yb = top - hh * v0; if (yb < bot || ya > env.y1) continue; const jx = Math.sin(env.t * 1.3 + b * 2.3 + g.x) * 0.035 * (1 + b) + (kxH(g.x, b) - 0.5) * 0.09 * b, sh = 1 - b * 0.05 - 0.22 * kxH(g.x * 1.7, b); ctx.globalAlpha = ga * a * (b % 2 ? 0.5 : 0.95) * (0.8 + 0.2 * Math.sin(env.t * 2.1 + b * 4 + g.x)); ctx.drawImage(pic, 0, (1 - v1) * 96, 32, 12, xa + jx + w * (1 - sh) / 2, ya, w * sh, yb - ya); }
    } else {
      const d = P.z - e.ez, hh = ((e.ey - y) * 3.2) / Math.max(1, d - 3.2), gr = g.w * 0.16; if (y - hh > env.y1 || y < env.y0) continue;
      ctx.globalAlpha = ga * 0.42 * dark; ctx.drawImage(pic, xa - gr * 2, y - hh, w + gr * 4, hh);
    }
  }
  if (on) { ctx.globalCompositeOperation = op0; ctx.globalAlpha = ga; }
}
// A patch of light with soft sides: full along the top, fading to nothing at the bottom (row 0).
function kxStripDown(col) {
  const key = 'd' + col; let c = kxSprites[key]; if (c) return c;
  c = kxSprites[key] = kxCanvas(32, 96); const g = c.getContext('2d'), im = g.createImageData(32, 96), q = rgbOf(col);
  for (let j = 0; j < 96; j++) for (let i = 0; i < 32; i++) { const u = (j + 0.5) / 96, v = Math.min(i + 0.5, 31.5 - i) / 7, k = (j * 32 + i) * 4; im.data[k] = q[0]; im.data[k + 1] = q[1]; im.data[k + 2] = q[2]; im.data[k + 3] = Math.round(255 * smooth(u) * (0.4 + 0.6 * u) * smooth(v)); }
  g.putImageData(im, 0, 0); return c;
}
