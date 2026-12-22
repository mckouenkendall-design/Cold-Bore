// ---------------------------------------------------------------------------
// The shot and the hit, as seen through the scope. Picture only: nothing here
// changes the simulation (the aim, the recoil the rifle really has, anybody's
// timing). src/06_view.js hands its 'fire', 'hit', 'kill' and 'wound' events here.
//   fxShot   the rifle goes off: the picture kicks, bounces and settles over the
//            bolt cycle, and a heavy round leaves smoke drifting across the glass
//   fxHit    a round meets a person: a dark red burst sized by the calibre, a
//            little spray back toward us, flecks of their coat, a one-frame flash
//            on the figure and a short freeze of the scope picture (hit-stop).
//            With gore off it is dust and torn cloth, never blood.
// The spray out of the far side of a body is the figure's own (figMist in
// src/03_figures.js), because it has to be drawn behind the body.
// ---------------------------------------------------------------------------

// How much smoke a calibre leaves hanging in front of the scope (0 none, 1 a .50).
const HFX_SMOKE = { c300m: 0.72, c338: 0.82, c408: 0.92, c50: 1, c308: 0.3, c8mm: 0.34, c762r: 0.34, c65: 0.24, c556: 0.16 };
const HFX_STOP = 0.08; // seconds the scope picture holds still on a hit

View.prototype.fxShot = function (e, sim) {
  const V = this, rec = e.recoil || 5, w = clamp(rec / 22, 0.05, 1); // w: how heavy the rifle hits, 0 to 1
  V.flash = e.quiet ? 0.2 : 0.9; V.blackout = e.quiet ? 0.35 : 0.6 + 0.4 * w;
  V.shake = Math.min(0.8, 0.12 + rec * 0.025); // a little rattle on top of the kick
  V.soft = Math.max(V.soft || 0, (e.quiet ? 0.35 : 0.55) + 0.3 * w); // the picture jumps out of focus and pulls sharp
  // the kick, as a share of the scope's half height: a .22 barely twitches, a .50 throws the picture
  V.kick = { t: 0, A: clamp(rec * 0.0088, 0.008, 0.2), w, cyc: Math.max(0.3, e.cycle || 1), lat: Math.random() < 0.5 ? -1 : 1, bolt: e.action === 'bolt', brass: e.action === 'single' || e.cal === 'crail' ? 2 : 0, cal: e.cal };
  const sm = (HFX_SMOKE[e.cal] || 0) * (e.quiet ? 0.3 : 1) * (e.sub ? 0.4 : 1);
  if (sm > 0.05) V.smoke = { t: 0, k: sm, seed: Math.random() * 100, wind: sim.wind ? sim.wind() : 0 };
};
// When each part of working the bolt happens, in seconds after the shot. These are the times of the
// bolt sound (SG.action and sgBoltWork in src/10b_sfxgen.js), so the picture moves on the click.
function boltTimes(c) { const s = Math.min(0.22, 0.14 * c), t0 = 0.17 * c, back = t0 + 0.03 + s, fwd = t0 + 0.03 + s + 0.12 * c; return { lift: t0, back, fwd, home: fwd + s, down: fwd + s + 0.045 * c }; }

// Where the kick has the picture right now (CSS pixels), worked out once a frame. Also V.rk, the size
// of the glass: the rifle drives the scope back at you, so the dark rim closes in and opens again.
View.prototype.fxCam = function (dt) {
  const V = this, K = V.kick; V.kx = 0; V.ky = 0; V.rk = 1; V.bx = 0; V.by = 0;
  if (!K) return;
  K.t += dt;
  const t = K.t, A = K.A * V.R;
  if (t > K.cyc + 0.5) { V.kick = null; return; }
  // the jolt: up and back in a couple of frames, held for a beat by the weight of the rifle, then down past
  // level and home. Heavier rifles come back slower.
  const up = smooth(t / 0.028), slow = 8.5 - 3 * K.w, wob = 21 - 7 * K.w;
  let y = -A * 1.15 * up * Math.exp(-t * slow) * Math.cos(Math.max(0, t - 0.03) * wob);
  let x = A * 0.32 * K.lat * up * Math.exp(-t * (slow - 1.5)) * Math.sin(t * wob * 0.62 + 0.7);
  V.rk = 1 - (0.035 + 0.12 * K.w) * smooth(t / 0.045) * Math.exp(-t * (7.5 - 2 * K.w)) * Math.cos(Math.min(t * 9, 2.2)) ;
  if (K.bolt) {
    // working the bolt: a nudge at each click (lift, back against the stop, the round home, handle down),
    // the picture leaning back while the bolt is open
    const B = K.B || (K.B = boltTimes(K.cyc)), n = (at, k) => { const q = t - at; return q > 0 && q < 0.35 ? k * Math.exp(-q * 22) * Math.sin(q * 60) : 0; }, m = V.R * (0.012 + 0.016 * K.w);
    const open = smooth((t - B.lift) / 0.12) * (1 - smooth((t - B.fwd) / 0.2));
    x += m * (n(B.lift, 0.8) + n(B.home, -0.7) + n(B.down, -0.9)) + m * 0.9 * open; y += m * (n(B.lift, -0.5) + n(B.back, 1.6) + n(B.home, -1.1) + n(B.down, 0.9)) + m * 0.7 * open;
    V.bx = 0.16 * open + n(B.back, 0.3) - n(B.down, 0.2); V.by = -0.1 * open + n(B.home, 0.25); // (the eye-box shadow leans with it)
    V.rk -= 0.012 * open + 0.012 * Math.abs(n(B.back, 1));
    if (!K.brass && t >= B.back) { K.brass = 1; V.throwBrass(K); }
  } else {
    // a self-loader: the action slams back and forward inside a tenth of a second, then a slow sag and home
    const q = t - 0.07, u = clamp(t / K.cyc, 0, 1);
    if (q > 0 && q < 0.3) y += V.R * 0.012 * Math.exp(-q * 20) * Math.sin(q * 70);
    y += A * 0.14 * Math.sin(Math.PI * u) * smooth(t / 0.2);
    if (!K.brass && t >= 0.05) { K.brass = 1; V.throwBrass(K); }
  }
  V.kx = x; V.ky = y;
};
// The spent case, flicked out past the edge of the glass: close to your eye, so big, soft and quick.
const HFX_CASE = { c22: 0.4, c556: 0.62, c9s: 0.55, c300s: 0.6, c65: 0.8, c308: 0.85, c762r: 0.88, c8mm: 0.92, c300m: 1.05, c338: 1.15, c408: 1.25, c50: 1.45 };
View.prototype.throwBrass = function (K) {
  if (this.mode !== 'wide') return;
  const R = Math.random; this.brass = { t: 0, s: HFX_CASE[K.cal] || 0.8, x: 0.3 + R() * 0.08, y: 0.86, vx: 1.25 + R() * 0.4, vy: -2.1 - R() * 0.4, r: R() * 6, vr: 15 + R() * 8 };
};
View.prototype.drawBrass = function (cam, dt) {
  const V = this, b = V.brass; if (!b) return;
  b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 5.2 * dt; b.r += b.vr * dt;
  if (b.t > 0.75 || b.y > 1.4) { V.brass = null; return; }
  const ctx = V.ctx, H = V.hh, L = H * 0.12 * b.s, w = L * 0.3, a = Math.min(1, (0.75 - b.t) * 6);
  ctx.save(); ctx.translate(cam.cx + b.x * H, cam.cy + b.y * H); ctx.rotate(b.r); ctx.scale(1, 1);
  // drawn four times, each a little larger and fainter: out of focus without a blur
  for (let i = 3; i >= 0; i--) {
    const g = i * L * 0.05; ctx.globalAlpha = a * [0.75, 0.3, 0.17, 0.1][i]; ctx.fillStyle = i ? '#a87a2c' : '#c9983f';
    ctx.beginPath(); ctx.moveTo(-L / 2 - g, -w / 2 - g); ctx.lineTo(L * 0.22 + g, -w / 2 - g); ctx.lineTo(L * 0.32 + g, -w * 0.3 - g); ctx.lineTo(L / 2 + g, -w * 0.3 - g); ctx.lineTo(L / 2 + g, w * 0.3 + g); ctx.lineTo(L * 0.32 + g, w * 0.3 + g); ctx.lineTo(L * 0.22 + g, w / 2 + g); ctx.lineTo(-L / 2 - g, w / 2 + g); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = a * 0.6; ctx.fillStyle = '#ffe9b0'; ctx.fillRect(-L * 0.46, -w * 0.3, L * 0.64, w * 0.2);
  ctx.restore();
};

// Muzzle smoke drifting across the glass, and the bookkeeping of the figure flash.
// Drawn after the world and before the lens, so it is part of the picture, under the reticle.
View.prototype.drawGlassFx = function (sim, cam, dt) {
  const V = this, ctx = V.ctx;
  if (V.flashing && V.flashing.length) { for (let i = V.flashing.length - 1; i >= 0; i--) { const a = V.flashing[i]; if (--a._flash <= 0) { a._flash = 0; V.flashing.splice(i, 1); } } }
  V.drawBrass(cam, dt);
  const S = V.smoke; if (!S) return;
  if (V.lite > 1) { V.smoke = null; return; }
  S.t += dt;
  const t = S.t, life = 0.9 + 0.8 * S.k; if (t > life) { V.smoke = null; return; }
  const cx = cam.cx, cy = cam.cy, R = V.R, pal = sim.S && sim.S.pal, dark = pal ? pal.dark || 0 : 0;
  const col = dark > 0.5 ? '#6f7680' : '#d5d8dc', u = t / life;
  const fade = smooth(t / 0.08) * (1 - u) * (1 - u);
  if (fade < 0.01) return;
  const blob = kxBlob(col), sg = V.puffs(); // (on a soft sheet of its own, laid down once: src/06d_glass.js)
  // a cloud rolling up from below the line of sight (the muzzle sits under the scope) and off with the wind
  const drift = clamp(S.wind * 0.09, -0.6, 0.6), blast = 1 + 0.8 * (1 - smooth(t / 0.35)); // thick at first, thinning as it spreads
  for (let i = 0; i < 8; i++) {
    const ph = S.seed + i * 2.17, sx = Math.sin(ph) * 0.5, gr = easeOut(t / (0.45 + 0.1 * i));
    const x = cx + R * (sx * 0.6 + drift * t * (0.8 + 0.1 * i) + (i - 3.5) * 0.13), y = cy + R * (1.1 - (0.6 + 0.15 * Math.cos(ph)) * gr - 0.14 * t);
    const r = R * (0.24 + 0.55 * gr) * (0.7 + 0.5 * S.k) * (0.85 + 0.25 * Math.cos(ph * 1.7));
    const a = 0.3 * S.k * fade * blast * (0.75 + 0.25 * Math.sin(ph * 3.1));
    if (a < 0.01 || r < 2) continue;
    sg.globalAlpha = Math.min(1, a * 1.25); sg.drawImage(blob, x - r * 1.15, y - r * 1.15, r * 2.3, r * 2.3);
  }
  V.puffsDown(); ctx.globalAlpha = 1;
};

// The hit-stop: true while the scope picture should stay as it is (the frame of the hit).
View.prototype.fxHold = function (dt) {
  const V = this;
  if (!(V.hs > 0)) return false;
  V.hs -= dt;
  if (!V.hsDrawn) { V.hsDrawn = true; return false; }
  return true;
};

// 'kill' and 'wound' come just before the 'hit' they belong to: remember who it was.
View.prototype.fxHurt = function (e, sim) { this._hurt = { id: e.id, t: sim.t }; };

View.prototype.fxHit = function (e, sim) {
  const V = this, hu = V._hurt, a = hu && Math.abs(hu.t - sim.t) < 1e-6 ? sim.byId[hu.id] : null;
  const st = sim.st || {}, C = rdCal(st.cal), gore = V.gore !== false, z = e.plane.z;
  const R = a && a.rd && a.dead ? a.rd : null;
  let b = null; for (let i = sim.bullets.length - 1; i >= 0 && !b; i--) b = sim.bullets[i];
  const v = R && R.v ? R.v : b ? [b.vx, b.vy, b.vz] : [0, 0, 800], vi = Math.hypot(v[0], v[1], v[2]) || 1;
  const pw = R ? R.power : rdPower(C.kg, vi), head = e.part === 'head', limb = !e.lethal;
  const k = (limb ? 0.55 : head ? 1.05 : 1) * (0.5 + 0.55 * C.size + 0.25 * pw);
  const rng = makeRng(((e.x * 9973) ^ (e.y * 7919) ^ (sim.t * 977)) | 0);
  // the burst: a ragged star of spikes round the hole
  const sp = []; const n = 8 + Math.round(4 * C.size);
  for (let i = 0; i < n; i++) sp.push((i + rng.r(-0.3, 0.3)) / n * TAU, rng.r(0.45, 1));
  // spray thrown back toward us (and, from a round that went through, more of it), falling as it flies
  const nd = Math.round((gore ? 7 : 5) + 16 * k * (gore ? 1 : 0.5)), drops = new Float32Array(nd * 7);
  const vx0 = v[0] / vi;
  for (let i = 0; i < nd; i++) {
    const an = rng.f() * TAU, sp2 = rng.r(0.6, 2.6) * (0.7 + 0.6 * k);
    drops.set([e.x, e.y, z - 0.05, Math.cos(an) * sp2 - vx0 * 1.5, Math.sin(an) * sp2 * 0.8 + 0.8, -rng.r(1.2, 4.5) * (0.6 + 0.6 * k), rng.r(0.006, 0.016) * (0.7 + 0.5 * k)], i * 7);
  }
  // flecks of whatever they wear where the round went in
  const L = (a && a.look) || {}, fg = a && a._fg;
  const cloth = head ? (L.hat && L.hat !== 'helmet' ? L.hatCol || '#2a2d33' : L.hair ? L.hairCol || '#4a3a2a' : '#1a1c21') : (e.part === 'leg' ? (fg && fg.legs) || '#2a2f3a' : L.coat || L.smock || L.dress || L.vest || (fg && fg.top) || '#3c424b');
  const nf = Math.round(3 + 5 * k), fl = new Float32Array(nf * 10);
  for (let i = 0; i < nf; i++) {
    const an = rng.r(-0.3, Math.PI + 0.3), s2 = rng.r(0.8, 2.6) * (0.7 + 0.4 * k);
    fl.set([e.x, e.y, z - 0.04, Math.cos(an) * s2 - vx0 * 1.2, Math.sin(an) * s2 * 0.9 + 0.5, -rng.r(0.4, 2), rng.f() * TAU, rng.r(-18, 18), rng.r(0.014, 0.03), rng.r(0.008, 0.016)], i * 10);
  }
  V.add({ k: 'hitfx', t: 0, life: 1.1, draw: hfxDraw, x: e.x, y: e.y, z: z - 0.06, R: (0.07 + 0.2 * C.size + 0.05 * pw) * (limb ? 0.65 : head ? 1.1 : 1), sp, drops, nd, fl, nf, gore, cloth: mix(cloth, '#000000', 0.08), dust: '#cfc6b6' });
  // the figure flashes for one frame, and the picture holds on it (never during the kill camera, which has its own beat)
  const G = CB.Game;
  if (!(G && (G.cine || G.coach)) && V.mode !== 'plain') {
    if (a) { a._flash = 1; (V.flashing || (V.flashing = [])).push(a); }
    V.hs = HFX_STOP; V.hsDrawn = false;
  }
  V.hitMark = e.lethal ? 1 : 0.6; V.hitKill = !!e.lethal;
  // a wound that does not kill: note where on the body it is, for the picture (see figWounded in src/03_figures.js)
  if (a && !a.dead && !e.lethal) figNoteWound(a, e.part, e.x - a.x, e.y - a.y, sim.t);
};

// Draws one hit (ctx is in CSS pixels; the particle loop has set it up).
function hfxDraw(V, sim, ctx, f, dt) {
  const t = f.t, P = V.project(sim, f.x, f.y, f.z), s = P[2], g = 9.8 * dt;
  // ---- the burst at the hole: at full size almost at once, then gone in a quarter of a second
  if (t < 0.3) {
    const grow = 0.6 + 0.4 * easeOut(t / 0.035), a = t < 0.07 ? 1 : 1 - (t - 0.07) / 0.23, r = f.R * s * grow;
    if (r > 0.8 && a > 0.02) {
      ctx.globalAlpha = a * (f.gore ? 1 : 0.75); ctx.fillStyle = f.gore ? '#7a0a12' : f.dust;
      ctx.beginPath();
      const sp = f.sp, n = sp.length / 2;
      for (let i = 0; i < n; i++) {
        const an = sp[i * 2], l = sp[i * 2 + 1], an2 = an + Math.PI / n;
        const x1 = P[0] + Math.cos(an) * r * l, y1 = P[1] - Math.sin(an) * r * l, x2 = P[0] + Math.cos(an2) * r * 0.32, y2 = P[1] - Math.sin(an2) * r * 0.32;
        if (i === 0) ctx.moveTo(x1, y1); else ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.closePath();
      // a drop flung off the end of every long spike
      for (let i = 0; i < n; i++) { const l = sp[i * 2 + 1]; if (l < 0.78) continue; const an = sp[i * 2], d = r * (l + 0.22 + 0.5 * t), dr = r * 0.09 * l; ctx.moveTo(P[0] + Math.cos(an) * d + dr, P[1] - Math.sin(an) * d); ctx.arc(P[0] + Math.cos(an) * d, P[1] - Math.sin(an) * d, dr, 0, TAU); }
      ctx.fill();
      if (f.gore) {
        // the wet middle: a brighter splash turned against the first, and the hole
        ctx.fillStyle = '#a8121d'; ctx.beginPath();
        for (let i = 0; i < n; i += 2) { const an = sp[i * 2] + 0.2, l = sp[i * 2 + 1] * 0.55, an2 = an + Math.PI / n; const x1 = P[0] + Math.cos(an) * r * l, y1 = P[1] - Math.sin(an) * r * l; if (i === 0) ctx.moveTo(x1, y1); else ctx.lineTo(x1, y1); ctx.lineTo(P[0] + Math.cos(an2) * r * 0.22, P[1] - Math.sin(an2) * r * 0.22); }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#2a0205'; ctx.beginPath(); ctx.arc(P[0], P[1], r * 0.16, 0, TAU); ctx.fill();
      }
      else { ctx.globalAlpha = a * 0.45; ctx.fillStyle = '#e4ddcf'; ctx.beginPath(); ctx.arc(P[0], P[1] - r * 0.2, r * (0.7 + 0.8 * t), 0, TAU); ctx.fill(); }
    }
  }
  // ---- the spray back toward us: drops that grow as they come closer, and fall
  const D = f.drops, life = 0.55;
  if (t < life) {
    ctx.globalAlpha = 1 - (t / life) * (t / life); ctx.fillStyle = f.gore ? '#8a0e17' : '#b9b0a0';
    ctx.beginPath();
    for (let i = 0; i < f.nd; i++) {
      const o = i * 7;
      D[o] += D[o + 3] * dt; D[o + 1] += D[o + 4] * dt; D[o + 2] += D[o + 5] * dt; D[o + 4] -= g;
      const q = V.project(sim, D[o], D[o + 1], D[o + 2]), r = Math.max(0.7, D[o + 6] * q[2]);
      ctx.moveTo(q[0] + r, q[1]); ctx.arc(q[0], q[1], r, 0, TAU);
    }
    ctx.fill();
  }
  // ---- flecks of cloth, tumbling (thin when edge on), falling a little slower than drops
  const F = f.fl;
  if (t < 0.9) {
    ctx.globalAlpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.3; ctx.fillStyle = f.cloth; ctx.beginPath();
    for (let i = 0; i < f.nf; i++) {
      const o = i * 10;
      F[o + 3] *= 1 - 2.5 * dt; F[o] += F[o + 3] * dt; F[o + 1] += F[o + 4] * dt; F[o + 2] += F[o + 5] * dt; F[o + 4] -= g * 0.55; F[o + 6] += F[o + 7] * dt;
      const q = V.project(sim, F[o], F[o + 1], F[o + 2]), w = Math.max(0.8, F[o + 8] * q[2]), h = Math.max(0.5, F[o + 9] * q[2] * Math.abs(Math.cos(F[o + 6] * 0.7)));
      const c = Math.cos(F[o + 6]), sn = Math.sin(F[o + 6]);
      ctx.moveTo(q[0] + c * w - sn * h, q[1] + sn * w + c * h); ctx.lineTo(q[0] - c * w - sn * h, q[1] - sn * w + c * h);
      ctx.lineTo(q[0] - c * w + sn * h, q[1] - sn * w - c * h); ctx.lineTo(q[0] + c * w + sn * h, q[1] + sn * w - c * h); ctx.closePath();
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- the round on its way, and what it strikes ----------------------------------------------------
// The trace: a bullet drags a ripple through the air that a scope can just see. A pale core close
// behind the round, a wider, fainter wake that spreads and drifts with the wind, gone in half a second.
View.prototype.drawTrace = function (sim, cam, farStop) {
  const V = this, ctx = V.ctx, st = sim.st, ez = cam.ez, wind = sim.wind();
  for (let i = sim.bullets.length - 1; i >= 0; i--) {
    const b = sim.bullets[i], age = b.alive ? 0 : sim.t - b.endT; if (age > 0.7) { if (b.endT !== undefined && sim.t - b.endT > 4) break; continue; }
    const tr = b.trail, n = tr.length; if (n < 3) continue;
    const st2 = b.st || st, now = sim.t, P = V._trP || (V._trP = []); P.length = 0;
    const i0 = Math.max(0, n - 100);
    for (let j = i0; j < n; j++) {
      const q = tr[j]; if (q[2] - ez < 14) continue; if (q[2] > farStop) break;
      const back = (n - 1 - j) / Math.max(1, n - i0), p = V.project(sim, q[0] + wind * 0.05 * back, q[1], q[2]);
      P.push(p[0], p[1], back);
    }
    if (P.length < 6) continue;
    const fade = Math.pow(1 - age / 0.7, 1.5), m = P.length / 3;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // three passes, each one line per few points, so a trail costs a couple of dozen short strokes
    const pass = (from, w0, w1, col, a0) => {
      const k0 = Math.floor(m * (1 - from)), steps = 8, len = m - k0; if (len < 2) return;
      for (let s = 0; s < steps; s++) {
        const a = k0 + Math.floor((len - 1) * s / steps), e = k0 + Math.floor((len - 1) * (s + 1) / steps); if (e <= a) continue;
        const u = (s + 1) / steps; // 1 at the round, 0 far behind
        ctx.beginPath(); ctx.moveTo(P[a * 3], P[a * 3 + 1]); for (let j = a + 1; j <= e; j++) ctx.lineTo(P[j * 3], P[j * 3 + 1]);
        ctx.strokeStyle = 'rgba(' + col + ',' + (a0 * u * fade).toFixed(3) + ')'; ctx.lineWidth = w1 + (w0 - w1) * (1 - u); ctx.stroke();
      }
    };
    if (st2.tracer) { pass(1, 7, 3, '255,96,40', 0.22); pass(0.8, 2.6, 2.2, '255,150,90', 0.9); }
    else { pass(1, 9, 3.4, '235,242,255', 0.13); pass(0.7, 2.6, 1.3, '255,255,255', 0.42); }
    if (b.alive && b.z <= farStop) {
      const h = V.project(sim, b.x, b.y, b.z), r = st2.tracer ? 13 : 7;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = st2.tracer ? 0.9 : 0.5; ctx.drawImage(kxBlob(st2.tracer ? '#ff7832' : '#ffffff'), h[0] - r, h[1] - r, r * 2, r * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = st2.tracer ? '#ffe0c0' : 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(h[0], h[1], st2.tracer ? 2.2 : 1.5, 0, TAU); ctx.fill();
    }
    ctx.lineCap = 'butt';
  }
};

// What the ground, a wall, water or steel does when a round lands. One effect per strike, everything
// in it worked out when it lands and drawn from soft sprites: a flash or a dark heart at the point of
// impact, a plume with its own shape, and bits thrown out of it. Never smaller than a few pixels, so
// you can always see where a long shot went.
//   up, out: how high the plume climbs and how wide it opens (metres); hang: how long it stays
//   bits: how many pieces are thrown and what they look like
const HFX_MAT = {
  dirt: { dust: '#b79c74', dark: '#5d4a34', up: 1.25, out: 0.42, hang: 1.7, puffs: 9, bits: 12, bit: 'clod', cols: ['#5d4a34', '#7a6446'] },
  snow: { dust: '#f3f7fb', dark: '#c9d6e2', up: 1.35, out: 0.55, hang: 1.5, puffs: 10, bits: 14, bit: 'clod', cols: ['#ffffff', '#dfe8f0'] },
  wood: { dust: '#cdae80', dark: '#4a3420', up: 0.3, out: 0.4, hang: 0.8, puffs: 5, bits: 13, bit: 'splinter', cols: ['#d8b888', '#9c7446', '#efd9b4'] },
  soft: { dust: '#d8d2c6', dark: '#4a4640', up: 0.25, out: 0.35, hang: 0.9, puffs: 5, bits: 7, bit: 'clod', cols: ['#b8b2a6', '#8a857b'] },
  wall: { dust: '#d6cdbf', dark: '#6b6257', up: 0.35, out: 0.62, hang: 1.5, puffs: 8, bits: 12, bit: 'chip', cols: ['#a59a8b', '#7d7368', '#cfc5b6'] },
  metal: { dust: '#b9c0c8', dark: '#2a2d33', up: 0.15, out: 0.28, hang: 0.6, puffs: 3, bits: 16, bit: 'spark', cols: ['#fff0c0', '#ffc65a'], star: 1 },
  hard: { dust: '#cdd1d6', dark: '#3a3e45', up: 0.2, out: 0.4, hang: 0.9, puffs: 4, bits: 13, bit: 'spark', cols: ['#fff0c0', '#ffd98a'], star: 0.7 },
  glass: { dust: '#e6f2fb', dark: '#20262e', up: 0.1, out: 0.3, hang: 0.5, puffs: 2, bits: 12, bit: 'shard', cols: ['#e4f3ff', '#a9c8dd'], star: 0.5 },
  interior: { dust: '#e9e2d0', dark: '#4a443a', up: 0.12, out: 0.26, hang: 0.6, puffs: 3, bits: 4, bit: 'chip', cols: ['#d8cfba'] },
  water: { dust: '#e4f1fa', dark: '#9fc4dc', up: 2.1, out: 0.3, hang: 1.0, puffs: 6, bits: 20, bit: 'drop', cols: ['#eef7fd', '#bfdcee'], ring: 1 },
};
View.prototype.fxImpact = function (e, sim) {
  const V = this, M = HFX_MAT[e.mat] || HFX_MAT.wall, R = Math.random, size = (0.75 + 0.45 * (rdCal((sim.st || {}).cal).size || 0.6)) * (e.small ? 0.55 : 1);
  if (!e.small) V.lastImpact = { x: e.x, y: e.y, z: e.z, st: sim.t };
  const ground = e.ground || e.mat === 'water', pf = [], bt = [];
  const np = Math.round(M.puffs * 2.4);
  for (let i = 0; i < np; i++) {
    const u = (i + 0.5) / np, a = ground ? Math.PI / 2 + (R() - 0.5) * 0.9 : (i * 2.4 + R() * 0.8), l = Math.sqrt(R() * 0.9 + 0.1); // along the ground a fan going up, on a wall a ragged ring
    pf.push(ground ? Math.cos(a) * M.up * u * 0.55 + (R() - 0.5) * M.out * 0.5 : Math.cos(a) * M.out * l, ground ? M.up * u * (0.75 + R() * 0.5) : Math.sin(a) * M.out * l * 0.85 + 0.06, (0.05 + 0.1 * R()) * (1.3 - 0.5 * u), R() * 0.03 + u * 0.05, 0.6 + R() * 0.8);
  }
  for (let i = 0; i < M.bits; i++) {
    const a = ground ? Math.PI / 2 + (R() - 0.5) * 1.5 : R() * TAU, v = (M.bit === 'spark' ? 5 + R() * 8 : M.bit === 'drop' ? 2.5 + R() * 4.5 : 1.4 + R() * 3.4) * size;
    bt.push(Math.cos(a) * v * (ground ? 0.6 : 1), Math.sin(a) * v + (ground ? 1 : 0.7), R() * TAU, (R() - 0.5) * 26, 0.5 + R() * 0.7, Math.floor(R() * M.cols.length));
  }
  V.add({ k: 'impactfx', t: 0, life: M.hang + 0.5, draw: hfxImpact, x: e.x, y: e.y, z: e.z - 0.02, M, size, pf, bt, ground, wind: sim.wind ? sim.wind() : 0, rot: R() * TAU, air: (sim.S && sim.S.pal.amb) || M.dust, dim: clamp(1 - ((sim.S && sim.S.pal.dark) || 0) * 0.5, 0.4, 1) });
};
function hfxImpact(V, sim, ctx, f, dt) {
  const p = V.project(sim, f.x, f.y, f.z), M = f.M, t = f.t, s = Math.max(p[2] * f.size, 11), X = p[0], Y = p[1], cam = V.cam; // (s: pixels to the metre, never so few that it vanishes)
  if (Math.abs(X - cam.cx) > cam.hw * 1.3 || Math.abs(Y - cam.cy) > cam.hh * 1.5) return;
  // the plume: thrown up in a tenth of a second, then it opens, leans with the wind and thins
  const dust = f.dim < 0.75 ? mix(M.dust, '#1a2030', 0.45) : mix(M.dust, f.air, 0.16), blob = kxBlob(dust), shade = kxBlob(mix(dust, M.dark, 0.35)), pf = f.pf, go = easeOut(clamp(t / 0.22, 0, 1)), u = clamp(t / M.hang, 0, 1);
  const fallY = M.bit === 'drop' ? 4.4 * t * t : 0;   // (a column of water falls back; dust hangs)
  if (u < 1) {
    ctx.globalAlpha = 1;
    for (let i = 0; i < pf.length; i += 5) {
      const born = clamp((t - pf[i + 3]) / 0.09, 0, 1); if (!born) continue;
      const r = s * pf[i + 2] * (0.6 + 0.6 * go + 1.5 * u * pf[i + 4]), x = X + s * (pf[i] * (0.5 + 0.7 * go + 0.5 * u) + f.wind * 0.16 * t * pf[i + 4]), y = Y - s * Math.max(-0.05, pf[i + 1] * go + 0.14 * t - fallY * (0.4 + pf[i + 1] * 0.3));
      ctx.globalAlpha = born * Math.pow(1 - u, 1.7) * (i % 3 ? 0.5 : 0.62); ctx.drawImage(i % 4 ? blob : shade, x - r * 1.5, y - r * 1.5, r * 3, r * 3);
    }
  }
  // the dark heart of the strike, gone almost at once
  if (t < 0.16) { const r = s * 0.16; ctx.globalAlpha = (1 - t / 0.16) * 0.7; ctx.drawImage(kxBlob(M.dark), X - r * 1.4, Y - r * 1.4, r * 2.8, r * 2.8); }
  // steel and stone answer with a flash
  if (M.star && t < 0.09) {
    const q = 1 - t / 0.09, r = Math.max(9, s * 0.42) * M.star * (0.7 + 0.3 * q);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = q; ctx.drawImage(kxBlob('#ffdf9a'), X - r, Y - r, r * 2, r * 2);
    ctx.fillStyle = '#fffbe8'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = f.rot + i * TAU / 8, l = r * (i & 1 ? 0.16 : i & 2 ? 1.1 : 0.75); const px = X + Math.cos(a) * l, py = Y + Math.sin(a) * l; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  // rings spreading on the water
  if (M.ring && t < 1.1) { ctx.strokeStyle = 'rgba(232,244,252,1)'; for (let i = 0; i < 2; i++) { const q = clamp((t - i * 0.18) / 0.8, 0, 1); if (q <= 0 || q >= 1) continue; ctx.globalAlpha = (1 - q) * 0.6; ctx.lineWidth = Math.max(0.8, s * 0.03 * (1 - q)); ctx.beginPath(); ctx.ellipse(X, Y, s * (0.15 + 0.9 * q), s * (0.03 + 0.14 * q), 0, 0, TAU); ctx.stroke(); } }
  // the bits: one path for each colour
  const life = M.bit === 'spark' ? 0.38 : 0.85; if (t < life) {
    const B = f.bt, a = 1 - Math.pow(t / life, 3), g = 4.9 * t * t, dg = M.bit === 'spark' ? 0.55 : 1;
    ctx.globalAlpha = a; ctx.lineCap = 'round';
    for (let c = 0; c < M.cols.length; c++) {
      ctx.beginPath(); ctx.strokeStyle = ctx.fillStyle = f.dim < 0.75 && M.bit !== 'spark' ? mix(M.cols[c], '#1a2030', 0.4) : M.cols[c];
      for (let i = 0; i < B.length; i += 6) {
        if (B[i + 5] !== c) continue;
        const drag = M.bit === 'spark' ? (1 - Math.exp(-t * 5)) / 5 : t, wx = B[i] * drag, wy = B[i + 1] * drag - g * dg; if (f.ground && wy < -0.05) continue;
        const x = X + wx * s, y = Y - wy * s, z = B[i + 4];
        if (M.bit === 'spark') { const k = Math.exp(-t * 5) * 0.035, vy = B[i + 1] * k - 9.8 * t * dg * 0.03; ctx.moveTo(x, y); ctx.lineTo(x - B[i] * k * s, y + vy * s); }
        else if (M.bit === 'splinter') { const l = Math.max(1.6, 0.075 * z * s), an = B[i + 2] + B[i + 3] * t; ctx.moveTo(x - Math.cos(an) * l, y - Math.sin(an) * l); ctx.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); }
        else if (M.bit === 'drop' || M.bit === 'clod') { const r = Math.max(0.7, 0.032 * z * s); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
        else { const r = Math.max(1, 0.05 * z * s), an = B[i + 2] + B[i + 3] * t, co = Math.cos(an) * r, si = Math.sin(an) * r; ctx.moveTo(x + co, y + si); ctx.lineTo(x - si * 0.8, y + co * 0.8); ctx.lineTo(x - co * 0.6, y - si * 0.6); ctx.closePath(); }
      }
      if (M.bit === 'spark' || M.bit === 'splinter') { ctx.lineWidth = M.bit === 'spark' ? clamp(0.03 * s, 0.9, 2.2) : clamp(0.022 * s, 0.8, 2); ctx.stroke(); } else ctx.fill();
    }
    ctx.lineCap = 'butt';
  }
  ctx.globalAlpha = 1;
}
// A pane goes: a white crack star for a couple of frames under the falling shards.
View.prototype.fxGlass = function (e) {
  const sp = []; for (let i = 0; i < 11; i++) sp.push(i / 11 * TAU + (Math.random() - 0.5) * 0.4, 0.35 + Math.random() * 0.65);
  this.add({ k: 'crackfx', t: 0, life: 0.22, x: e.x, y: e.y, z: e.plane.z, draw(V, sim, ctx, f) {
    const p = V.project(sim, f.x, f.y, f.z), r = Math.max(8, 0.75 * p[2]), a = 1 - f.t / f.life;
    ctx.globalAlpha = a * 0.85; ctx.strokeStyle = '#f4fbff'; ctx.lineWidth = clamp(0.02 * p[2], 0.8, 1.8); ctx.beginPath();
    for (let i = 0; i < sp.length; i += 2) { ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + Math.cos(sp[i]) * r * sp[i + 1], p[1] + Math.sin(sp[i]) * r * sp[i + 1]); const j = (i + 2) % sp.length, q = 0.38; ctx.moveTo(p[0] + Math.cos(sp[i]) * r * q * sp[i + 1], p[1] + Math.sin(sp[i]) * r * q * sp[i + 1]); ctx.lineTo(p[0] + Math.cos(sp[j]) * r * q * sp[j + 1], p[1] + Math.sin(sp[j]) * r * q * sp[j + 1]); }
    ctx.stroke(); ctx.globalAlpha = 1;
  } });
};
