// ---------------------------------------------------------------------------
// The air between the shooter and the world: falling snow in three depths, drifting fog,
// lightning, and the colour of the hour laid over the finished picture. All of it is drawn
// after the world and before the glass; none of it changes what anybody can see in the game.
// ---------------------------------------------------------------------------

View.prototype.drawWeather = function (sim, cam) {
  const V = this, S = sim.S, ctx = V.ctx, w = S.weather;
  if (w === 'rain' || w === 'storm') V.drawRain(sim, cam, w === 'storm');
  else if (w === 'snow') V.drawSnow(sim, cam);
  if (w === 'fog') V.drawFogVeil(sim, cam);
  if (w === 'clear' && !V.lite) V.drawMotes(sim, cam);
  // lightning: the whole picture lit for an instant, hardest on the side the bolt struck
  if (sim.flashT && sim.t - sim.flashT < 0.4) {
    const u = (sim.t - sim.flashT) / 0.4, fl = Math.sin(sim.t * 70) > -0.3 ? 1 : 0.3, k = (1 - u) * fl;
    const b = V.boltFor(sim, cam), side = b ? clamp((b.x - cam.ax) * cam.ppm / cam.hw, -1.4, 1.4) : 0;
    const x0 = cam.cx - cam.hw, W = cam.hw * 2, bx = cam.cx + side * cam.hw;
    // (a gradient here: it lasts a fraction of a second, and flat strips would show their seams)
    const g = ctx.createLinearGradient(bx - W * 1.1, 0, bx + W * 1.1, 0);
    g.addColorStop(0, 'rgba(200,212,255,0.12)'); g.addColorStop(0.5, 'rgba(200,212,255,0.54)'); g.addColorStop(1, 'rgba(200,212,255,0.12)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp(k, 0, 1); ctx.fillStyle = g;
    ctx.fillRect(x0, cam.cy - cam.hh, W, cam.hh * 2);
    ctx.restore();
  }
};

// Small things carried on the air on a clear day, so no scene ever stands quite still: seeds and
// dust that catch the sun, leaves coming down in autumn, ice crystals glittering over snow. They
// drift the way the wind blows, pan with the world, and are few, small and pale: nothing that
// could be taken for a shot, a person or a clue. After dark there is nothing to light them.
View.prototype.drawMotes = function (sim, cam) {
  const V = this, S = sim.S, ctx = V.ctx; if (S.pal.dark > 0.5) return;
  if (!V.motes) { const R = makeRng(7717); V.motes = []; for (let i = 0; i < 46; i++) V.motes.push([R.f(), R.f(), R.r(0.5, 1.5), R.r(0, TAU), R.r(0.6, 1.4), R.f()]); }
  const t = V.rt, wind = sim.wind(), W = cam.hw * 2, H = cam.hh * 2, x0 = cam.cx - cam.hw, y0 = cam.cy - cam.hh, snow = S.ambience === 'snow', fall = S.look && S.look.dress === 'autumn';
  const mag = clamp(Math.sqrt(cam.ppm / 5), 0.7, 2.2), n = fall ? 24 : snow ? 40 : 26, panX = cam.ax * cam.ppm, panY = cam.ay * cam.ppm, wx = wind * 9 * mag, vy = fall ? 24 * mag : snow ? 7 : -3;
  ctx.fillStyle = snow ? '#ffffff' : fall ? '#d8893a' : S.key.col;
  for (let b = 0; b < 3; b++) { // three brightnesses, one fill each
    ctx.globalAlpha = fall ? 0.5 + b * 0.18 : 0.16 + b * 0.17; ctx.beginPath(); let any = false;
    for (let i = b; i < n; i += 3) {
      const m = V.motes[i], tw = Math.sin(t * (0.8 + m[4]) + m[3]); if (!fall && tw < (snow ? 0.3 : -0.3)) continue;
      const X = x0 + ((((m[0] * W * 1.1 + t * wx * m[4] + Math.sin(t * 0.7 + m[3]) * 14 - panX) % (W * 1.1)) + W * 1.1) % (W * 1.1)), Y = y0 + ((((m[1] * H * 1.1 + t * vy * m[4] + Math.cos(t * 0.9 + m[3]) * 8 + panY) % (H * 1.1)) + H * 1.1) % (H * 1.1));
      any = true;
      if (fall) { const r = 2 * m[2] * mag * 0.8, a = t * 1.7 * m[4] + m[3], c = Math.cos(a) * r, s2 = Math.sin(a) * r, k = 0.25 + 0.6 * Math.abs(tw); ctx.moveTo(X - c, Y - s2); ctx.lineTo(X + s2 * k * 0.6, Y - c * k * 0.6); ctx.lineTo(X + c, Y + s2); ctx.lineTo(X - s2 * k * 0.6, Y + c * k * 0.6); ctx.closePath(); }
      else { const r = m[2] * 0.75 * mag; ctx.moveTo(X + r, Y); ctx.arc(X, Y, r, 0, TAU); }
    }
    if (any) ctx.fill();
  }
  ctx.globalAlpha = 1;
};

// Where this flash's bolt is, in mils: chosen once per flash, somewhere the scope can see it.
View.prototype.boltFor = function (sim, cam) {
  const V = this; if (!sim.flashT) return null;
  if (!V._bolt || V._bolt.t !== sim.flashT || V._bolt.sim !== sim) {
    const h = kxH(sim.flashT * 13.1, 7), span = Math.min(260, (cam.hw / cam.ppm) * 0.8);
    const pts = [], D = makeRng(Math.floor(sim.flashT * 1000) + 3), x = cam.ax + (h * 2 - 1) * span;
    let px = x, py = 150; pts.push(px, py);
    while (py > -5) { py -= D.r(6, 16); px += D.r(-7, 7); pts.push(px, py); }
    const fork = []; { let fx = pts[6], fy = pts[7]; for (let i = 0; i < 4; i++) { fy -= D.r(5, 12); fx += D.r(2, 9) * (h > 0.5 ? -1 : 1); fork.push(fx, fy); } }
    V._bolt = { t: sim.flashT, sim, x, pts, fork };
  }
  return V._bolt;
};
// The bolt itself, in the sky behind everything (called by drawSky).
View.prototype.skyBolt = function (ctx, cam, sim, X, Y) {
  if (!sim.flashT || sim.t - sim.flashT > 0.32) return;
  const b = this.boltFor(sim, cam), u = (sim.t - sim.flashT) / 0.32, a = (1 - u) * (Math.sin(sim.t * 55) > -0.5 ? 1 : 0.2);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // the sky round it lit from inside the cloud
  ctx.globalAlpha = 0.5 * a; const gx = X(b.x), gy = Y(120), R = 180 * cam.ppm * 0.4; ctx.drawImage(kxBlob('#9fb4ff'), gx - R, gy - R * 0.6, R * 2, R * 1.2);
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? '#ffffff' : '#a8baff'; ctx.globalAlpha = (pass ? 0.95 : 0.35) * a; ctx.lineWidth = Math.max(pass ? 1.4 : 5, cam.ppm * (pass ? 0.35 : 1.4));
    ctx.beginPath(); ctx.moveTo(X(b.pts[0]), Y(b.pts[1])); for (let i = 2; i < b.pts.length; i += 2) ctx.lineTo(X(b.pts[i]), Y(b.pts[i + 1]));
    ctx.moveTo(X(b.pts[6]), Y(b.pts[7])); for (let i = 0; i < b.fork.length; i += 2) ctx.lineTo(X(b.fork[i]), Y(b.fork[i + 1]));
    ctx.stroke();
  }
  ctx.restore();
};

// Snow in three depths: a haze of fine far flakes, a middle layer, and a few big soft flakes so
// close they are out of focus and cross the glass fast. They pan with the world (they are in it),
// drift with the wind, flutter as they fall, and the closer ones are magnified with the scope.
View.prototype.drawSnow = function (sim, cam) {
  const V = this, ctx = V.ctx, cx = cam.cx, cy = cam.cy, hw = cam.hw, hh = cam.hh, W2 = hw * 2, H2 = hh * 2;
  if (!V.snow) { const R = makeRng(5531); V.snow = []; for (let i = 0; i < 520; i++) V.snow.push([R.f(), R.f(), R.f(), R.r(0.7, 1.3), R.r(0, TAU), R.r(0.6, 1.4)]); }
  const S = sim.S, t = V.rt, wind = sim.wind(), mag = clamp(cam.ppm / 3.3, 0.6, 12), sm = Math.sqrt(mag);
  const heavy = S.time === 'snow' ? 1.35 : 1, area = clamp((W2 * H2) / 150000, 0.5, 3.2);
  const panX = cam.ax * cam.ppm, panY = cam.ay * cam.ppm;
  const L = [ // count, size px, fall px/s, drift px/s per m/s of wind, flutter px, alpha
    [Math.round(170 * area * heavy), 1.1, 26, 5, 3, 0.62],
    [Math.round(70 * area * heavy), 2.2, 58, 11, 6, 0.85],
    [Math.round(12 * area * heavy), 7, 170, 30, 14, 0.42],
  ];
  let base = 0;
  for (let li = 0; li < 3; li++) {
    const q = L[li], n = Math.min(q[0], li === 2 ? 40 : 300), near = li === 2;
    const sz0 = q[1] * (near ? Math.min(3, sm) : li === 1 ? Math.min(1.6, 0.8 + mag * 0.08) : 1), fall = q[2] * (near ? sm : Math.min(2.2, 0.75 + sm * 0.25)), drift = q[3] * (near ? sm : 1);
    if (!near) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = q[5]; ctx.beginPath(); }
    else ctx.globalAlpha = q[5];
    const blob = near ? kxBlob('#ffffff') : null;
    for (let i = 0; i < n; i++) {
      const f = V.snow[(base + i) % V.snow.length], sp = f[3], sz = sz0 * f[5];
      const fl = Math.sin(t * (1.1 + sp) + f[4]) * q[4] * (0.6 + f[2] * 0.6);
      const X = (((f[0] * W2 + t * wind * drift * sp + fl - panX) % W2) + W2) % W2, Yy = (((f[1] * H2 + t * fall * sp + panY) % (H2 + 20)) + H2 + 20) % (H2 + 20) - 10;
      if (near) ctx.drawImage(blob, cx - hw + X - sz, cy - hh + Yy - sz, sz * 2, sz * 2);
      else { ctx.moveTo(cx - hw + X + sz / 2, cy - hh + Yy); ctx.arc(cx - hw + X, cy - hh + Yy, sz / 2, 0, TAU); }
    }
    if (!near) ctx.fill();
    base += n;
  }
  ctx.globalAlpha = 1;
};

// Fog: a thin even veil and broad banks of thicker fog drifting slowly across through it.
View.prototype.drawFogVeil = function (sim, cam) {
  const V = this, ctx = V.ctx, S = sim.S, fog = S.pal.fog, t = V.rt, wind = sim.wind();
  ctx.fillStyle = rgba(fog, 0.14); ctx.fillRect(cam.cx - cam.hw, cam.cy - cam.hh, cam.hw * 2, cam.hh * 2);
  const blob = kxBlob(fog), W = cam.hw * 2, ppm = cam.ppm;
  ctx.save();
  for (let i = 0; i < 4; i++) {
    // each bank sits at a height (in mils) and drifts along; it is wide in the world, so it pans with it
    const my = [-12, -4, 6, -20][i], wd = [420, 300, 520, 360][i] * ppm * 0.6, sp = (8 + i * 5) * (wind < 0 ? -1 : 1);
    const mx = ((((i * 260 + t * sp) % 1600) + 1600) % 1600) - 800, x = cam.cx + (mx - cam.ax) * ppm, y = cam.cy - (my - cam.ay) * ppm;
    if (x + wd < cam.cx - cam.hw || x - wd > cam.cx + cam.hw) continue;
    ctx.globalAlpha = 0.22; kxSoft(ctx, 'b' + fog, blob, x - wd, y - wd * 0.16, wd * 2, wd * 0.32);
  }
  ctx.restore();
};

// The colour of the hour. Every look (07i_looks.js) can lay a wash over the finished picture:
// a soft tint from the top and another from the bottom (blue in the shadows on a moonlit
// night, amber low down at sunset), a little more colour by day, and the glow of a low sun in
// the air. Painted in thin flat bands, never as a gradient, and kept light enough that people
// and the things players look for stay as easy to see as before.
const AIR_GRADE = {
  day: { top: '#3f6fb8', bot: '#ffd29a', a: 0.06 }, dawn: { bot: '#ffb08a', top: '#8a9ad0', a: 0.08, glow: 0.12 }, dusk: { bot: '#ff9a50', top: '#5a4aa0', a: 0.1, glow: 0.14 },
  night: { top: '#3050a0', a: 0.1 }, overcast: { top: '#a8b4c0', a: 0.05 }, snow: { top: '#c4d4e6', a: 0.06 },
};
// The grade is painted once into a picture the size of the screen (and half as wide again, so it
// can slide a little as the scope pans) and then laid over the world in a single copy.
// It holds the whole light of the scene: the tint from the top and from the bottom, the warm
// side the sun or moon is on, the cool side away from it, and the glow of a low sun in the haze.
View.prototype.gradeMap = function (S, W, H, dpr, tint, ta) {
  const V = this, L = V._gradeMaps || (V._gradeMaps = []), key = Math.round(W * dpr) + 'x' + Math.round(H * dpr) + (tint || '') + ta.toFixed(3);
  for (let i = 0; i < L.length; i++) if (L[i].S === S && L[i].key === key) return L[i];
  const G = S._grade || (S._grade = Object.assign({}, AIR_GRADE[S.time] || AIR_GRADE.day, (S.look && S.look.grade) || {}));
  const N = 72, M = 32, small = kxCanvas(N, M), g = small.getContext('2d'), im = g.createImageData(N, M), d = im.data;
  const a = G.a || 0.08, top = G.top ? rgbOf(G.top) : null, bot = G.bot ? rgbOf(G.bot) : null, warm = G.warm || 0, tc = tint ? rgbOf(tint) : null, wc = rgbOf('#ffb86a');
  const K = S.key, lit = rgbOf(mix(K.col, '#ffffff', 0.1)), sh = rgbOf(K.shade), night = S.pal.dark > 0.5;
  const kl = (night ? 0.1 : 0.12 + 0.3 * K.low) * (night ? 1 : 0.35 + 0.65 * K.hard), ks = (night ? 0.2 : 0.12 + 0.2 * K.low) * (night ? 1 : 0.35 + 0.65 * K.hard), gl = (S.pal.dark < 0.5 ? G.glow || 0 : 0) * 1.5;
  const sunV = clamp(0.5 - S.sky.sun[1] / 260, 0.02, 0.5);   // how far down the picture the light seems to come from
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const v = (j + 0.5) / M, u = ((i + 0.5) / N) * 1.5 - 0.25, k = (j * N + i) * 4, su = K.dir > 0 ? 1 - u : u;   // su: 0 on the sun's side, 1 on the far side
    let r = 0, gg = 0, b = 0, w = 0; const add = (c, al) => { if (al <= 0.001 || !c) return; r += c[0] * al; gg += c[1] * al; b += c[2] * al; w += al; };
    if (top) add(top, a * 1.2 * (1 - v)); if (bot) add(bot, a * 1.2 * v);
    if (warm) add(wc, warm * 1.25); if (tc) add(tc, ta * 0.5);
    const dx = su * 0.95, dy = (v - sunV) * 0.8, near = Math.exp(-(dx * dx + dy * dy) * 2.6);
    add(lit, kl * near + gl * near * near); add(sh, ks * smooth((su - 0.3) / 0.95) * (0.65 + 0.35 * v));
    if (w > 0) { d[k] = r / w; d[k + 1] = gg / w; d[k + 2] = b / w; d[k + 3] = Math.round(255 * clamp(w, 0, 0.62)); }
  }
  g.putImageData(im, 0, 0);
  // two passes of smoothing on the way up, so no edge of the small picture can ever be seen
  const full = L.length >= 2 ? L.shift().c : kxCanvas(1, 1), fw = Math.round(W * dpr * 1.5), fh = Math.round(H * dpr) + 1;
  full.width = fw; full.height = fh; const fg = full.getContext('2d'); fg.imageSmoothingQuality = 'high'; fg.drawImage(small, 0.5, 0.5, N - 1, M - 1, 0, 0, fw, fh);
  const o = { S, key, c: full }; L.push(o); return o;
};
View.prototype.drawGrade = function (sim, cam) {
  const V = this, ctx = V.ctx, S = sim.S, dpr = V.dpr, W = cam.hw * 2, H = cam.hh * 2;
  // looking through the scope, its glass adds its own faint coating colour (06d_glass.js)
  const gl = V._scopeDraw && !sim.st.scope.nv ? glassOf(sim.st) : null, tint = gl && gl.tint ? gl.tint : null, ta = tint ? gl.ta * 2.2 : 0;
  const m = V.gradeMap(S, W, H, dpr, tint, ta);
  // it slides with the sun as the scope pans, a quarter as fast, and never past its own edge
  const off = clamp((S.sky.sun[0] - cam.ax) * cam.ppm / Math.max(1, W), -1, 1), base = S.key.dir * 0.6;
  const px = Math.round(((cam.cx - cam.hw) - W * 0.25 + clamp((off - base) * 0.25, -0.25, 0.25) * W) * dpr), py = Math.round((cam.cy - cam.hh) * dpr);
  // (overlay looks much like soft light and costs a fraction of it on a phone that draws in software)
  ctx.save(); ctx.beginPath(); ctx.rect(cam.cx - cam.hw, cam.cy - cam.hh, W, H); ctx.clip();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'overlay'; ctx.drawImage(m.c, px, py);
  ctx.restore();
};

// Keep a copy of the finished world for the water to mirror next frame (only where there is
// water: it costs one copy of the picture).
View.prototype.keepFrame = function (sim) {
  const S = sim.S; if (!S._water) return;
  const cv = this.ctx.canvas;
  if (!this._frame || this._frame.width !== cv.width || this._frame.height !== cv.height) { this._frame = kxCanvas(cv.width, cv.height); this._frameG = this._frame.getContext('2d'); }
  // only the rows the water asked for this frame (it will want much the same next frame)
  const y0 = Math.max(0, Math.floor(kxRefl.y0) - 24), y1 = Math.min(cv.height, Math.ceil(kxRefl.y1) + 24);
  kxRefl.y0 = 1e9; kxRefl.y1 = -1e9;
  if (y1 <= y0) { kxRefl.src = null; return; }
  this._frameG.clearRect(0, 0, cv.width, cv.height); this._frameG.drawImage(cv, 0, y0, cv.width, y1 - y0, 0, y0, cv.width, y1 - y0);
  kxRefl.src = this._frame; kxRefl.srcCv = cv;
};

// Heat shimmer: on a hot afternoon, and over sunlit water, the air between the shooter and a
// far target boils, and at high power the picture wavers. The finished picture is copied once
// and laid back in thin strips, each pushed sideways a little; the waves drift with the wind.
// Close to the crosshair it moves the picture less than a pixel, so aiming is not disturbed.
View.prototype.drawShimmer = function (sim, cam) {
  const V = this, S = sim.S, L = S.look || {}, z = sim.sh.zoom;
  const heat = L.heat || (S._water && S.pal.dark < 0.3 && S.weather === 'clear' ? 0.5 : 0);
  const k = heat * smooth((z - 7) / 9); if (k < 0.03 || V.mode === 'plain' || V.lite) return;
  const ctx = V.ctx, cv = ctx.canvas, dpr = V.dpr, Wd = cv.width, Hd = cv.height;
  if (!V._shim || V._shim.width !== Wd || V._shim.height !== Hd) { V._shim = kxCanvas(Wd, Hd); V._shimG = V._shim.getContext('2d'); }
  V._shimG.globalCompositeOperation = 'copy'; V._shimG.drawImage(cv, 0, 0);
  const t = V.rt, wind = sim.wind(), band = Math.max(3, Math.round(4 * dpr)), cyd = cam.cy * dpr, hhd = cam.hh * dpr;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let y = 0; y < Hd; y += band) {
    const off = Math.abs(y + band / 2 - cyd) / hhd, amp = k * dpr * (0.35 + 1.6 * off * off);   // under half a pixel at the crosshair
    const dx = amp * (Math.sin(y * 0.11 - t * 6.5 + wind * 0.3) * 0.7 + Math.sin(y * 0.047 + t * 2.3) * 0.3) + clamp(wind * 0.05, -0.3, 0.3) * amp;
    if (Math.abs(dx) < 0.15) continue;
    kxSlide(ctx, V._shim, 0, y, Wd, band, dx, y, 1);
  }
  ctx.restore();
};
