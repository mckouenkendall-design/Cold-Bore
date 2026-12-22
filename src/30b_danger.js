// ---------------------------------------------------------------------------
// Danger: people in a mission who look for YOU, and shoot back.
//
// Give a guard or a gunman `hunter: {...}` and he becomes a marksman with a scope. The rules
// are the same every time and never roll dice:
//
//   SWEEP    He swings his scope back and forth: `away` seconds elsewhere, then `at` seconds on
//            your hill. His lens glints while it points at you (it brightens for LENS_RISE
//            seconds first, so nobody is caught out). A shot fired while it is dark is not seen.
//   SEARCH   He saw your muzzle flash, heard an uncovered shot, or found trouble near him. For `hold`
//            seconds he keeps his scope on your hill. Keep your finger off the trigger and he
//            gives up and goes back to sweeping.
//   AIM      You fired again while he was searching. Now he knows. `aim` seconds later he shoots.
//            Drop him first: that is the only way out.
//   HIT      His first round costs you: a cracked scope, your breath, and the clean star. After it he
//            goes back to SEARCH, so holding your fire still loses him. The second round ends the
//            contract.
//
// A shot that puts him down in any of these ends the matter, so one good round is always an answer.
//
// It all runs inside Sim.step from nothing but the clock and the shots you fire, so a retry, the
// test bot and the shot oracle (which films the kill camera ahead of time) all see the same thing.
// sim.hunted is 0 (nobody is on to you), 1 (searching) or 2 (aiming). Mission scripts and the test
// bot use lensAway(sim, seconds): true while every scope will stay dark that long.
// ---------------------------------------------------------------------------
const HUNT = { away: 5, at: 3.5, hold: 6, aim: 4.2, hits: 2 };
const LENS_RISE = 0.9;

// Where a marksman is in his sweep: { at: pointed at you now, k: how bright the lens is, 0 to 1,
// left: seconds until that changes }.
function lensAt(h, t) {
  const T = h.away + h.at, u = (((t + h.phase) % T) + T) % T, at = u >= h.away;
  const k = at ? Math.min(1, 0.7 + (u - h.away) * 1.5) * Math.min(1, (T - u) / 0.35) : Math.max(0, 1 - (h.away - u) / LENS_RISE) * 0.6;
  return { at, k, left: at ? T - u : h.away - u };
}
const hunterUp = (a) => !a.dead && !a.gone && !a.hidden && a.hunter && a.hunter.mode !== 'off';
function lensAway(sim, sec) {
  const L = sim.hunters; if (!L) return true;
  for (let i = 0; i < L.length; i++) {
    const a = L[i], h = a.hunter; if (!hunterUp(a)) continue;
    if (h.mode !== 'sweep') return false;
    const q = lensAt(h, sim.t); if (q.at || q.left < sec) return false;
  }
  return true;
}
CB.lensAt = lensAt; CB.lensAway = lensAway;

// (called by Sim.addActor)
Sim.prototype.addHunter = function (a, o) {
  a.hunter = Object.assign({ phase: 0, mode: o.wake ? 'off' : 'sweep', t: 0, len: 0 }, HUNT, o);
  (this.hunters = this.hunters || []).push(a);
};

Sim.prototype.huntMode = function (a, mode, sec) {
  const sim = this, h = a.hunter, was = h.mode;
  h.mode = mode; h.t = sec || 0; h.len = sec || 0;
  if (mode === was) return;
  sim.ev.push({ k: 'hunt', id: a.id, mode });
  if (mode === 'search' && was === 'sweep') sim.ev.push({ k: 'spotted', id: a.id, role: a.role }); // the sting
  if (mode === 'lock') sim.ev.push({ k: 'spotted', id: a.id, role: a.role });
  if (mode === 'sweep' && was === 'search') sim.emit('lost:' + a.id);
  // said once each, in plain words, the first time it happens
  sim.huntSaid = sim.huntSaid || {};
  if (mode === 'search' && !sim.huntSaid.s) { sim.huntSaid.s = 1; sim.msg('hint', 'He saw something and he is searching for you. Shoot him now, or hold your fire until his scope moves on.', 7); }
  if (mode === 'lock' && !sim.huntSaid.l) { sim.huntSaid.l = 1; sim.msg('hint', 'He knows where you are. Drop him before he fires.', 5); }
};

Sim.prototype.stepHunters = function (dt) {
  const sim = this, st = sim.stats;
  const fired = st.shots > (sim._huntShots || 0), heard = st.heard > (sim._huntHeard || 0);
  sim._huntShots = st.shots; sim._huntHeard = st.heard;
  sim.hunted = 0;
  for (let i = 0; i < sim.hunters.length; i++) {
    const a = sim.hunters[i], h = a.hunter;
    if (a.dead || a.gone || a.hidden) continue;
    if (h.mode === 'off') { if (!sim.did(h.wake)) continue; h.phase -= sim.t; h.mode = 'sweep'; }
    if (sim.winAt || sim.failInfo) { if (h.mode !== 'sweep') h.mode = 'sweep'; continue; }
    if (h.mode === 'sweep') {
      const trouble = a.state !== 'calm' && !h.warned; if (trouble) h.warned = true;
      if ((fired && lensAt(h, sim.t).at) || heard || trouble) sim.huntMode(a, 'search', h.hold);
    } else if (h.mode === 'search') {
      if (fired) sim.huntMode(a, 'lock', h.aim);
      else if ((h.t -= dt) <= 0) { h.phase = -sim.t; sim.huntMode(a, 'sweep'); } // (he starts by looking away)
    } else if (h.mode === 'lock' && (h.t -= dt) <= 0) sim.huntFire(a);
    // rifle up while his scope is on your hill, down across his chest while he looks elsewhere
    if (h.pose !== false && a.state === 'calm' && a.goal === null) a.anim = a.idle = h.mode !== 'sweep' || lensAt(h, sim.t).k > 0.05 ? 'aimrifle' : 'guard';
    sim.hunted = Math.max(sim.hunted, h.mode === 'lock' ? 2 : h.mode === 'search' ? 1 : 0);
  }
};
Sim.prototype.huntFire = function (a) {
  const sim = this, h = a.hunter, flight = clamp((a.plane.z - sim.eye0.z) / 850, 0.2, 1.6);
  h.firedT = sim.t; sim.huntMode(a, 'search', h.hold + flight);
  sim.ev.push({ k: 'npcshot', x: a.x, y: a.y });
  sim.after(flight, () => sim.huntHit(a)); // once it has left his barrel, dropping him no longer helps
};
// A round arrives at your end. Scripts can call this too, for a gunman who keeps his own time.
Sim.prototype.huntHit = function (a, o) {
  const sim = this, h = Object.assign({}, HUNT, a.hunter, o);
  if (sim.winAt || sim.failInfo || sim.state !== 'play') return;
  const sh = sim.sh, n = sim.stats.grazed = (sim.stats.grazed || 0) + 1, side = a.x >= sim.eye0.x + (sh.ax / 1000) * (a.plane.z - sim.eye0.z) ? 1 : -1;
  sim.giveaway(a, 'flash', { what: h.what || 'saw your muzzle flash and shot back' });
  sim.ev.push({ k: 'grazed', n, side });
  sim.ev.push({ k: 'objhit', kind: 'you', id: 'you', x: a.x, y: a.y, plane: a.plane, tof: 0, dist: 1 }); // (a round striking metal, right beside you)
  sim.holdBreath(false); sh.exhausted = 2.6; sh.breath *= 0.3; sh.recvx -= side * 90; sh.recvy += 130; sim.jolt(0.7);
  if (n >= h.hits) sim.fail('hunted', h.failText || 'He put the second round where the first one had told him to. You never saw which window it came from.', 0.9);
  else sim.msg('hint', h.hitText || 'That was your scope. The next one will not miss. Hold your fire and he will lose you, or drop him.', 7);
};

// ---- on the scope ------------------------------------------------------------------------------
// The glint on his lens, an amber ring and a clock while he searches, a red one closing on him while
// he takes aim, an arrow at the edge when he is off the picture, and the crack his round leaves.
const HUNT_COL = { search: '#ffb347', lock: '#ff4a3d' };
Game.canFF = (function (f0) { return function () { return !(Game.sim && Game.sim.hunted) && f0.call(Game); }; })(Game.canFF);
Game.drawSeen = (function (f0) {
  return function (V) { const F = Game.seenFx; if (F && F.a && F.a.hunter) Game.seenFx = null; /* he has a ring of his own */ f0.call(Game, V); if (Game.sim && (Game.sim.hunters || Game.sim.stats.grazed)) Game.drawHunters(V, Game.sim); };
})(Game.drawSeen);

// A broken lens: drawn once, then only copied.
let huntCrackCv = null;
function huntCrack() {
  if (huntCrackCv) return huntCrackCv;
  const S = 300, cv = huntCrackCv = document.createElement('canvas'), R = makeRng(41); cv.width = cv.height = S * 2;
  const c = cv.getContext('2d'); c.scale(2, 2); c.translate(S / 2, S / 2); c.lineJoin = 'round';
  const rays = [];
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + R.r(-0.2, 0.2), L = R.r(60, 145), p = [[0, 0]]; let x = 0, y = 0, an = a; const n = 5; for (let j = 0; j < n; j++) { an += R.r(-0.22, 0.22); x += Math.cos(an) * L / n; y += Math.sin(an) * L / n; p.push([x, y]); } rays.push(p); }
  const draw = (dx, col, w) => {
    c.strokeStyle = col;
    rays.forEach((p) => { for (let j = 1; j < p.length; j++) { c.lineWidth = w * (1.15 - j / p.length); c.beginPath(); c.moveTo(p[j - 1][0] + dx, p[j - 1][1] + dx); c.lineTo(p[j][0] + dx, p[j][1] + dx); c.stroke(); } });
    c.lineWidth = w * 0.6; for (let k = 1; k < 3; k++) { c.beginPath(); rays.forEach((p, i) => { if ((i * 7 + k) % 4 === 0) return; const q = rays[(i + 1) % rays.length]; c.moveTo(p[k][0] + dx, p[k][1] + dx); c.lineTo(q[k][0] + dx, q[k][1] + dx); }); c.stroke(); }
  };
  draw(1, 'rgba(0,0,0,0.55)', 2.4); draw(0, 'rgba(236,244,250,0.9)', 1.5);
  c.fillStyle = 'rgba(236,244,250,0.85)'; c.beginPath(); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, r = R.r(4, 9); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill();
  return cv;
}
// The red edge of the picture while he aims, drawn once and stretched to fit.
let huntEdgeCv = null;
function huntEdge() {
  if (huntEdgeCv) return huntEdgeCv;
  const cv = huntEdgeCv = document.createElement('canvas'), W = cv.width = 256, H = cv.height = 128, c = cv.getContext('2d');
  [[0, 0, W, 0, 0, 0, 0, 26], [0, H - 26, W, H, 0, H, 0, H - 26], [0, 0, 26, H, 0, 0, 26, 0], [W - 26, 0, W, H, W, 0, W - 26, 0]].forEach((q, i) => {
    const g = c.createLinearGradient(q[4], q[5], q[6], q[7]); g.addColorStop(0, 'rgba(255,50,38,0.8)'); g.addColorStop(0.3, 'rgba(255,50,38,0.28)'); g.addColorStop(1, 'rgba(255,50,38,0)');
    c.fillStyle = g; if (i < 2) c.fillRect(0, i ? H - 26 : 0, W, 26); else c.fillRect(i === 2 ? 0 : W - 26, 0, 26, H);
  });
  return cv;
}
Game.drawHunters = function (V, sim) {
  const ctx = V.ctx, sf = Game.safe || { l: 0, r: 0 }, n = sim.stats.grazed || 0;
  if (sim._grazeSeen !== n) { sim._grazeSeen = n; sim._grazeRt = V.rt; if (n && navigator.vibrate) { try { navigator.vibrate(120); } catch (e) { /* fine */ } } }
  ctx.save(); ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  for (let i = 0; i < (sim.hunters || []).length; i++) {
    const a = sim.hunters[i], h = a.hunter;
    if (!hunterUp(a) || !a.plane || sim.winAt) continue;
    const J = actorJoints(a), hx = a.x + J.head[0] + a.face * 0.3, hy = a.y + J.head[1] - 0.02, p = V.project(sim, hx, hy, a.plane.z), x = p[0], y = p[1], m = p[2];
    const q = lensAt(h, sim.t), k = h.mode === 'sweep' ? q.k : h.mode === 'lock' ? 1 : 0.8 + 0.2 * Math.sin(V.rt * 7);
    const inside = V.round ? Math.hypot(x - V.cx, y - V.cy) < V.R - 24 : x > sf.l + 90 && x < V.W - sf.r - 40 && y > 40 && y < V.H - 40;
    if (inside && k > 0.02) { // the glint: a small bright lens with four thin rays
      const r = clamp(m * 0.75, 9, 34) * k, col = h.mode === 'lock' ? '255,214,205' : '255,255,255';
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(' + col + ',' + (0.16 * k).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(x, y, r * 0.75, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(' + col + ',' + (0.9 * k).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x, y - r * 0.07 - 0.5); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r * 0.07 + 0.5); ctx.closePath();
      ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.07 + 0.5, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.07 - 0.5, y); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, r * 0.17), 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    if (h.mode === 'sweep') continue;
    const lock = h.mode === 'lock', col = HUNT_COL[h.mode], left = clamp(h.t / Math.max(0.1, h.len), 0, 1), word = lock ? 'AIMING AT YOU  ' + fmt(Math.max(0, h.t), 1) : 'LOOKING FOR YOU';
    if (inside) {
      const r0 = clamp(m * 0.95, 20, 64), r = lock ? r0 * (0.55 + 0.9 * left) : r0;
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
      ctx.lineWidth = 1.2; ctx.strokeStyle = rgba(col, 0.4); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
      ctx.lineWidth = 2.8; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * left); ctx.stroke();
      Game.label(ctx, word, clamp(x, sf.l + 160, V.W - sf.r - 90), Math.max(56, y - r - 14), col, 12);
    } else { // off the picture: an arrow on the line from the middle to him
      const dx = x - V.cx, dy = y - V.cy, ang = Math.atan2(dy, dx), ex = V.round ? V.R - 40 : (dx < 0 ? V.cx - (sf.l + 150) : V.W - sf.r - 190 - V.cx), ey = V.round ? V.R - 40 : (dy < 0 ? V.cy - 84 : V.H - 116 - V.cy);
      const f = Math.min(Math.abs(ex / (dx || 1e-6)), Math.abs(ey / (dy || 1e-6))), ax = V.cx + dx * f, ay = V.cy + dy * f, s = 1 + 0.08 * Math.sin(V.rt * 9);
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang); ctx.scale(s, s); ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-9, -13); ctx.lineTo(-3, 0); ctx.lineTo(-9, 13); ctx.closePath();
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); ctx.restore();
      Game.label(ctx, word, clamp(ax - Math.cos(ang) * 74, sf.l + 160, V.W - sf.r - 200), ay - Math.sin(ang) * 26, col, 12);
    }
    if (lock) { // a red edge round the whole picture, stronger as his time runs out
      ctx.globalAlpha = 0.45 + 0.35 * (1 - left) + 0.2 * Math.abs(Math.sin(V.rt * (4 + 6 * (1 - left))));
      if (V.round) ctx.drawImage(huntEdge(), V.cx - V.R, V.cy - V.R, V.R * 2, V.R * 2); else ctx.drawImage(huntEdge(), 0, 0, V.W, V.H);
      ctx.globalAlpha = 1;
    }
  }
  if (n) { // his round went through the edge of your scope: the crack stays for the rest of the contract
    const u = V.rt - (sim._grazeRt || 0), S = V.round ? V.R * 0.9 : Math.min(300, V.H * 0.8);
    ctx.globalAlpha = 0.62; ctx.drawImage(huntCrack(), V.round ? V.cx - V.R * 0.95 : V.cx - V.W * 0.3 - S / 2, V.round ? V.cy - V.R * 0.95 : V.H * 0.3 - S / 2, S, S); ctx.globalAlpha = 1;
    if (u < 0.5) { ctx.fillStyle = 'rgba(255,' + (u < 0.07 ? '255,255' : '60,45') + ',' + (0.75 * Math.pow(1 - u / 0.5, 2)).toFixed(3) + ')'; ctx.fillRect(0, 0, V.W, V.H); }
  }
  ctx.restore();
};
