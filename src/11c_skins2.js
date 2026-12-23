// ---------------------------------------------------------------------------
// The third batch of skins: their textures, and the paints whose picture changes as you watch
// (Living Damascus, Crucible, Floating Ink, Black Opal, Clockwork).
//
// How a changing paint works: once, a tile is worked out in which every pixel has a level (which of
// 32 shades it is: the shape of the metal) and a phase (when its turn comes: 1024 steps). Then each
// frame every pixel just looks up its colour in a table, at its own phase minus the clock. No maths
// per pixel, no blur, no gradients: about a third of a millisecond.
// ---------------------------------------------------------------------------
const CYC_KINDS = {}; // kind: { w, h, res, period (seconds), field(R, w, h) -> (x, y, o: [phase 0..1, level 0..1]), pal(level, phase, out) }
const _cyc = {};
function cycTile(p, time) {
  const D = CYC_KINDS[p.cyc]; if (!D) return null;
  let C = _cyc[p.cyc];
  if (D.draw) { // a paint that draws itself (the clockwork)
    if (!C) { C = _cyc[p.cyc] = { cv: document.createElement('canvas'), at: null, S: null }; C.cv.width = D.w * D.res; C.cv.height = D.h * D.res; C.cv._res = D.res; C.x = C.cv.getContext('2d'); C.S = D.make(D.w, D.h, D.res); }
    const k = Math.round(time * 30); if (C.at !== k) { C.at = k; D.draw(C.x, C.S, k / 30, D.w, D.h, D.res); }
    return C.cv;
  }
  if (!C) {
    const W = D.w * D.res, H = D.h * D.res, R = makeRng(hashStr('cyc' + p.cyc)), f = D.field(R, D.w, D.h), o = [0, 0], ph = new Uint16Array(W * H), lv = new Uint16Array(W * H), lut = new Uint32Array(32 * 1024), c = [0, 0, 0];
    for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) { f((x + 0.5) / D.res, (y + 0.5) / D.res, o); ph[k] = Math.floor((o[0] - Math.floor(o[0])) * 1024) & 1023; lv[k] = clamp(Math.round(o[1] * 31), 0, 31) << 10; }
    for (let l = 0; l < 32; l++) for (let q = 0; q < 1024; q++) { D.pal(l / 31, q / 1024, c); lut[(l << 10) | q] = (255 << 24 | clamp(c[2], 0, 255) << 16 | clamp(c[1], 0, 255) << 8 | clamp(c[0], 0, 255)) >>> 0; }
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv._res = D.res; const x = cv.getContext('2d'), img = x.createImageData(W, H);
    C = _cyc[p.cyc] = { cv, x, img, d: new Uint32Array(img.data.buffer), ph, lv, lut, at: -1 };
  }
  const s = Math.floor(((time / D.period) % 1) * 1024) & 1023;
  if (s !== C.at) { C.at = s; const d = C.d, ph = C.ph, lv = C.lv, lut = C.lut; for (let i = 0, n = d.length; i < n; i++) d[i] = lut[lv[i] | ((ph[i] - s) & 1023)]; C.x.putImageData(C.img, 0, 0); }
  return C.cv;
}
// A bump centred on c, half width w, on a circle of length 1.
const cyBump = (u, c, w) => { let d = Math.abs(u - c); d = Math.min(d, 1 - d) / w; return d >= 1 ? 0 : (1 - d * d) * (1 - d * d); };
// The Damascus layers (the same forging as the Damascus skins): brightness of the layer, and where in the stack it is.
function cyLayers(R, w, h) {
  const W1 = stFbm(R, w, h, 48, 3), W2 = stFbm(R, w, h, 20, 3), Fn = stNoise(R, w, h, 0.8), Dr = stCells(R, w, h, 5, 3, 0.4);
  return (X, Y, o) => {
    const q = Dr.q(X, Y), c = Dr.P[q.i], eye = Math.exp(-q.d * q.d / 40) * 7, f = Y * ST_DAM + (W1(X, Y) - 0.5) * 34 + (W2(X, Y) - 0.5) * 9 + 2.2 * Math.sin(X * TAU / 32) + eye * (c.v * 2.4 - 1.2);
    const band = 0.5 + 0.5 * Math.sin(f * 1.35), fine = 0.5 + 0.5 * Math.sin(f * 4.05 + 1.3); let t = Math.pow(band, 1.6) * 0.75 + fine * 0.25; t = smooth((t - 0.15) / 0.75);
    o[0] = (f * 1.35) / TAU; o[1] = clamp(t * 0.94 + (Fn(X, Y) - 0.5) * 0.1 + 0.03, 0, 1);
  };
}
// Living Damascus: polished steel, and through its layers a slow wave of peacock colour (teal, royal
// blue, violet, a breath of gold) that climbs from one layer to the next.
CYC_KINDS.living = { w: 128, h: 96, res: 3, period: 14,
  field: (R, w, h) => { const L = cyLayers(R, w, h), H = stFbm(R, w, h, 64, 2); return (X, Y, o) => { L(X, Y, o); o[0] = o[0] / 6 + H(X, Y) * 1.5 + X / w; }; },
  pal: (() => { const S = [[0, [150, 162, 176]], [0.1, [120, 150, 172]], [0.24, [20, 190, 190]], [0.4, [38, 104, 236]], [0.55, [122, 62, 240]], [0.68, [214, 74, 200]], [0.78, [240, 172, 90]], [0.88, [176, 176, 172]], [1, [150, 162, 176]]], c = [0, 0, 0]; return (l, u, o) => { stRamp(S, u, c); const w = smooth((u - 0.06) / 0.16) * (1 - smooth((u - 0.8) / 0.12)), k = 0.1 + 0.9 * l, g = Math.pow(l, 5) * (52 + 26 * w); o[0] = lerp(26, 12, w) * (1 - l) + c[0] * k * l + g; o[1] = lerp(30, 14, w) * (1 - l) + c[1] * k * l + g; o[2] = lerp(36, 40, w) * (1 - l) + c[2] * k * l + g; }; })() };
// Crucible: the same steel still hot from the forge. Heat rolls along the rifle: layers go from grey
// to cherry, orange and straw-white, then cool behind it.
CYC_KINDS.crucible = { w: 128, h: 96, res: 3, period: 9,
  field: (R, w, h) => { const L = cyLayers(R, w, h), H = stFbm(R, w, h, 42, 3); return (X, Y, o) => { L(X, Y, o); const f = o[0]; o[0] = X / w + (H(X, Y) - 0.5) * 1.15 + 0.035 * Math.sin(f * TAU); }; },
  pal: (() => { const S = [[0, [0, 0, 0]], [0.22, [92, 10, 4]], [0.45, [206, 44, 8]], [0.65, [255, 124, 20]], [0.84, [255, 206, 92]], [1, [255, 248, 206]]], c = [0, 0, 0]; return (l, u, o) => { const h = cyBump(u, 0.42, 0.4), T = h * (0.34 + 0.74 * l), s = 1 - smooth(T / 0.5) * 0.8; stRamp(S, clamp(T, 0, 1), c); const g = 24 + 108 * l * l + 34 * Math.pow(l, 6); o[0] = g * s * 0.98 + c[0]; o[1] = g * s + c[1]; o[2] = g * s * 1.08 + c[2]; }; })() };
// Floating Ink: ink dropped on still water. Rings of indigo and one of vermilion on rice paper open
// out slowly, bending round each other.
CYC_KINDS.ink = { w: 128, h: 96, res: 3, period: 26,
  field: (R, w, h) => { const H = stFbm(R, w, h, 44, 2), Wx = stFbm(R, w, h, 30, 3), Wy = stFbm(R, w, h, 30, 3), P = stNoise(R, w, h, 0.9), P2 = stFbm(R, w, h, 5, 2); return (X, Y, o) => { const x = X + (Wx(X, Y) - 0.5) * 34, y = Y + (Wy(X, Y) - 0.5) * 34; o[0] = H(x, y) * 5.2; o[1] = 0.5 + (P(X, Y) - 0.5) * 0.5 + (P2(X, Y) - 0.5) * 0.7; }; },
  pal: (l, u, o) => { const e = (a, b) => smooth((u - a) / 0.012) * (1 - smooth((u - b) / 0.012)), g = (l - 0.5) * 16; const I = Math.max(e(0.02, 0.26) * (0.8 + 0.2 * smooth((u - 0.02) / 0.2)), e(0.31, 0.345) * 0.85, e(0.4, 0.418) * 0.6, e(0.8, 0.9) * 0.9), V = e(0.58, 0.635), W = e(0.9, 0.99) * 0.28 + e(0.455, 0.56) * 0.12; o[0] = 238 + g; o[1] = 230 + g; o[2] = 213 + g; const mx = (r, q, b, a) => { o[0] += (r + g * 0.6 - o[0]) * a; o[1] += (q + g * 0.6 - o[1]) * a; o[2] += (b + g * 0.6 - o[2]) * a; }; mx(92, 104, 132, W); mx(20, 22, 38, I); mx(204, 58, 36, V); } };
// Black Opal: dark stone full of thin plates that each throw one colour at a time: green, blue and
// violet, with now and then a flash of fire red.
CYC_KINDS.opal = { w: 128, h: 96, res: 3, period: 22,
  field: (R, w, h) => {
    const C = stCells(R, w, h, 11, 8, 0.45), B = stCells(R, w, h, 5, 4, 0.45), Wx = stFbm(R, w, h, 14, 2), Wy = stFbm(R, w, h, 14, 2), S = stFbm(R, w, h, 26, 3), F = stNoise(R, w, h, 1.4), H = stFbm(R, w, h, 56, 2);
    return (X, Y, o) => { const x = X + (Wx(X, Y) - 0.5) * 8, y = Y + (Wy(X, Y) - 0.5) * 8, q = C.q(x, y), a = stHash2(q.i, q.i, 3) * Math.PI, v = C.P[q.i].v, e = q.e, st = 0.5 + 0.5 * Math.sin((X * Math.cos(a) + Y * Math.sin(a)) * 3.4), cx = C.P[q.i].x, cy = C.P[q.i].y, b = B.q(x, y);
      o[0] = v * 0.42 + H(cx, cy) * 1.9 + (stWrap(X - cx, w) * Math.cos(a) + stWrap(Y - cy, h) * Math.sin(a)) * 0.012; // (each plate leans its own way, so its colour runs across it)
      o[1] = clamp((0.3 + 0.75 * v) * (0.42 + 0.58 * smooth(e / 0.9)) * (0.72 + 0.28 * st) * (0.25 + 0.75 * smooth((S(X, Y) - 0.26) / 0.2)) * (0.86 + 0.28 * F(X, Y)) + 0.08 * smooth(b.e / 6), 0, 1); };
  },
  pal: (() => { const S = [[0, [14, 40, 90]], [0.12, [20, 90, 200]], [0.26, [20, 200, 210]], [0.4, [40, 235, 130]], [0.5, [150, 240, 70]], [0.56, [255, 190, 40]], [0.62, [255, 70, 50]], [0.7, [235, 50, 150]], [0.8, [130, 60, 235]], [0.9, [40, 60, 190]], [1, [14, 40, 90]]], c = [0, 0, 0]; return (l, u, o) => { stRamp(S, u, c); const on = 0.46 + 0.54 * (0.5 + 0.5 * Math.sin((u * 3 + 0.1) * TAU)), k = Math.pow(l, 1.15) * on * 1.12, g = Math.pow(Math.max(0, l * on - 0.55), 2) * 330; o[0] = 9 + 12 * l + c[0] * k + g; o[1] = 11 + 14 * l + c[1] * k + g; o[2] = 20 + 24 * l + c[2] * k + g; }; })() };
// Clockwork: a watch movement under the skin. Brass and steel wheels, cut to mesh, turn on ruby
// bearings over a plate polished in overlapping circles.
CYC_KINDS.clockwork = { w: 128, h: 96, res: 3, draw: (g, S, t, w, h, res) => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(S.plate, 0, 0);
    S.G.forEach((q) => { const r = q.r + 2.4, rot = q.rot + q.w * t; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const X = q.x + dx, Y = q.y + dy; if (X + r < 0 || X - r > w || Y + r < 0 || Y - r > h) continue; g.setTransform(res, 0, 0, res, X * res, Y * res); g.globalAlpha = 0.42; g.drawImage(q.shade, 0.7 - r, 1.1 - r, r * 2, r * 2); g.globalAlpha = 1; g.save(); g.rotate(rot); g.drawImage(q.cv, -r, -r, r * 2, r * 2); g.restore(); g.drawImage(q.top, -r, -r, r * 2, r * 2); } });
  },
  make: (w, h, res) => {
    const R = makeRng(4242), mk = (a, b) => { const c = document.createElement('canvas'); c.width = Math.ceil(a); c.height = Math.ceil(b); return c; }, plate = mk(w * res, h * res), x = plate.getContext('2d'); x.scale(res, res);
    x.fillStyle = '#2a3442'; x.fillRect(0, 0, w, h);
    for (let j = 0; j < 12; j++) for (let i = 0; i < 16; i++) { const cx = i * 8 + (j & 1) * 4, cy = j * 8; txRep(x, w, h, () => { if (cx < -8 || cy < -8) return; const g = gdConic(x, R.r(0.4, 0.7), cx, cy, 5.6); g.addColorStop(0, '#62738a'); g.addColorStop(0.15, '#2b3645'); g.addColorStop(0.35, '#2b3646'); g.addColorStop(0.5, '#58697f'); g.addColorStop(0.65, '#2b3645'); g.addColorStop(0.85, '#1f2733'); g.addColorStop(1, '#62738a'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 5.6, 0, TAU); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 0.2; x.stroke(); }); }
    // the train: each wheel is set against the one before it, at the angle and with the teeth that make them mesh
    const M = 1.05, wheel = (N, kind) => { const r = (M * N) / 2; return { N, kind, r }; }, G = [], put = (q, x0, y0, w0, rot) => { Object.assign(q, { x: ((x0 % w) + w) % w, y: ((y0 % h) + h) % h, px: x0, py: y0, w: w0, rot }); G.push(q); return q; };
    const mesh = (A, q, an, gap) => { const d = A.r + q.r + (gap || 0), rot = an + Math.PI - (Math.PI - (an - A.rot) * A.N) / q.N; return put(q, A.px + Math.cos(an) * d, A.py + Math.sin(an) * d, -A.w * A.N / q.N, rot); };
    const a = put(wheel(40, 0), 24, 26, 0.16, 0), b = mesh(a, wheel(14, 1), 0.35), c = put(wheel(34, 2), b.px, b.py, b.w, 0.3); const d = mesh(c, wheel(16, 1), 0.75), e = put(wheel(30, 0), d.px, d.py, d.w * 0.5, 0.1); mesh(e, wheel(12, 1), 2.2); mesh(e, wheel(22, 2), -0.9); const f = mesh(a, wheel(24, 2), 1.75); mesh(f, wheel(12, 1), 0.7); const k = put(wheel(26, 0), 20, 78, -0.2, 0); mesh(k, wheel(12, 1), 0.2);
    [36, 30, 26, 30, 22, 18, 22, 16, 14, 14, 12, 12].forEach((N, i) => { const q = wheel(N, i % 3); for (let n = 0; n < 300; n++) { const X = R.r(0, w), Y = R.r(0, h); if (G.every((o) => txWrapDist(o.x, o.y, X, Y, w, h) > (o.r + q.r) * (N > 24 ? 0.74 : 0.86))) { put(q, X, Y, (i % 2 ? -1 : 1) * 5 / N, R.r(0, 6)); break; } } }); // more wheels, on the levels above and below
    G.sort((p, q) => q.r - p.r);
    const COL = [['#f3d58a', '#c1913a', '#7a5316'], ['#dfe5ec', '#98a3b0', '#4b5563'], ['#e8b089', '#b36b3f', '#6b3517']];
    G.forEach((q) => {
      const r = q.r + 2.4, z = res * 1.15, S = [mk(r * 2 * z, r * 2 * z), mk(r * 2 * z, r * 2 * z), mk(r * 2 * z, r * 2 * z)], C = COL[q.kind], sp = q.N > 24 ? 5 : q.N > 18 ? 4 : 0, ro = q.r + M * 0.95, ri = q.r - M * 1.15, rim = q.r - M * 1.15 - Math.max(0.9, q.r * 0.13), hub = Math.max(1.5, q.r * 0.2);
      S.slice(0, 2).forEach((cv, s) => {
        const g = cv.getContext('2d'); g.scale(z, z); g.translate(r, r); g.beginPath();
        for (let i = 0; i < q.N; i++) { const p0 = TAU / q.N, m = i * p0; [[ri, -0.36], [q.r, -0.27], [ro, -0.11], [ro, 0.11], [q.r, 0.27], [ri, 0.36]].forEach((v) => g.lineTo(Math.cos(m + v[1] * p0) * v[0], Math.sin(m + v[1] * p0) * v[0])); } g.closePath();
        if (sp) for (let i = 0; i < sp; i++) { const a0 = (i / sp) * TAU + 0.16, a1 = ((i + 1) / sp) * TAU - 0.16, h2 = hub * 1.35; g.moveTo(Math.cos(a0) * rim, Math.sin(a0) * rim); g.arc(0, 0, rim, a0, a1); g.arc(0, 0, h2, a1 - 0.12, a0 + 0.12, true); g.closePath(); }
        if (s) { g.fillStyle = '#05070c'; g.fill('evenodd'); return; }
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, ro); gr.addColorStop(0, C[0]); gr.addColorStop(0.55, C[1]); gr.addColorStop(0.8, C[0]); gr.addColorStop(1, C[1]); g.fillStyle = gr; g.fill('evenodd'); g.lineWidth = 0.22; g.strokeStyle = 'rgba(20,10,0,0.75)'; g.stroke();
        g.strokeStyle = 'rgba(40,20,0,0.3)'; g.lineWidth = 0.12; for (let k2 = 1; k2 < 4; k2++) { g.beginPath(); g.arc(0, 0, lerp(rim, ri, k2 / 4), 0, TAU); g.stroke(); } g.fillStyle = C[1]; g.beginPath(); g.arc(0, 0, hub, 0, TAU); g.fill(); g.strokeStyle = 'rgba(20,10,0,0.6)'; g.stroke();
      });
      // what does not turn: the light across the wheel, and its jewel
      const g = S[2].getContext('2d'); g.scale(z, z); g.translate(r, r); g.save(); g.beginPath(); g.arc(0, 0, ro, 0, TAU); if (sp) { g.moveTo(rim, 0); g.arc(0, 0, rim, 0, TAU, true); } g.clip(); const cg = gdConic(g, -2.4, 0, 0, ro); [[0, 'rgba(255,255,255,0.42)'], [0.09, 'rgba(255,255,255,0)'], [0.25, 'rgba(0,0,0,0.26)'], [0.42, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,0.24)'], [0.58, 'rgba(255,255,255,0)'], [0.75, 'rgba(0,0,0,0.3)'], [0.91, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0.42)']].forEach((v) => cg.addColorStop(v[0], v[1])); g.fillStyle = cg; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
      const jr = hub * 0.62, jg = g.createRadialGradient(-jr * 0.35, -jr * 0.4, 0, 0, 0, jr); jg.addColorStop(0, '#ffb0c0'); jg.addColorStop(0.4, '#d81f4a'); jg.addColorStop(1, '#5a0618'); g.fillStyle = jg; g.beginPath(); g.arc(0, 0, jr, 0, TAU); g.fill(); g.strokeStyle = '#f0d592'; g.lineWidth = jr * 0.3; g.stroke();
      q.cv = S[0]; q.shade = S[1]; q.top = S[2];
    });
    // blued screws on the plate, where no wheel covers them
    for (let i = 0, n = 0; i < 300 && n < 7; i++) { const cx = R.r(0, w), cy = R.r(0, h); if (!G.every((q) => txWrapDist(q.x, q.y, cx, cy, w, h) > q.r + 3)) continue; n++; txRep(x, w, h, () => gdScrew(x, cx, cy, 1.7, 'slot', cx, '#2c58c8')); }
    return { plate, G };
  } };

// ---- still textures ----------------------------------------------------------------------------------
// Meteorite: cut, polished and etched iron from space. Long crystals crossing at set angles, each
// catching the light its own way, with bright hairlines between them.
PAT_KINDS.meteor = [128, 96, (x, w, h, R) => {
  x.fillStyle = '#6d747d'; x.fillRect(0, 0, w, h);
  const A = [0.12, 0.12 + Math.PI / 3, 0.12 + 2 * Math.PI / 3, 0.62], T = [[178, 186, 196], [104, 112, 122], [142, 150, 160], [82, 89, 98]];
  for (let i = 0; i < 250; i++) {
    const k = i % 9 === 8 ? 3 : i % 3, an = A[k], L = R.r(14, 60) * (i < 90 ? 1 : 0.6), W = R.r(1.1, 3.4) * (i < 90 ? 1 : 0.7), cx = R.r(0, w), cy = R.r(0, h), v = R.r(-20, 20), c = T[k];
    txRep(x, w, h, () => { x.translate(cx, cy); x.rotate(an); const g = x.createLinearGradient(-L / 2, 0, L / 2, 0); g.addColorStop(0, stCss([c[0] + v, c[1] + v, c[2] + v])); g.addColorStop(1, stCss([c[0] - v, c[1] - v, c[2] - v])); x.fillStyle = g; x.beginPath(); x.moveTo(-L / 2, -W / 2); x.lineTo(L / 2 - W * 0.6, -W / 2); x.lineTo(L / 2, W / 2); x.lineTo(-L / 2 + W * 0.6, W / 2); x.closePath(); x.fill(); x.lineWidth = 0.28; x.strokeStyle = 'rgba(232,238,245,0.75)'; x.stroke(); x.beginPath(); x.moveTo(-L / 2 + W * 0.6, W / 2 + 0.24); x.lineTo(L / 2, W / 2 + 0.24); x.strokeStyle = 'rgba(24,28,34,0.6)'; x.stroke();
      if (W > 2.2) { x.strokeStyle = 'rgba(30,34,40,0.16)'; x.lineWidth = 0.12; x.beginPath(); for (let q = -L / 2 + 2; q < L / 2 - 2; q += 0.9) { x.moveTo(q, -W / 2 + 0.3); x.lineTo(q + 0.5, W / 2 - 0.3); } x.stroke(); } });
  }
  for (let i = 0; i < 5; i++) { const cx = R.r(0, w), cy = R.r(0, h), pts = txBlob(R, cx, cy, R.r(1.6, 3.4), R.r(1.2, 2.2), 9, 0.3, R.r(0, 3)); txRep(x, w, h, () => { x.fillStyle = '#3a3229'; txRound(x, pts); x.fill(); x.strokeStyle = 'rgba(214,190,140,0.7)'; x.lineWidth = 0.3; x.stroke(); }); } // troilite, bronze coloured
}];
// Mokume: sheets of copper, silver and dark bronze forged into one block, carved and hammered flat,
// so the layers come out like the grain of a tree.
PAT_KINDS.mokume = [128, 96, (x, w, h, R, p, res) => {
  const H = stFbm(R, w, h, 40, 3), Wd = stFbm(R, w, h, 14, 2), Fn = stNoise(R, w, h, 0.8), Ln = stNoise(R, w, h, 2), C = stCells(R, w, h, 4, 3, 0.45);
  const M = [[196, 108, 66], [226, 222, 214], [92, 52, 38], [214, 134, 92], [58, 36, 32], [178, 178, 180], [204, 116, 74], [120, 68, 46]];
  stShade(x, w, h, res, (X, Y, o) => {
    const q = C.q(X, Y), k = Math.exp(-q.d * q.d / 60) * 2.6, f = H(X, Y * 2) * 21 + (Wd(X, Y * 2) - 0.5) * 3 + k * 1.6 + 8 * Y / h, i = Math.floor(f), u = f - i, c = M[((i % 8) + 8) % 8], b = M[(((i + 1) % 8) + 8) % 8], e = smooth((u - 0.86) / 0.14), rim = smooth(u / 0.1) * Math.exp(-u / 0.2) * 44 - smooth((1 - u) / 0.1) * Math.exp(-(1 - u) / 0.2) * 40, n = (Fn(X, Y) - 0.5) * 12 + (Ln(X * 0.2, Y * 2) - 0.5) * 10 + rim;
    o[0] = lerp(c[0], b[0], e) + n; o[1] = lerp(c[1], b[1], e) + n; o[2] = lerp(c[2], b[2], e) + n * 0.9;
  });
}, { res: ST_RES }];
// Dragonhide: heavy overlapping scales, each with a ridge, dark at the root and hot at the tip.
PAT_KINDS.hide = [128, 96, (x, w, h, R) => {
  x.fillStyle = '#120404'; x.fillRect(0, 0, w, h); const W = 12.8, H = 9.6, H2 = stFbm(R, w, h, 48, 2);
  for (let i = 0; i < 20; i++) for (let j = 0; j < 10; j++) { // (columns laid from the muzzle back, so every tip lies over the next)
    const ii = 19 - i, cx = ii * W / 2, cy = j * H + (ii & 1 ? H / 2 : 0), v = H2(cx, cy), hot = smooth((v - 0.36) / 0.3), sz = 1 + R.r(-0.06, 0.06);
    const c0 = stMix([34, 8, 8], [70, 10, 8], hot), c1 = stMix([92, 14, 14], [206, 40, 18], hot), c2 = stMix([170, 44, 26], [255, 150, 50], hot);
    txRep(x, w, h, () => {
      x.translate(cx, cy); x.scale(sz, sz); x.beginPath(); x.moveTo(-W * 0.62, 0); x.bezierCurveTo(-W * 0.45, -H * 0.62, W * 0.1, -H * 0.62, W * 0.52, 0); x.bezierCurveTo(W * 0.1, H * 0.62, -W * 0.45, H * 0.62, -W * 0.62, 0); x.closePath();
      x.save(); x.translate(0.7, 0.9); x.fillStyle = 'rgba(0,0,0,0.5)'; x.fill(); x.restore();
      const g = x.createLinearGradient(-W * 0.5, 0, W * 0.52, 0); g.addColorStop(0, stCss(c0)); g.addColorStop(0.6, stCss(c1)); g.addColorStop(1, stCss(c2)); x.fillStyle = g; x.fill();
      x.save(); x.clip(); x.fillStyle = 'rgba(0,0,0,0.34)'; x.fillRect(-W, 0.12, W * 2, H); x.fillStyle = 'rgba(255,220,180,0.13)'; x.fillRect(-W, -H, W * 2, H - 0.1); x.strokeStyle = 'rgba(0,0,0,0.22)'; x.lineWidth = 0.25; x.beginPath(); for (let k = 1; k < 5; k++) { x.moveTo(-W * 0.4, k * 0.4); x.quadraticCurveTo(0, k * 1.0, W * 0.4, k * 0.36); x.moveTo(-W * 0.4, -k * 0.4); x.quadraticCurveTo(0, -k * 1.0, W * 0.4, -k * 0.36); } x.stroke(); x.restore();
      x.strokeStyle = stCss(c2, 0.9); x.lineWidth = 0.42; x.beginPath(); x.moveTo(-W * 0.2, -H * 0.44); x.bezierCurveTo(W * 0.1, -H * 0.42, W * 0.34, -H * 0.2, W * 0.5, 0); x.stroke(); x.strokeStyle = 'rgba(255,214,150,0.5)'; x.lineWidth = 0.3; x.beginPath(); x.moveTo(-W * 0.3, 0); x.lineTo(W * 0.46, 0); x.stroke();
    });
  }
}];
// Leaf Litter: a forest floor in October. Oak, birch and beech leaves lying over each other, each with
// its veins and its shadow.
PAT_KINDS.leaves = [128, 96, (x, w, h, R) => {
  x.fillStyle = '#2a1f14'; x.fillRect(0, 0, w, h); const cols = ['#8a5a28', '#5f4320', '#a8752f', '#6d6a34', '#7a3f1c', '#4b4a26', '#b98a45', '#3f3018', '#93502a'];
  for (let i = 0; i < 250; i++) { const cx = R.r(0, w), cy = R.r(0, h); x.strokeStyle = R.pick(['#40301c', '#1c140c', '#5a4428']); x.lineWidth = R.r(0.3, 0.8); const an = R.r(0, TAU), l = R.r(3, 9); txRep(x, w, h, () => { x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(an) * l, cy + Math.sin(an) * l); x.stroke(); }); }
  for (let i = 0; i < 120; i++) {
    const cx = R.r(0, w), cy = R.r(0, h), L = R.r(5.5, 9.5) * (i < 60 ? 1.15 : 0.95), an = R.r(0, TAU), kind = i % 3, col = R.pick(cols), dk = mix(col, '#000000', 0.4), lt = mix(col, '#ffe2a0', 0.3), W = L * (kind === 0 ? 0.5 : kind === 1 ? 0.62 : 0.46), half = (s) => { const o = []; for (let k = 0; k <= 22; k++) { const u = k / 22; let v = Math.pow(Math.sin(Math.PI * Math.pow(u, kind === 1 ? 0.62 : 0.8)), 0.85); if (kind === 0) v *= 0.7 + 0.42 * Math.cos(u * TAU * 3.5 + 0.6); else if (kind === 1) v *= 1 + 0.09 * (k & 1 ? 1 : -1); o.push([(u - 0.5) * 2 * L, s * v * W]); } return o; };
    const top = half(-1), bot = half(1).reverse(), trace = () => { x.beginPath(); top.concat(bot).forEach((q, k) => (k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath(); };
    txRep(x, w, h, () => {
      x.translate(cx, cy); x.save(); x.translate(0.7, 1.0); x.rotate(an); trace(); x.fillStyle = 'rgba(8,5,2,0.5)'; x.fill(); x.restore(); x.rotate(an); trace(); x.fillStyle = col; x.fill();
      x.save(); x.clip(); x.fillStyle = Math.sin(an + 0.8) > 0 ? rgba(lt, 0.45) : rgba(dk, 0.45); x.fillRect(-L, -W * 1.4, L * 2, W * 1.4); x.strokeStyle = rgba(dk, 0.75); x.lineWidth = 0.22; x.beginPath(); for (let k = 0; k < 6; k++) { const u = -L * 0.8 + k * L * 0.29; x.moveTo(u, 0); x.lineTo(u + L * 0.32, -W); x.moveTo(u, 0); x.lineTo(u + L * 0.32, W); } x.stroke(); x.restore();
      x.strokeStyle = rgba(lt, 0.9); x.lineWidth = 0.34; x.beginPath(); x.moveTo(-L * 1.22, 0); x.lineTo(L * 0.9, 0); x.stroke(); trace(); x.strokeStyle = rgba(dk, 0.9); x.lineWidth = 0.2; x.stroke();
    });
  }
}];
// Cobalt Fang: torn black stripes with a lit blue edge over deep cobalt that fades and flares.
PAT_KINDS.fang = [128, 96, (x, w, h, R, p, res) => {
  const F = stFbm(R, w, h, 32, 3), W = stFbm(R, w, h, 48, 2), Br = stFbm(R, w, h, 18, 3), J = stFbm(R, w, h, 2.4, 2), G = stFbm(R, w, h, 26, 3), S = [[0, [14, 32, 96]], [0.35, [22, 66, 186]], [0.65, [46, 128, 246]], [1, [150, 216, 255]]], c = [0, 0, 0];
  stShade(x, w, h, res, (X, Y, o) => {
    const sn = Math.sin((X / 16 + Y / 24) * TAU + (W(X, Y) - 0.5) * 10 + (F(X, Y) - 0.5) * 5) + (J(X, Y) - 0.5) * 0.7, th = 0.05 + (1 - smooth((Br(X, Y) - 0.36) / 0.12)) * 1.6, k = sn - th, blk = clamp(k * 7 + 0.5, 0, 1), edge = Math.exp(-Math.pow((k + 0.16) / 0.11, 2)), g = clamp((G(X, Y) - 0.26) / 0.5, 0, 1);
    stRamp(S, clamp(g * 0.85 + edge * 0.35, 0, 1), c); const n = (J(Y, X) - 0.5) * 16; o[0] = lerp(c[0] + n, 7 + n * 0.3, blk); o[1] = lerp(c[1] + n, 10 + n * 0.3, blk); o[2] = lerp(c[2] + n, 20 + n * 0.4, blk);
  });
}, { res: ST_RES }];
// Ice Shelf: plates of sea ice from the air. Flat facets in white, ice blue and deep water, each lit
// across its face, with a bright broken edge.
PAT_KINDS.shards = [128, 96, (x, w, h, R, p, res) => {
  const C = stCells(R, w, h, 7, 6, 0.48), M = stCells(R, w, h, 17, 13, 0.48), S = stFbm(R, w, h, 40, 2), Fn = stNoise(R, w, h, 1), T = [[236, 244, 250], [196, 218, 234], [138, 176, 206], [70, 112, 152], [28, 54, 88]];
  stShade(x, w, h, res, (X, Y, o) => {
    let q = C.q(X, Y); const P = C.P[q.i], big = S(P.x, P.y) > 0.5; let i = q.i, e = q.e, ux = q.ux, uy = q.uy, v = P.v, cx = P.x, cy = P.y; if (!big) { const m = M.q(X, Y), e0 = e; i = m.i + 100; v = M.P[m.i].v; cx = M.P[m.i].x; cy = M.P[m.i].y; e = Math.min(e0, m.e); if (m.e < e0) { ux = m.ux; uy = m.uy; } else { ux = q.ux; uy = q.uy; } }
    const c = T[Math.floor(v * 4.99)], a = stHash2(i, i, 5) * TAU, sl = (stWrap(X - cx, w) * Math.cos(a) + stWrap(Y - cy, h) * Math.sin(a)) * (big ? 2.6 : 4), lit = -(ux * ST_L[0] + uy * ST_L[1]), ed = Math.exp(-e / 0.4), n = (Fn(X, Y) - 0.5) * 8; // (which way the nearest edge faces decides whether it shines)
    const k = sl + n - ed * lit * 80; o[0] = c[0] + k; o[1] = c[1] + k; o[2] = c[2] + k * 0.9; if (e < 0.16) { o[0] *= 0.55; o[1] *= 0.65; o[2] *= 0.78; }
  });
}, { res: ST_RES }];
// Charred Cedar: boards burnt black until the surface cracks into scales, then oiled.
PAT_KINDS.char = [128, 96, (x, w, h, R, p, res) => {
  const C = stCells(R, w, h, 12, 18, 0.42), Wx = stFbm(R, w, h, 20, 2), Wy = stFbm(R, w, h, 26, 2), G = stNoise(R, w, h, 1.2), B = stFbm(R, w, h, 34, 2), Fn = stNoise(R, w, h, 0.8);
  stShade(x, w, h, res, (X, Y, o) => {
    const q = C.q(X + (Wx(X, Y) - 0.5) * 9, Y + (Wy(X, Y) - 0.5) * 7), e = q.e, dome = 1 - Math.exp(-e / 1.1), lit = clamp(-(q.ux * ST_L[0] + q.uy * ST_L[1]) * Math.exp(-e / 1.3), -1, 1), gr = (G(X * 0.12, Y * 1.4) - 0.5) * 22 + (Fn(X, Y) - 0.5) * 8, sil = smooth((B(X, Y) - 0.42) / 0.3), br = Math.exp(-e / 0.5);
    const l = 20 + 26 * dome + (30 + 34 * sil) * Math.max(0, lit) * dome + gr * dome - 10 * Math.max(0, -lit); o[0] = l * 1.0 + br * 14; o[1] = l * 1.02 + br * 3; o[2] = l * 1.1 - br * 6; if (e < 0.22) { o[0] = 10; o[1] = 7; o[2] = 6; }
  });
}, { res: ST_RES }];
// Tweed: herringbone cloth. Yarn by yarn, turning at every rib, with flecks of rust, blue and straw.
PAT_KINDS.tweed = [96, 96, (x, w, h, R, p) => {
  const C = p.cols; x.fillStyle = C[1]; x.fillRect(0, 0, w, h); x.lineCap = 'round';
  for (let c = 0; c < 8; c++) for (let i = 0; i < 48; i++) { const x0 = c * 12, y0 = i * 2, d = c & 1 ? 1 : -1, fl = R.f(), col = fl < 0.05 ? C[2] : fl < 0.09 ? C[3] : fl < 0.12 ? C[4] : mix(C[0], R.chance(0.5) ? C[3] : C[1], R.r(0, 0.3)), ys = [0]; if (y0 < 13) ys.push(h); if (y0 > h - 13) ys.push(-h);
    ys.forEach((dy) => { for (let k = 0; k < 6; k++) { const a = x0 + 0.6 + k * 1.85, b = a + 1.5, y = (q) => y0 + dy + (q - x0) * 0.9 * d; x.strokeStyle = 'rgba(10,8,4,0.45)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(a, y(a) + 0.35); x.lineTo(b, y(b) + 0.35); x.stroke(); x.strokeStyle = mix(col, k % 2 ? '#000000' : '#ffffff', 0.07); x.lineWidth = 0.95; x.beginPath(); x.moveTo(a, y(a)); x.lineTo(b, y(b)); x.stroke(); } }); }
  for (let c = 0; c <= 8; c++) { x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(c * 12 - 0.35, 0, 0.7, h); }
}];

// ---- better pictures for older skins --------------------------------------------------------------------
// Carbon fibre: a two-by-two twill. Each tow is a bundle of threads that catches the light along its length.
PAT_KINDS.carbon = [32, 32, (x, w, h, R, p) => {
  const A = p.a || '#2b2f35', B = p.b || '#14161a'; x.fillStyle = B; x.fillRect(0, 0, w, h); const n = 4, s = w / 8;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const over = ((i + j) % n) < 2, X = i * s, Y = j * s, g = over ? x.createLinearGradient(X, 0, X + s, 0) : x.createLinearGradient(0, Y, 0, Y + s), hi = mix(A, '#ffffff', over ? 0.24 : 0.1), md = mix(A, B, over ? 0.1 : 0.5); g.addColorStop(0, B); g.addColorStop(0.3, md); g.addColorStop(0.5, hi); g.addColorStop(0.7, md); g.addColorStop(1, B); x.fillStyle = g; x.fillRect(X, Y, s, s);
    x.strokeStyle = 'rgba(0,0,0,0.22)'; x.lineWidth = 0.16; x.beginPath(); for (let k = 0.6; k < s; k += 0.6) { if (over) { x.moveTo(X + k, Y); x.lineTo(X + k, Y + s); } else { x.moveTo(X, Y + k); x.lineTo(X + s, Y + k); } } x.stroke();
  }
}];
// Motherboard: chips with their legs, bundles of tracks turning together at forty-five degrees, vias, labels.
PAT_KINDS.circuit = [128, 96, (x, w, h, R, p) => {
  x.fillStyle = p.a; x.fillRect(0, 0, w, h); const b = p.b, dim = mix(p.a, b, 0.42), occ = []; x.lineCap = 'round'; x.lineJoin = 'round';
  x.strokeStyle = mix(p.a, b, 0.14); x.lineWidth = 0.3; for (let k = 0; k < w; k += 4) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, h); x.stroke(); }
  for (let i = 0; i < 15; i++) { // bundles
    const n = R.i(3, 6), x0 = R.i(0, 31) * 4, y0 = R.i(0, 23) * 4, L1 = R.i(3, 9) * 4, L2 = R.i(2, 6) * 4, D = R.i(2, 5) * 4, up = R.chance(0.5) ? 1 : -1, g = 1.7; for (let k = 0; k < n; k++) { const o = k * g, c = i % 3 ? dim : b; txRep(x, w, h, () => { x.strokeStyle = c; x.lineWidth = 0.62; x.beginPath(); const ys = y0 + o * up, xm = x0 + L1 - o * 0.42; x.moveTo(x0, ys); x.lineTo(xm, ys); x.lineTo(xm + D, ys + D * up); x.lineTo(xm + D + L2, ys + D * up); x.stroke(); [[x0, ys], [xm + D + L2, ys + D * up]].forEach((q) => { x.fillStyle = b; x.beginPath(); x.arc(q[0], q[1], 0.95, 0, TAU); x.fill(); x.fillStyle = p.a; x.beginPath(); x.arc(q[0], q[1], 0.4, 0, TAU); x.fill(); }); }); } }
  for (let i = 0; i < 40 && occ.length < 7; i++) { // chips
    const W = R.pick([10, 14, 18]), H = R.pick([8, 10, 12]), cx = R.i(0, 31) * 4, cy = R.i(0, 23) * 4; if (!occ.every((q) => txWrapDist(q[0], q[1], cx, cy, w, h) > 21)) continue; occ.push([cx, cy]);
    txRep(x, w, h, () => { x.fillStyle = p.a; x.fillRect(cx - W / 2 - 2, cy - H / 2 - 2, W + 4, H + 4); x.fillStyle = '#c9d4cf'; for (let k = -W / 2 + 1; k < W / 2; k += 2) { x.fillRect(cx + k - 0.4, cy - H / 2 - 1.5, 0.85, H + 3); } const g = x.createLinearGradient(0, cy - H / 2, 0, cy + H / 2); g.addColorStop(0, '#2c3331'); g.addColorStop(1, '#0e1211'); x.fillStyle = g; x.fillRect(cx - W / 2, cy - H / 2, W, H); x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillRect(cx - W / 2, cy - H / 2, W, 0.4); x.beginPath(); x.arc(cx - W / 2 + 1.5, cy + H / 2 - 1.6, 0.6, 0, TAU); x.fill(); x.fillStyle = rgba(b, 0.75); x.fillRect(cx - W * 0.28, cy - 1.3, W * 0.5, 0.7); x.fillRect(cx - W * 0.28, cy + 0.3, W * 0.34, 0.7); }); }
  for (let i = 0; i < 16; i++) { const cx = R.i(0, 31) * 4 + 2, cy = R.i(0, 23) * 4 + 2; if (!occ.every((q) => txWrapDist(q[0], q[1], cx, cy, w, h) > 13)) continue; txRep(x, w, h, () => { x.fillStyle = '#cfd8d4'; x.fillRect(cx - 1.7, cy - 0.8, 3.4, 1.6); x.fillStyle = i % 2 ? '#8a5a2c' : '#17191a'; x.fillRect(cx - 1, cy - 0.8, 2, 1.6); }); }
}];
// Midas: gold worked in relief. Curling leaves stand proud of a dark hammered ground.
PAT_KINDS.relief = [128, 96, (x, w, h, R, p, res) => {
  const mk = document.createElement('canvas'); mk.width = w * res; mk.height = h * res; const g = mk.getContext('2d', { willReadFrequently: true }); g.scale(res, res); stScroll(g, w, h, R, '#fff', 2.5);
  const W = mk.width, H = mk.height, d = g.getImageData(0, 0, W, H).data; let a = new Float32Array(W * H); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255; const hard = a.slice();
  for (let q = 0; q < 3; q++) { const s = a.slice(); for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { const i = y * W + X; a[i] = (s[i] * 2 + s[y * W + (X + 1) % W] + s[y * W + (X + W - 1) % W] + s[((y + 1) % H) * W + X] + s[((y + H - 1) % H) * W + X]) / 6; } }
  const G = rgbOf(p.a), L = rgbOf(p.b), S = [[0, stMix(G, [40, 20, 0], 0.82)], [0.3, stMix(G, [60, 30, 0], 0.45)], [0.62, G], [0.85, L], [1, [255, 254, 240]]], c = [0, 0, 0], img = x.createImageData(W, H), D = img.data, P = stNoise(R, w, h, 2.2), F = stFbm(R, w, h, 40, 2);
  for (let y = 0, i = 0; y < H; y++) for (let X = 0; X < W; X++, i++) { const gx = a[y * W + (X + 1) % W] - a[y * W + (X + W - 1) % W], gy = a[((y + 1) % H) * W + X] - a[((y + H - 1) % H) * W + X], up = hard[i], v = lerp(0.24 + 0.16 * P(X / res, y / res), 0.6 + 0.16 * (F(X / res, y / res) - 0.5), up) - (gx * ST_L[0] + gy * ST_L[1]) * -1.5; stRamp(S, clamp(v, 0, 1), c); D[i * 4] = c[0]; D[i * 4 + 1] = c[1]; D[i * 4 + 2] = c[2]; D[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0);
}, { res: ST_RES }];
// Blueprint: a working drawing. A fine square grid, parts in section, centre lines, sizes with their arrows.
PAT_KINDS.draft = [128, 96, (x, w, h, R, p) => {
  x.fillStyle = p.a; x.fillRect(0, 0, w, h); const Q = (a) => rgba(p.b, a); [[4, 0.13, 0.22], [16, 0.3, 0.3]].forEach((q) => { x.strokeStyle = Q(q[1]); x.lineWidth = q[2]; x.beginPath(); for (let k = 0; k < w; k += q[0]) { x.moveTo(k + 0.2, 0); x.lineTo(k + 0.2, h); } for (let k = 0; k < h; k += q[0]) { x.moveTo(0, k + 0.2); x.lineTo(w, k + 0.2); } x.stroke(); }); if (p.plain) return;
  x.lineCap = 'round'; const arrow = (a, b, an) => { x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(an + 0.35) * 2.2, b + Math.sin(an + 0.35) * 2.2); x.moveTo(a, b); x.lineTo(a + Math.cos(an - 0.35) * 2.2, b + Math.sin(an - 0.35) * 2.2); x.stroke(); }, txt = (s, a, b) => { x.save(); x.translate(a, b); x.scale(0.17, 0.17); x.font = '600 20px "Courier New",monospace'; x.fillStyle = Q(0.95); x.fillText(s, 0, 0); x.restore(); };
  const P = stPack(R, w, h, [[10, 13, 4], [6, 8, 5], [3, 4.5, 8]], 5);
  P.forEach((c, i) => { const s = c.r > 5 ? (c.r * 2 * 1.27).toFixed(1) : ''; txRep(x, w, h, () => {
    x.strokeStyle = Q(0.95); x.lineWidth = 0.55; x.beginPath(); x.arc(c.x, c.y, c.r, 0, TAU); x.stroke();
    x.strokeStyle = Q(0.6); x.lineWidth = 0.25; x.setLineDash([3, 1, 0.8, 1]); x.beginPath(); x.moveTo(c.x - c.r - 2.5, c.y); x.lineTo(c.x + c.r + 2.5, c.y); x.moveTo(c.x, c.y - c.r - 2.5); x.lineTo(c.x, c.y + c.r + 2.5); x.stroke(); x.setLineDash([]);
    if (c.r > 5) {
      x.strokeStyle = Q(0.9); x.lineWidth = 0.45; x.beginPath(); x.arc(c.x, c.y, c.r * 0.5, 0, TAU); x.stroke(); const m = 6; for (let k = 0; k < m; k++) { const a = k * TAU / m + c.a; x.beginPath(); x.arc(c.x + Math.cos(a) * c.r * 0.75, c.y + Math.sin(a) * c.r * 0.75, c.r * 0.09, 0, TAU); x.stroke(); }
      if (i % 2 === 0) { x.save(); x.beginPath(); x.arc(c.x, c.y, c.r, 0, Math.PI / 2); x.arc(c.x, c.y, c.r * 0.5, Math.PI / 2, 0, true); x.clip(); x.lineWidth = 0.25; x.beginPath(); for (let k = -c.r; k < c.r * 2; k += 1.3) { x.moveTo(c.x + k, c.y + c.r); x.lineTo(c.x + k + c.r, c.y); } x.stroke(); x.restore(); }
      const Y = c.y + c.r + 3.4; x.lineWidth = 0.28; x.strokeStyle = Q(0.8); x.beginPath(); x.moveTo(c.x - c.r, c.y + 1); x.lineTo(c.x - c.r, Y + 0.8); x.moveTo(c.x + c.r, c.y + 1); x.lineTo(c.x + c.r, Y + 0.8); x.moveTo(c.x - c.r, Y); x.lineTo(c.x + c.r, Y); x.stroke(); arrow(c.x - c.r, Y, 0); arrow(c.x + c.r, Y, Math.PI); txt(s, c.x - 3.6, Y - 0.6);
    } }); });
}];
// Sunset: heaped cloud lit from below. A clear tile, to lay over a blended sky.
PAT_KINDS.dusk = [128, 96, (x, w, h, R, p, res) => {
  const F = stFbm(R, w, h, 30, 5), G = stFbm(R, w, h, 60, 2), c = (X, Y) => F(X, Y * 2) + (G(X, Y) - 0.5) * 0.5;
  stShade(x, w, h, res, (X, Y, o) => { // heaped evening cloud: dusk blue bodies, their undersides on fire
    const v = c(X, Y), a = smooth((v - 0.47) / 0.07), lit = clamp((c(X, Y - 1.1) - c(X + 0.5, Y + 1.1)) * 7 + 0.18, 0, 1), th = smooth((v - 0.5) / 0.3); o[0] = lerp(lerp(118, 58, th), 255, lit); o[1] = lerp(lerp(60, 34, th), 178, lit); o[2] = lerp(lerp(116, 84, th), 112, lit); o[3] = 235 * a * (0.55 + 0.45 * Math.max(lit, th)); });
}, { res: ST_RES }];
// Ivory: warm, polished, with the fine crossing arcs of the real thing and a few age lines.
PAT_KINDS.ivoryg = [128, 96, (x, w, h, R, p, res) => {
  const A = rgbOf(p.a), B = rgbOf(p.b), C = stFbm(R, w, h, 48, 3), G = stNoise(R, w, h, 1.6), D = stFbm(R, w, h, 24, 3), Fn = stNoise(R, w, h, 0.9);
  stShade(x, w, h, res, (X, Y, o) => { const b = Math.sin((Y / h) * TAU) * 6, a1 = Math.sin(((X + b) / 4 + Y / 6) * TAU), a2 = Math.sin(((X - b) / 4 - Y / 6) * TAU), k = 0.05 * Math.max(a1, a2) + 0.2 * smooth((C(X, Y) - 0.42) / 0.4) + 0.1 * (G(X * 0.1, Y * 1.5) - 0.5), cr = 0.6 * Math.exp(-Math.pow((D(X * 1, Y) - 0.5) / 0.006, 2)) * smooth((C(Y, X) - 0.5) / 0.12), n = (Fn(X, Y) - 0.5) * 5; for (let i = 0; i < 3; i++) o[i] = lerp(A[i], B[i], clamp(k + cr, 0, 1)) + n; });
}, { res: ST_RES }];
// Aurora: the night sky behind it, and a curtain of fine upright rays with a bright lower hem.
PAT_KINDS.nightsky = [128, 96, (x, w, h, R, p, res) => {
  const N = stFbm(R, w, h, 48, 3); stShade(x, w, h, res, (X, Y, o) => { const v = N(X, Y); o[0] = 5 + v * 12; o[1] = 12 + v * 24; o[2] = 28 + v * 40; }); for (let i = 0; i < 130; i++) { const cx = R.r(0, w), cy = R.r(0, h), r = R.chance(0.1) ? 0.6 : R.r(0.16, 0.36); txRep(x, w, h, () => { x.fillStyle = 'rgba(226,238,255,' + (r > 0.5 ? 1 : 0.7) + ')'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }); }
}, { res: ST_RES }];
PAT_KINDS.curtain = [128, 96, (x, w, h, R, p, res) => {
  const Ray = stNoise(R, w, h, 1.3), Ray2 = stNoise(R, w, h, 5), F = stFbm(R, w, h, 32, 2), Hem = stNoise(R, w, h, 26), Hem2 = stNoise(R, w, h, 9), C = p.cols.map(rgbOf), c = [0, 0, 0], S = [[0, C[0]], [0.45, C[1]], [1, C[2]]];
  stShade(x, w, h, res, (X, Y, o) => { let A = 0, T = 0; for (let k = 0; k < 2; k++) { const hem = k * h / 2 + 32 + 34 * (Hem(X, k * 47 + 5) - 0.5) + 7 * (Hem2(X, k * 47 + 5) - 0.5), d = ((hem - Y) % h + h) % h, H = 36; if (d > H) { const u = h - d; A = Math.max(A, 0.6 * Math.exp(-u / 2.6)); continue; } const f = Math.pow(1 - d / H, 1.5) * (0.35 + 0.65 * Ray(X + k * 31, 3)) * (0.55 + 0.75 * Ray2(X + k * 17, 9)) * (0.45 + 0.9 * F(X, Y)); if (f > A) { A = f; T = d / H; } } stRamp(S, T, c); const g = Math.max(0, A - 0.6) * 160; o[0] = c[0] + g; o[1] = c[1] + g; o[2] = c[2] + g; o[3] = 255 * clamp(A * 1.05, 0, 1); });
}, { res: ST_RES }];
// Bath Time: rubber ducks bobbing on blue water, and bubbles.
PAT_KINDS.ducks = [96, 72, (x, w, h, R, p) => {
  txBg(x, w, h, p.a); if (p.a !== 'none') { x.strokeStyle = 'rgba(255,255,255,0.28)'; x.lineWidth = 0.8; for (let j = 0; j < 9; j++) { x.beginPath(); for (let k = 0; k <= 24; k++) x.lineTo(k * 4, j * 8 + 3 + 1.1 * Math.sin((k / 24) * TAU * 6 + j * 1.7)); x.stroke(); } }
  const D = p.bubbles ? [] : [[12, 12, 1], [44, 20, -1], [76, 10, 1], [26, 44, -1], [60, 50, 1], [90, 42, -1], [8, 66, 1], [42, 70, -1]];
  D.forEach((q) => txRep(x, w, h, () => { x.translate(q[0], q[1]); x.scale(q[2] * 1.12, 1.12); x.lineJoin = 'round'; x.fillStyle = '#ffd52e'; x.strokeStyle = '#7a4a06'; x.lineWidth = 0.7;
    x.beginPath(); x.moveTo(-7.4, -1.6); x.quadraticCurveTo(-5, 0.6, -1.4, -0.6); x.quadraticCurveTo(0.2, -1.4, 0.2, -2.6); x.arc(2.6, -4.6, 3.5, 2.4, 6.9); x.quadraticCurveTo(6.4, 0, 4.2, 3); x.quadraticCurveTo(1, 5.4, -4, 4.4); x.quadraticCurveTo(-7.8, 3, -7.4, -1.6); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#f07a1a'; x.beginPath(); x.moveTo(5.7, -5.2); x.quadraticCurveTo(8.6, -5.0, 8.6, -4.0); x.quadraticCurveTo(7.4, -3.0, 5.5, -3.4); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#17120a'; x.beginPath(); x.arc(3.8, -5.5, 0.72, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(4.05, -5.75, 0.25, 0, TAU); x.fill(); x.strokeStyle = 'rgba(150,90,0,0.8)'; x.lineWidth = 0.6; x.beginPath(); x.moveTo(-3.6, 0.6); x.quadraticCurveTo(-1, 3.4, 1.8, 0.8); x.stroke(); x.fillStyle = 'rgba(255,255,255,0.55)'; x.beginPath(); x.ellipse(1.4, -6.3, 1.1, 0.6, -0.6, 0, TAU); x.fill(); }));
  for (let i = 0; i < (p.bubbles ? 34 : 14); i++) { const cx = R.r(0, w), cy = R.r(0, h), r = R.r(0.8, 2.6); txRep(x, w, h, () => { x.fillStyle = 'rgba(255,255,255,0.18)'; x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 0.4; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(cx - r * 0.35, cy - r * 0.4, r * 0.2, 0, TAU); x.fill(); }); }
}];
// Brickworks Ghost: old brick seen through mist. mist: 1 draws only the mist (a clear tile that drifts).
PAT_KINDS.ghostly = [128, 96, (x, w, h, R, p, res) => {
  const F = stFbm(R, w, h, 40, 4), G = stFbm(R, w, h, 5, 2), Bt = stNoise(R, w, h, 1), mist = !!p.mist;
  stShade(x, w, h, res, (X, Y, o) => {
    if (mist) { const v = smooth((F(X, Y) - 0.42) / 0.3); o[0] = 236; o[1] = 244; o[2] = 252; o[3] = 225 * v; return; }
    const row = Math.floor(Y / 6), bx = X + (row & 1 ? 8 : 0), u = ((bx % 16) + 16) % 16, v = Y - row * 6, m = Math.min(u, 16 - u, v, 6 - v), t = Bt(((Math.floor(bx / 16) % 8) + 8) % 8 * 7.3 + 1, row * 5.1), n = (G(X, Y) - 0.5) * 26 + (t - 0.5) * 34; if (m < 0.5) { o[0] = 58; o[1] = 68; o[2] = 82; } else { const k = v < 1 ? 16 : v > 5 ? -14 : 0; o[0] = 128 + n + k; o[1] = 146 + n + k; o[2] = 168 + n + k; }
  });
}, { res: ST_RES }];
// Dark Sky: a real nebula. Folds of violet and blue gas with dark dust lanes in front, and stars.
PAT_KINDS.galaxy = [128, 96, (x, w, h, R, p, res) => {
  const A = stFbm(R, w, h, 40, 5), B = stFbm(R, w, h, 52, 4), D = stFbm(R, w, h, 30, 5), Wx = stFbm(R, w, h, 36, 3), Wy = stFbm(R, w, h, 36, 3);
  stShade(x, w, h, res, (X, Y, o) => { const u = X + (Wx(X, Y) - 0.5) * 40, v = Y + (Wy(X, Y) - 0.5) * 40, a = Math.pow(clamp((A(u, v) - 0.36) / 0.42, 0, 1), 1.5), b = Math.pow(clamp((B(v, u) - 0.4) / 0.4, 0, 1), 1.4), d = 1 - 0.8 * smooth((D(u, v) - 0.5) / 0.16), core = Math.pow(a * b, 1.5) * 1.5; o[0] = 9 + (150 * a + 30 * b + 150 * core) * d; o[1] = 7 + (44 * a + 70 * b + 110 * core) * d; o[2] = 26 + (170 * a + 190 * b + 60 * core) * d; });
  for (let i = 0; i < 190; i++) { const cx = R.r(0, w), cy = R.r(0, h), big = i < 7, r = big ? R.r(0.5, 0.75) : R.r(0.12, 0.34), c = R.pick(['255,255,255', '196,214,255', '255,226,196']); txRep(x, w, h, () => { if (big) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r * 6); g.addColorStop(0, 'rgba(' + c + ',0.7)'); g.addColorStop(0.3, 'rgba(' + c + ',0.16)'); g.addColorStop(1, 'rgba(' + c + ',0)'); x.fillStyle = g; x.fillRect(cx - r * 6, cy - r * 6, r * 12, r * 12); } x.fillStyle = 'rgba(' + c + ',0.92)'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }); }
}, { res: ST_RES }];
// Case Hardened: steel packed in bone and charcoal, then quenched. Pools of straw, purple, deep blue
// and bare grey run into each other, with darker tide lines where they meet.
PAT_KINDS.casehard = [128, 96, (x, w, h, R, p, res) => {
  const A = stFbm(R, w, h, 34, 4), Wx = stFbm(R, w, h, 28, 3), Wy = stFbm(R, w, h, 28, 3), Fn = stNoise(R, w, h, 0.9), G = stFbm(R, w, h, 10, 3), c = [0, 0, 0];
  const S = [[0, [150, 156, 162]], [0.14, [188, 178, 150]], [0.26, [206, 158, 78]], [0.36, [156, 82, 60]], [0.46, [104, 58, 122]], [0.56, [46, 58, 150]], [0.68, [54, 104, 186]], [0.8, [104, 150, 186]], [0.9, [158, 170, 176]], [1, [150, 156, 162]]];
  stShade(x, w, h, res, (X, Y, o) => { const v = A(X + (Wx(X, Y) - 0.5) * 46, Y + (Wy(X, Y) - 0.5) * 46) * 3.1 + (G(X, Y) - 0.5) * 0.24, u = v - Math.floor(v), n = (Fn(X, Y) - 0.5) * 12 + (G(Y, X) - 0.5) * 22; stRamp(S, u, c); const t = 1 - 0.28 * Math.exp(-Math.pow((u - 0.41) / 0.035, 2)) - 0.16 * Math.exp(-Math.pow((u - 0.74) / 0.03, 2)); o[0] = c[0] * t + n; o[1] = c[1] * t + n; o[2] = c[2] * t + n; });
}, { res: ST_RES }];
// Verdigris: old copper going green from the edges of every stain, crusted where it is thickest.
PAT_KINDS.patina = [128, 96, (x, w, h, R, p, res) => {
  const A = rgbOf(p.a), B = rgbOf(p.b), M = stFbm(R, w, h, 30, 5), F = stFbm(R, w, h, 5, 3), L = stNoise(R, w, h, 1.2), Fn = stNoise(R, w, h, 0.9), Dk = stFbm(R, w, h, 24, 3);
  stShade(x, w, h, res, (X, Y, o) => {
    const m = M(X, Y) + (F(X, Y) - 0.5) * 0.16, a = smooth((m - 0.5) / 0.05), rim = Math.exp(-Math.pow((m - 0.49) / 0.018, 2)), th = smooth((m - 0.54) / 0.14), n = (Fn(X, Y) - 0.5) * 14, br = (L(X * 0.12, Y * 2) - 0.5) * 26 - 46 * smooth((Dk(X, Y) - 0.46) / 0.3), cr = (F(Y, X) - 0.5) * 60 * th;
    for (let i = 0; i < 3; i++) { const cu = A[i] + br * (i ? 0.7 : 1) + n, gr = lerp(B[i] * 0.72, B[i] * 1.06 + 26, th) + cr + n; o[i] = lerp(cu, gr, a) * (1 - 0.42 * rim); }
  });
}, { res: ST_RES }];
// Imperial Jade: clouded green stone, milky in the depths, with darker drifts and a few pale threads.
PAT_KINDS.jade = [128, 96, (x, w, h, R, p, res) => {
  const A = rgbOf(p.a), B = rgbOf(p.b), C = rgbOf(p.c), M = stFbm(R, w, h, 40, 5), N = stFbm(R, w, h, 52, 4), V = stFbm(R, w, h, 36, 4), Fn = stNoise(R, w, h, 1.4), Wx = stFbm(R, w, h, 30, 3);
  stShade(x, w, h, res, (X, Y, o) => { const u = X + (Wx(X, Y) - 0.5) * 36, milk = smooth((M(u, Y) - 0.44) / 0.3) * 0.7, dk = smooth((N(u, Y) - 0.46) / 0.26) * 0.8, th = 0.55 * Math.exp(-Math.pow((V(u, Y) - 0.5) / 0.006, 2)) * milk, n = (Fn(X, Y) - 0.5) * 7; for (let i = 0; i < 3; i++) o[i] = lerp(lerp(lerp(A[i], C[i], dk), B[i], milk), 240, th) + n; });
}, { res: ST_RES }];
