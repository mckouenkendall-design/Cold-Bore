// ---------------------------------------------------------------------------
// The mission simulation. No drawing and no sound in here: it only decides
// what happens. The scope view and the audio engine listen to the events it
// emits. Keeping it separate means the automated tests can play every mission
// thousands of times faster than a person could.
// ---------------------------------------------------------------------------
const WALK = 1.3, RUN = 4.3;

function Sim(M, st, vantageIdx, opts) {
  opts = opts || {};
  const sim = this;
  sim.M = M; sim.st = st; sim.opts = opts;
  // Two loads: the rifle's own rounds, and a few of a second kind (armour-piercing, say) that can
  // be chambered during the mission for the price of one pull of the bolt (see switchAmmo).
  // sim.st is always the load in the chamber; every round in the air keeps the numbers it left with.
  sim.stA = st; sim.stB = null;
  if (opts.ammo2 && st.cfg && opts.ammo2 !== st.cfg.ammo && PART_BY_ID[opts.ammo2] && partFits(PART_BY_ID[opts.ammo2], st.gun)) sim.stB = buildStats(st.id, Object.assign({}, st.cfg, { ammo: opts.ammo2 }));
  sim.flags = opts.flags || {};
  const built = M.setup(K, sim.flags);
  const S = sim.S = built.S; sim.A = built;
  sim.t = 0; sim.ev = []; sim.state = 'play';
  sim.rng = makeRng(hashStr(M.id) + 17);
  sim.shotRng = makeRng(opts.shotSeed === undefined ? (Date.now() & 0xffffff) : opts.shotSeed);
  sim.vantages = M.vantages || [{ name: 'Rooftop', eye: [0, 22, 0] }];
  sim.vi = clamp(vantageIdx || 0, 0, sim.vantages.length - 1);
  const V = sim.vantage = sim.vantages[sim.vi];
  sim.eye0 = { x: V.eye[0], y: V.eye[1], z: V.eye[2] || 0 };
  const W = M.wind || {};
  sim.windBase = (W.v || 0) * (V.windMul === undefined ? 1 : V.windMul); sim.windGust = (W.gust || 0) * (V.windMul === undefined ? 1 : V.windMul);
  sim.rules = Object.assign({ kill: [], destroy: [], protect: [], civFail: true }, M.rules || {});
  sim.actors = []; sim.byId = {}; sim.vehicles = []; sim.bullets = []; sim.kills = []; sim.steam = []; sim.timers = [];
  sim.emitted = {}; sim.msgs = [];
  sim.alarmT = null; sim.coverUntil = -1; sim.coverName = '';
  // heard: how many times anybody heard one of your shots (a bang, or a crack before the job was done)
  sim.stats = { shots: 0, hits: 0, heads: 0, misses: 0, panics: 0, breathUsed: false, longest: 0, accident: 0, wounded: 0, glass: 0, objects: 0, duck: false, collateral: 0, firstShotT: null, maxLead: 0, heard: 0, heardLate: 0, grazed: 0 };
  sim.failInfo = null; sim.winAt = null; sim.endAt = null;
  sim.seenBy = null; // the first person (or camera) who gave the game away: see Sim.giveaway

  // camera limits for this position, worked out from the scene size
  const b = S.bounds, zr = S.refZ - sim.eye0.z;
  sim.lim = { x0: ((b.x0 - sim.eye0.x) / zr) * 1000, x1: ((b.x1 - sim.eye0.x) / zr) * 1000, y0: ((b.y0 - sim.eye0.y) / zr) * 1000, y1: ((b.y1 - sim.eye0.y) / zr) * 1000 };

  // shooter
  const start = V.look || M.look || [0, 8];
  sim.sh = {
    ax: ((start[0] - sim.eye0.x) / zr) * 1000, ay: ((start[1] - sim.eye0.y) / zr) * 1000, zoom: st.zoomMin, zoomT: st.zoomMin,
    swx: 0, swy: 0, recx: 0, recy: 0, recvx: 0, recvy: 0, offx: 0, offy: 0, move: 0,
    breath: st.breath, holding: false, holdK: 0, exhausted: 0,
    ammo: st.mag, reserve: (M.rules && M.rules.reserve !== undefined) ? M.rules.reserve : st.mag * 3 + (st.mag === 1 ? 9 : 0), cycleT: 0, cycleLen: 0, reloadT: 0, reloadLen: 0, chargeT: 0,
    zeroR: st.zero, zeroAng: st.zeroAng, heart: 0, lastFire: -99, sx: 0, sy: 0, pvx: 0, pvy: 0,
    // the load in the chamber (0 the rifle's own rounds, 1 the second kind) and the other one's count
    load: 0, altAmmo: sim.stB ? Math.min(3, Math.max(2, Math.floor(st.mag / 3))) : 0, altReserve: 0,
  };
  if (st.scope.turret && M.range && !opts.noAutoZero) { /* player dials it themselves */ }

  // cast
  const cast = M.cast ? M.cast(built, sim.flags) : [];
  cast.forEach((d) => sim.addActor(d));
  (M.vehicles ? M.vehicles(built, sim.flags) : []).forEach((d) => sim.addVehicle(d));
  sim.triggers = (M.triggers ? M.triggers(built, sim.flags) : []).map((t) => Object.assign({ done: false }, t));
  S.objects.forEach((o) => { if (o.kind === 'cctv') o.seenT = 0; });
  if (M.start) M.start(sim, built);
  // A round that misses everything is only followed (and drawn) a little way past the
  // deepest thing in the scene that matters. Beyond that it is out of sight.
  let fz = S.refZ;
  S.planes.forEach((P) => { if (P.solids.length || P.openings.length) fz = Math.max(fz, P.z); });
  sim.actors.forEach((a) => { if (a.plane) fz = Math.max(fz, a.plane.z); });
  S.objects.forEach((o) => { if (o.plane) fz = Math.max(fz, o.plane.z); });
  sim.farStop = fz + 45;
}

Sim.prototype.addActor = function (d) {
  const sim = this;
  const a = Object.assign({
    role: 'civ', look: {}, x: 0, y: 0, face: 1, anim: 'stand', routine: [], pc: 0, state: 'calm', speed: 1,
    t: sim.rng.r(0, 10), ph: sim.rng.r(0, 6), seed: sim.rng.r(0, 10), wait: 0, goal: null, hidden: false, dead: false, gone: false,
    behind: false, room: null, zone: 'street', susp: 0, suspN: 0, react: 0, stack: [], bubble: null, bubbleT: 0, vx: 0,
  }, d);
  if (d.at) Object.assign(a, d.at);
  a.look = Object.assign({}, d.look || {});
  // anyone the mission shows holding a rifle carries it all the time, and aims it rather than a pistol (see figAimAs)
  if (a.look.gun === undefined && figHoldsRifle(d)) a.look.gun = 'rifle';
  a.idle = a.anim; a.animCur = a.anim; a.animFrom = null; a.animAt = -9; a.faceS = a.face;
  a.routine = (d.routine || []).slice();
  sim.actors.push(a); sim.byId[a.id] = a;
  if (d.hunter) sim.addHunter(a, d.hunter); // a marksman who looks for you (src/30b_danger.js)
  return a;
};
Sim.prototype.addVehicle = function (d) {
  const v = Object.assign({ kind: 'sedan', x: 0, y: 0, dir: 1, v: 0, col: '#30343c', routine: [], pc: 0, wait: 0, seats: [], st: { glass: [], flat: [], moving: false }, gone: false, goal: null, maxV: 0 }, d);
  v.def = CARS[v.kind];
  this.vehicles.push(v); this.byId[v.id] = v;
  v.seats.forEach((aid, i) => { const a = this.byId[aid]; if (a) { a.inVeh = v; a.seat = i; a.anim = 'drive'; a.plane = v.plane; a.zone = 'veh:' + v.id; } });
  return v;
};

Sim.prototype.emit = function (name) { this.emitted[name] = this.t; this.ev.push({ k: 'emit', name }); };
Sim.prototype.did = function (name) { return this.emitted[name] !== undefined; };
Sim.prototype.msg = function (who, text, dur) { const m = { who, text, t: this.t, dur: dur || Math.max(4, text.length * 0.07) }; this.msgs.push(m); this.ev.push({ k: 'msg', who, text, dur: m.dur }); };
Sim.prototype.after = function (sec, fn) { this.timers.push({ t: this.t + sec, fn }); };
Sim.prototype.cover = function (sec, name) { this.coverUntil = Math.max(this.coverUntil, this.t + sec); this.coverName = name || 'noise'; if (name === 'thunder') this.flashT = this.t; this.ev.push({ k: 'cover', name: this.coverName, dur: sec }); };
Sim.prototype.covered = function () { return this.t < this.coverUntil; };
Sim.prototype.wind = function (t) {
  t = t === undefined ? this.t : t;
  return this.windBase + this.windGust * (0.65 * vnoise(t * 0.11, 31) + 0.35 * vnoise(t * 0.37, 57));
};
Sim.prototype.setRoutine = function (id, routine, keepState) {
  const a = typeof id === 'string' ? this.byId[id] : id; if (!a || a.dead) return;
  a.routine = routine.slice(); a.pc = 0; a.wait = 0; a.goal = null; a.stack = []; a.waitFor = null;
  if (!keepState) a.state = 'calm';
  // half way up (or down) to a change of plane that will now never come: lose it as they walk on
  if (a.lift && a.lift.y1) this.ease(a, a.y - a.lift.base, 0, { dist: 1.5 });
};
Sim.prototype.alive = function (id) { const a = this.byId[id]; return !!a && !a.dead; };
Sim.prototype.fail = function (code, text, delay) {
  if (this.failInfo || this.state !== 'play') return;
  this.failInfo = { code, text }; this.endAt = this.t + (delay === undefined ? 1.6 : delay);
  this.ev.push({ k: 'failing', code });
};

// Where the shooter's eye is. It shifts very slightly as the rifle swings,
// which is what makes the near and far layers slide against each other.
Sim.prototype.eye = function () {
  const sh = this.sh;
  return { x: this.eye0.x + sh.ax * 0.011, y: this.eye0.y + sh.ay * 0.004, z: this.eye0.z };
};
Sim.prototype.aimNow = function () {
  const sh = this.sh;
  return { x: sh.ax + sh.swx + sh.recx + sh.offx, y: sh.ay + sh.swy + sh.recy + sh.offy };
};

// ---- shooter ---------------------------------------------------------------
Sim.prototype.moveAim = function (dx, dy) {
  const sh = this.sh, st = this.st;
  sh.ax = clamp(sh.ax + dx * st.pan, this.lim.x0, this.lim.x1);
  sh.ay = clamp(sh.ay + dy * st.pan, this.lim.y0, this.lim.y1);
  sh.move = Math.min(2.2, sh.move + Math.hypot(dx, dy) * 0.035 * (1.25 - st.handling));
};
Sim.prototype.setZoom = function (z) { this.sh.zoomT = clamp(z, this.st.zoomMin, this.st.zoomMax); };
Sim.prototype.holdBreath = function (on) {
  const sh = this.sh;
  if (on) { if (sh.exhausted > 0 || sh.breath < this.st.breath * 0.2) { this.ev.push({ k: 'nobreath' }); return false; } if (!sh.holding) { sh.holding = true; this.stats.breathUsed = true; this.ev.push({ k: 'breath', on: true }); } }
  else if (sh.holding) { sh.holding = false; this.ev.push({ k: 'breath', on: false }); }
  return sh.holding;
};
Sim.prototype.dial = function (step) {
  const sh = this.sh, st = this.st;
  if (!st.scope.turret) return false;
  const nr = clamp(Math.round((sh.zeroR + step * 25) / 25) * 25, 50, 2200);
  if (nr === sh.zeroR) return false;
  sh.zeroR = nr; sh.zeroAng = Bal.zeroAngle(st, nr); this.ev.push({ k: 'click' });
  return true;
};
Sim.prototype.reload = function () {
  const sh = this.sh, st = this.st;
  if (sh.reloadT > 0 || sh.ammo >= st.mag || sh.reserve <= 0 || sh.chargeT > 0) return false;
  sh.reloadT = sh.reloadLen = st.reload; this.ev.push({ k: 'reload', dur: st.reload, action: st.action });
  return true;
};
// Chamber the other kind of round. It costs one pull of the bolt (a moment for any rifle). The
// last round of the second kind put through, the rifle goes back to its own by itself.
Sim.prototype.switchAmmo = function () {
  const sim = this, sh = sim.sh;
  if (!sim.stB || sim.state !== 'play' || sh.reloadT > 0 || sh.chargeT > 0) return false;
  if (sh.altAmmo + sh.altReserve <= 0) { sim.ev.push({ k: 'dry' }); return false; }
  sim.swapLoad();
  sh.cycleT = sh.cycleLen = Math.max(0.4, sim.st.cycle);
  sim.ev.push({ k: 'ammo', load: sh.load, ammo: sim.st.cfg.ammo, cycle: sh.cycleLen, action: sim.st.action });
  return true;
};
Sim.prototype.swapLoad = function () {
  const sim = this, sh = sim.sh, a = sh.ammo, r = sh.reserve;
  sh.ammo = sh.altAmmo; sh.reserve = sh.altReserve; sh.altAmmo = a; sh.altReserve = r;
  sh.load = sh.load ? 0 : 1; sim.useLoad();
  sh.zeroAng = Bal.zeroAngle(sim.st, sh.zeroR); // the same zero distance, for this load
};
// sim.st follows the load in the chamber (a copy of the mission that is handed the shooter's state,
// as the shot oracle is, picks the change up here)
Sim.prototype.useLoad = function () { const want = this.sh.load && this.stB ? this.stB : this.stA; if (this.st !== want) this.st = want; };
Sim.prototype.canFire = function () { const sh = this.sh; return this.state === 'play' && sh.cycleT <= 0 && sh.reloadT <= 0 && sh.ammo > 0 && sh.chargeT <= 0; };
Sim.prototype.fire = function () {
  this.useLoad();
  const sim = this, sh = sim.sh, st = sim.st;
  if (sim.state !== 'play') return false;
  if (sh.reloadT > 0 || sh.cycleT > 0 || sh.chargeT > 0) return false;
  if (sh.ammo <= 0) { sim.ev.push({ k: 'dry' }); if (sh.reserve > 0) sim.reload(); return false; }
  if (st.action === 'charge') { sh.chargeT = 0.85; sim.ev.push({ k: 'charge', dur: 0.85 }); return true; }
  sim._shoot();
  return true;
};
Sim.prototype._shoot = function () {
  const sim = this, sh = sim.sh, st = sim.st, R = sim.shotRng;
  const aim = sim.aimNow(), eye = sim.eye();
  const ja = R.f() * TAU, jm = st.jerk * (sh.holding ? 0.55 : 1) * R.f();
  const ax = aim.x + R.gauss() * st.disp * 0.5 + Math.cos(ja) * jm, ay = aim.y + sh.zeroAng + R.gauss() * st.disp * 0.5 + Math.sin(ja) * jm;
  const b = Bal.launch(st.v0, ax, ay);
  b.x += eye.x; b.y += eye.y; b.z += eye.z;
  b.alive = true; b.st = st; b.t0 = sim.t; b.trail = [[b.x, b.y, b.z]]; b.id = ++sim.stats.shots; b.walls = 0; b.aim = { x: aim.x, y: aim.y }; b.ox = eye.x; b.oy = eye.y; b.oz = eye.z;
  sim.bullets.push(b);
  if (sim.stats.firstShotT === null) sim.stats.firstShotT = sim.t;
  sh.ammo--; sh.lastFire = sim.t;
  sh.cycleT = sh.cycleLen = st.cycle;
  // recoil: a sharp kick up and slightly sideways that springs back
  const kick = st.recoil * (0.9 + R.f() * 0.2);
  sh.recvy += kick * 17; sh.recvx += kick * 17 * (R.f() - 0.5) * 0.5;
  sh.ax = clamp(sh.ax + (R.f() - 0.5) * kick * 0.05, sim.lim.x0, sim.lim.x1); sh.ay = clamp(sh.ay + (R.f() - 0.3) * kick * 0.04, sim.lim.y0, sim.lim.y1);
  sh.move = Math.min(2.2, sh.move + kick * 0.05);
  if (sh.holding) sim.holdBreath(false);
  const covered = sim.covered();
  const loud = !st.quiet && !covered;
  sim.ev.push({ k: 'fire', loud, quiet: st.quiet, covered, cal: st.cal, sub: st.subsonic, action: st.action, cycle: st.cycle, recoil: kick, last: sh.ammo === 0 });
  if (loud) {
    const dist = S_dist(sim), delay = dist / SOUND;
    sim.after(delay, () => sim.noiseAll('shot', dist));
  }
  return b;
};
function S_dist(sim) { return sim.S.refZ - sim.eye0.z; }

Sim.prototype.stepShooter = function (dt) {
  const sim = this, sh = sim.sh, st = sim.st, t = sim.t;
  // zoom eases toward its target
  sh.zoom += (sh.zoomT - sh.zoom) * Math.min(1, dt * 9);
  // breath
  if (sh.holding) {
    sh.breath -= dt;
    if (sh.breath <= 0) { sh.breath = 0; sh.holding = false; sh.exhausted = 2.6; sim.ev.push({ k: 'breath', on: false, gasp: true }); }
  } else sh.breath = Math.min(st.breath, sh.breath + dt * 0.85);
  if (sh.exhausted > 0) sh.exhausted -= dt;
  sh.holdK = approach(sh.holdK, sh.holding ? 1 : 0, dt * (sh.holding ? 3.2 : 2.2));
  sh.move *= Math.exp(-dt * (1.1 + 3.2 * st.handling));
  // Stress: what makes a real shooter's pulse climb. Lungs burning on a long held breath, people
  // close to whoever is under the crosshair, a target on the move, and every round that missed
  // (see stopBullet). It settles back slowly, and the heart follows it (or the alarm, if higher).
  sim.stepStress(dt);
  sh.heart = approach(sh.heart, Math.max(sim.alarmT !== null ? 1 : 0, sh.stress), dt * 0.4);
  // sway = slow breathing drift + faster muscle tremor + a pulse
  const low = sh.holding ? clamp(1 - sh.breath / (st.breath * 0.28), 0, 1) : 0; // lungs burning
  const breathAmp = lerp(1, 0.04, sh.holdK), tremAmp = lerp(1, 0.38 + low * 1.3, sh.holdK);
  const amp = st.sway * (1 + sh.move * 1.3) * (1 + sh.heart * 0.35) * (sh.exhausted > 0 ? 1.75 : 1);
  const bx = Math.sin(t * 0.83 + 1.1) * 0.42, by = Math.sin(t * 1.66);
  const tx = vnoise(t * 2.1, 3) * 0.5 + vnoise(t * 5.7, 11) * 0.22, ty = vnoise(t * 2.4, 5) * 0.5 + vnoise(t * 6.3, 13) * 0.22;
  const beat = Math.pow(Math.max(0, Math.sin(t * (6.0 + sh.heart * 3 + low * 2))), 12) * (0.1 + low * 0.25 + sh.heart * 0.1);
  sh.swx = amp * (bx * breathAmp + tx * tremAmp);
  sh.swy = amp * (by * breathAmp + ty * tremAmp + beat);
  // recoil spring
  const w = 11 - Math.min(5, st.recoil * 0.2), z = 0.62;
  sh.recvx += (-w * w * sh.recx - 2 * z * w * sh.recvx) * dt; sh.recvy += (-w * w * sh.recy - 2 * z * w * sh.recvy) * dt;
  sh.recx += sh.recvx * dt; sh.recy += sh.recvy * dt;
  // working the action nudges the rifle
  let ox = 0, oy = 0;
  if (sh.cycleT > 0) {
    sh.cycleT -= dt;
    if (st.action === 'bolt') { const u = 1 - clamp(sh.cycleT / sh.cycleLen, 0, 1); const e = Math.sin(clamp((u - 0.18) / 0.72, 0, 1) * Math.PI); ox = e * 1.6 * Math.sin(u * 9); oy = e * (2.2 + st.recoil * 0.08); }
    if (sh.cycleT <= 0 && sh.ammo <= 0 && sh.reserve <= 0 && sh.load === 1 && sh.altAmmo + sh.altReserve > 0) { sim.swapLoad(); sim.ev.push({ k: 'ammo', load: sh.load, ammo: sim.st.cfg.ammo, auto: true }); }
    if (sh.cycleT <= 0 && sh.ammo <= 0 && sh.reserve > 0 && sh.reloadT <= 0) sim.reload();
  }
  if (sh.reloadT > 0) {
    sh.reloadT -= dt; const u = 1 - clamp(sh.reloadT / sh.reloadLen, 0, 1), e = Math.sin(u * Math.PI);
    oy -= e * 14; ox += e * 5 * Math.sin(u * 5);
    if (sh.reloadT <= 0) { const need = st.mag - sh.ammo, take = Math.min(need, sh.reserve); sh.ammo += take; sh.reserve -= take; sim.ev.push({ k: 'reloaded' }); }
  }
  sh.offx = ox; sh.offy = oy;
  if (sh.chargeT > 0) { sh.chargeT -= dt; if (sh.chargeT <= 0) { sh.chargeT = 0; sim._shoot(); } }
};

Sim.prototype.stepStress = function (dt) {
  const sim = this, sh = sim.sh, st = sim.st;
  if (sh.stress === undefined) { sh.stress = 0; sh.stressT = 0; sh.watchers = 0; sh.aimMoving = false; }
  if (sim.M.practice) { sh.stress = 0; return; } // the Range is for learning the rifle: the pulse stays steady
  // what is under the crosshair is looked at four times a second (it costs a line of sight)
  sh.stressT -= dt;
  if (sh.stressT <= 0) {
    sh.stressT = 0.25;
    const a = sim.aimNow(), r = sim.rangeAt(a.x, a.y), who = r && r.actor && !r.actor.dead ? r.actor : null;
    sh.watchers = 0; sh.aimMoving = false;
    if (who) {
      sh.aimMoving = (who.inVeh && who.inVeh.v > 1) || (!who.inVeh && who.goal !== null);
      for (let i = 0; i < sim.actors.length; i++) { const o = sim.actors[i]; if (o !== who && !o.dead && !o.gone && !o.hidden && (o.role === 'civ' || o.role === 'guard') && o.state === 'calm' && o.plane === who.plane && Math.abs(o.x - who.x) < 12) sh.watchers++; }
    }
  }
  let want = 0;
  if (sh.holding && sh.breath < st.breath * 0.4) want += 0.45;
  want += Math.min(0.4, sh.watchers * 0.14);
  if (sh.aimMoving) want += 0.25;
  sh.stress = sh.stress < want ? Math.min(want, sh.stress + dt * 0.18) : Math.max(want, sh.stress - dt * 0.045);
  sh.stress = clamp(sh.stress, 0, 1);
};
// A shot that went wrong sets the pulse going (it settles back slowly).
Sim.prototype.jolt = function (k) { const sh = this.sh; if (this.M.practice) return; sh.stress = clamp((sh.stress || 0) + k, 0, 1); };

// ---- noise and awareness -------------------------------------------------------
Sim.prototype.noiseAll = function (kind, dist) {
  // an unsuppressed shot heard across the whole scene
  const sim = this, st = sim.st;
  if (sim.state !== 'play' && !sim.winAt) return;
  if (sim.M.practice) return; // nobody at the Range to hear it (see raiseAlarm)
  const alarmR = st.noise, suspR = st.noise * 1.7;
  if (dist <= alarmR) {
    sim.ev.push({ k: 'heard', loud: true });
    sim.stats.heard++;
    if (sim.winAt) { // the job is already done by the time the bang arrives: people scatter, but it no longer matters
      // Anyone who actually SAW it happen still counts as a witness; only people who merely heard the bang are let off.
      sim.heardAfter = true; const p0 = sim.stats.panics;
      sim._late = true;
      sim.actors.forEach((a) => { if (a.dead || a.gone || a.sawKill || (a.state !== 'calm' && a.state !== 'susp')) return; sim.startle(a, 'shot'); a.react = 99; });
      sim._late = false;
      sim.stats.panics = p0; return;
    }
    sim.actors.forEach((a) => { if (a.dead || a.gone) return; sim.startle(a, 'shot'); });
    sim.raiseAlarm('shot', 0.4);
  } else if (dist <= suspR) {
    sim.stats.heard++;
    sim.actors.forEach((a) => { if (!a.dead && !a.gone) sim.suspect(a, 3.5); });
  }
};
// A noise heard after the job is done: heads come up and that is all. Nobody goes looking.
Sim.prototype.lateNoise = function (x, y, radius, srcActor) {
  const sim = this;
  sim.stats.heardLate++;
  sim.actors.forEach((a) => {
    if (a.dead || a.gone || a.hidden || a === srcActor || a.inVeh || (a.state !== 'calm' && a.state !== 'susp')) return;
    if (Math.hypot(a.x - x, (a.y - y) * 0.7) <= radius) sim.bubble(a, '?', 1.6);
  });
};
// Returns how many people were close enough to notice.
Sim.prototype.noise = function (x, y, plane, kind, radius, srcActor) {
  const sim = this;
  let n = 0;
  sim.actors.forEach((a) => {
    if (a.dead || a.gone || a === srcActor || a.inVeh) return;
    let r = radius; if (a.room && sim.S.rooms[a.room] && kind !== 'boom' && kind !== 'npcshot') r *= 0.6;
    const d = Math.hypot(a.x - x, (a.y - y) * 0.7);
    if (d > r) return;
    n++; a.heardWhat = kind; a.heardT = sim.t;
    if (kind === 'scream' || kind === 'boom' || kind === 'npcshot') sim.startle(a, kind);
    else if (kind === 'impact') { if (d < 3.2) sim.startle(a, 'impact'); else sim.suspect(a, 3); }
    else if (kind === 'lure') sim.investigate(a, x);
    else if (kind === 'crash') { if (a.role === 'guard' || a.role === 'civ') sim.investigate(a, x, 6); else sim.suspect(a, 4); }
    else sim.suspect(a, kind === 'crack' ? 3.5 : 2.5);
  });
  return n;
};
Sim.prototype.bubble = function (a, s, dur) { a.bubble = s; a.bubbleT = this.t + (dur || 1.8); };

// ---- who gave it away ------------------------------------------------------------------
// The first person (or camera) whose reaction cost the clean rating or failed the job: who they
// were, what they noticed, where they stood and when. The results and fail screens show it, and
// the scope points them out the moment it happens (see Game.seenFx). Reactions to a shot heard
// after the job was done never count, so they are never recorded either.
const SEEN_WHAT = {
  body: 'found the body', saw: 'saw it happen', shot: 'heard the shot', impact: 'saw a round strike beside them',
  susp: 'was spooked one time too many', hit: 'was hit, but not killed', scream: 'heard someone scream', boom: 'heard the blast',
  npcshot: 'heard a pistol shot', camera: 'caught the body on camera', vehicle: 'heard the round hit the car', explosion: 'heard the blast',
  witness: 'saw it happen', target: 'saw trouble and called it in', guard: 'raised the alarm',
};
// what someone had just heard before they looked round and found a body
const HEARD_WHAT = { crack: 'the bullet crack past', impact: 'the round strike', glass: 'glass break', pop: 'a lamp pop', lure: 'a noise', crash: 'a crash', scream: 'a scream' };
Sim.prototype.giveaway = function (a, why, o) {
  const sim = this;
  if (sim.seenBy || sim._late || sim.M.practice) return;
  o = o || {};
  let what = o.what || SEEN_WHAT[why] || 'raised the alarm';
  if (a && why === 'body' && a.heardWhat && sim.t - a.heardT < 6 && HEARD_WHAT[a.heardWhat]) what = 'heard ' + HEARD_WHAT[a.heardWhat] + ', looked round and found the body';
  const at = a ? { x: a.x, y: a.y, z: a.plane ? a.plane.z : sim.S.refZ, zone: a.zone } : o.at || null;
  const body = o.body ? sim.byId[o.body] : null;
  if (at) {
    const ref = body || sim.byId[sim.rules.kill[0]];
    if (ref && ref !== a && ref.plane) { const dx = at.x - ref.x; at.text = Math.abs(dx) < 2 ? 'right beside ' + (body ? 'the body' : 'the target') : Math.round(Math.abs(dx)) + ' m ' + (dx < 0 ? 'left' : 'right') + ' of ' + (body ? 'the body' : 'the target'); }
  }
  sim.seenBy = { id: a ? a.id : null, role: a ? a.role : null, who: o.who || (a ? personName(a, sim) : SEEN_NOBODY[why] || 'Somebody'), look: a ? Object.assign({}, a.look) : null, what, why, body: o.body || null, where: at, t: sim.t };
  sim.ev.push({ k: 'giveaway', id: sim.seenBy.id, who: sim.seenBy.who, what });
};
Sim.prototype.giveawayOf = function (a) { const w = a.alertBy || {}; this.giveaway(a, w.why || (a.role === 'guard' ? 'guard' : 'target'), { body: w.body }); };
const SEEN_NOBODY = { shot: 'Everyone in earshot', explosion: 'Everyone in earshot', camera: 'A security camera', vehicle: 'The people in the car', target: 'The target', guard: 'A guard', witness: 'A witness' };

// Plain words for a person, for the screens that say who saw what: "a passer-by with a blue umbrella".
const COLOUR_NAMES = [['red', '#c8372d'], ['blue', '#2f6db5'], ['green', '#3f8f4f'], ['yellow', '#e2b33c'], ['white', '#ece8dc'], ['grey', '#7a8088'], ['orange', '#e07b2a'], ['purple', '#7d4fa0'], ['pink', '#e07a9a'],
  ['brown', '#7b5a36'], ['black', '#16181c'], ['dark', '#2c2f36'], ['teal', '#2a9d8f'], ['navy', '#27365a'], ['cream', '#e8dcc0'], ['tan', '#b89a6a'], ['olive', '#5d6b3a'], ['wine', '#7a2438'], ['pale', '#c9c4b4']];
function colourName(hex) {
  if (typeof hex !== 'string' || hex[0] !== '#') return 'dark';
  const h = hex.length === 4 ? '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3] : hex;
  const r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16);
  let best = 'dark', bd = 1e9;
  COLOUR_NAMES.forEach((c) => { const q = c[1], d = Math.pow(r - parseInt(q.slice(1, 3), 16), 2) * 0.9 + Math.pow(g - parseInt(q.slice(3, 5), 16), 2) * 1.2 + Math.pow(b - parseInt(q.slice(5, 7), 16), 2) * 0.8; if (d < bd) { bd = d; best = c[0]; } });
  return best;
}
const HAT_NAME = { fedora: 'hat', cap: 'cap', beanie: 'beanie', hardhat: 'hard hat', tophat: 'top hat', hood: 'hood', sun: 'straw hat', peaked: 'peaked cap', helmet: 'helmet', beret: 'beret' };
function aOrAn(w) { return /^[aeiou]/.test(w) ? 'an ' + w : 'a ' + w; }
function lookPhrase(L) {
  L = L || {};
  if (L.bag === 'umbrella') return 'with ' + aOrAn(colourName(L.bagCol || '#16181c') + ' umbrella');
  if (L.hat && HAT_NAME[L.hat]) return 'in ' + aOrAn(colourName(L.hatCol || '#2c2f36') + ' ' + HAT_NAME[L.hat]);
  if (L.coat) return 'in ' + aOrAn(colourName(L.coat) + (L.long ? ' long coat' : ' coat'));
  if (L.dress) return 'in ' + aOrAn(colourName(L.dress) + ' dress');
  if (L.vest) return 'in ' + aOrAn(colourName(L.vest) + ' vest');
  if (L.hair === 'white') return 'with white hair';
  return '';
}
function personName(a, sim) {
  if (!a) return 'Somebody';
  if (a.name) return a.name;
  const kill = sim && sim.rules.kill.indexOf(a.id) >= 0;
  const role = { guard: 'a guard', target: kill ? 'the target' : 'a target', hostile: 'a gunman', vip: 'a protected person', hostage: 'the hostage' }[a.role] || (/^(pb|u)\d/.test(a.id) ? 'a passer-by' : 'a bystander');
  const ph = lookPhrase(a.look);
  const s = role + (ph ? ' ' + ph : '');
  return s[0].toUpperCase() + s.slice(1);
}
Sim.prototype.suspect = function (a, dur) {
  if (a.dead || a.gone || a.state === 'panic' || a.state === 'alarm' || a.state === 'flee' || a.state === 'alert' || a.deaf) return;
  // One round can make several noises at once (through a shutter, the crack, the wall behind):
  // that is one scare, not three.
  if (this.t - (a.suspAt === undefined ? -9 : a.suspAt) > 0.6) a.suspN++;
  a.suspAt = this.t;
  if (a.role === 'guard' && a.suspN >= 3) { this.startle(a, 'susp'); return; }
  a.state = 'susp'; a.susp = Math.max(a.susp, dur); this.bubble(a, '?', dur);
};
Sim.prototype.investigate = function (a, x, wait) {
  if (a.dead || a.gone || a.state !== 'calm' && a.state !== 'susp') return;
  if (a.curious === false || a.room || a.inVeh || a.role === 'hostage') { this.suspect(a, 3); return; }
  if (a.stack.length) return;
  a.stack.push({ routine: a.routine, pc: a.pc, wait: a.wait, goal: a.goal, anim: a.anim, x: a.x });
  a.routine = [['wait', 0.7, 'stand'], ['walk', x + (a.x < x ? -1.2 : 1.2)], ['wait', wait || 4.5, 'stand'], ['walk', a.x], ['back']];
  a.pc = 0; a.wait = 0; a.goal = null; a.state = 'calm'; this.bubble(a, '?', 2);
  this.ev.push({ k: 'lured', id: a.id });
};
// Something frightening happened right in front of this person. `body` is the id of the body they
// found or the killing they saw, when that is why.
Sim.prototype.startle = function (a, why, body) {
  const sim = this;
  if (a.dead || a.gone || a.state === 'panic' || a.state === 'alarm' || a.state === 'flee' || a.state === 'alert') return;
  if (a.role === 'hostage') { a.anim = 'cower'; return; }
  // what set them off, in case it is them who gives the game away (see Sim.giveaway): a bystander
  // costs the clean rating the moment they panic; a guard or a target only once they call it in
  a.alertBy = { why, body };
  a.goal = null; a.wait = 0; a.stack = []; a.waitFor = null;
  sim.bubble(a, '!', 2.5);
  if (a.role === 'guard') {
    a.state = 'alarm'; a.react = a.reactT || (sim.radioDown ? 5.5 : 1.7); a.anim = 'aimrifle';
    sim.ev.push({ k: 'spotted', id: a.id, role: a.role });
  } else if (a.role === 'civ' || a.role === 'vip') {
    sim.giveaway(a, why, { body });
    a.state = 'panic'; a.react = 0.9; sim.stats.panics++;
    sim.ev.push({ k: 'scream', id: a.id });
    sim.after(0.5, () => { if (!a.dead) sim.noise(a.x, a.y, a.plane, 'scream', 16, a); });
    sim.beginFlee(a);
  } else { // targets and hostiles run for it and call it in
    a.state = 'flee'; a.react = 1.0;
    sim.ev.push({ k: 'spotted', id: a.id, role: a.role });
    sim.beginFlee(a);
  }
};
Sim.prototype.beginFlee = function (a) {
  const sim = this;
  if (a.threat) a.threat.t = Math.min(a.threat.t, 1.2);
  if (a.flee) { a.routine = a.flee.slice(); a.pc = 0; return; }
  if (a.inVeh) { const v = a.inVeh; if (v.seats[0] === a.id || true) { v.maxV = Math.max(v.maxV, 16); v.routine = [['drive', v.dir > 0 ? 400 : -400, 17], ['gone']]; v.pc = 0; v.wait = 0; v.goal = null; } return; }
  if (a.room || a.behind) { a.routine = [['wait', a.role === 'civ' ? 0.3 : 1.1, a.role === 'civ' ? 'cower' : 'run'], a.role === 'civ' ? ['wait', 999, 'cower'] : ['duck']]; a.pc = 0; return; }
  let ex = sim.S.exits[0], best = 1e9;
  sim.S.exits.forEach((e) => { const d = Math.abs(e - a.x); if (d < best) { best = d; ex = e; } });
  a.routine = [['run', ex], ['gone']]; a.pc = 0;
};
Sim.prototype.raiseAlarm = function (by, delay) {
  const sim = this;
  // Never at the Range (a practice mission): there is nobody there to raise one. A loud rifle
  // used to set it off with its own bang (noiseAll), which brought the banner, the pill, the
  // siren and a racing pulse that shakes the aim. Stopping it here stops every way in.
  if (sim.M.practice) return;
  if (sim.alarmT !== null || sim.alarmPending) return;
  sim.alarmPending = true;
  sim.after(delay || 0, () => {
    if (sim.alarmT !== null) return;
    if (sim.winAt && (by === 'explosion' || by === 'shot' || by === 'vehicle')) { sim.alarmPending = false; sim.lateAlarm = by; return; }
    sim.giveaway(null, by);
    sim.alarmT = sim.t; sim.alarmBy = by;
    sim.ev.push({ k: 'alarm', by });
    sim.emit('alarm');
    sim.actors.forEach((a) => {
      if (a.dead || a.gone) return;
      if (a.role === 'guard') { if (a.state !== 'alarm') { a.state = 'alert'; a.anim = 'aimrifle'; a.goal = null; a.routine = [['wait', 999, 'aimrifle']]; a.pc = 0; a.wait = 0; a.stack = []; } }
      else if (a.role === 'target' || a.role === 'hostile') { if (a.state !== 'flee' && a.calmOnAlarm !== true) { a.state = 'flee'; a.goal = null; a.wait = 0; a.stack = []; sim.bubble(a, '!', 2); sim.beginFlee(a); } }
      else if (a.role === 'civ' && a.state !== 'panic') { a.state = 'panic'; a.goal = null; a.wait = 0; a.stack = []; sim.beginFlee(a); }
    });
    if (sim.rules.strict && !sim.winAt) sim.fail('alarm', sim.rules.strictText || 'The alarm went up. The job needed to stay quiet.', 1.4);
    if (sim.M.onAlarm) sim.M.onAlarm(sim, sim.A);
  });
};

Sim.prototype.canSee = function (o, x, y, zone) {
  const sim = this, S = sim.S;
  if (o.hidden || o.dead || o.gone || o.blind) return false;
  if (o.zone !== zone) { const sg = sim.M.sight && sim.M.sight[o.zone]; if (!sg || sg.indexOf(zone) < 0) return false; }
  else if (Math.abs(y - o.y) > 3.5) return false;
  const dx = x - o.x, adx = Math.abs(dx);
  const lit = S.isLit(zone, x);
  const range = lit ? (o.role === 'guard' || o.state === 'susp' ? 32 : 24) * (o.eyes || 1) * (S.seeMul || 1) : 4;
  if (adx > range) return false;
  if (adx > 2.6 && sign(dx) !== o.face && o.state !== 'susp') return false;
  for (let i = 0; i < sim.steam.length; i++) { const s = sim.steam[i]; if (s.until > sim.t && s.x > Math.min(o.x, x) - 1 && s.x < Math.max(o.x, x) + 1) return false; }
  return true;
};
Sim.prototype.perceive = function () {
  const sim = this, bodies = sim.actors.filter((a) => a.dead && !a.bodyGone && !a.hidden && sim.t - a.deathAtT > 0.25);
  if (!bodies.length) return;
  sim.actors.forEach((o) => {
    if (o.dead || o.gone || o.hidden || o.inVeh || (o.state !== 'calm' && o.state !== 'susp')) return;
    if (o.role === 'hostage') return;
    for (let i = 0; i < bodies.length; i++) {
      const bd = bodies[i];
      if (o.seen && o.seen[bd.id]) continue;
      if (!sim.canSee(o, bd.x, bd.y, bd.zone)) continue;
      (o.seen = o.seen || {})[bd.id] = true;
      bd.found = true;
      if (bd.accident) { sim.ev.push({ k: 'gawk', id: o.id }); if (o.role === 'civ' || o.role === 'guard') sim.investigate(o, bd.x, 7); else sim.suspect(o, 4); }
      else { sim.ev.push({ k: 'bodyfound', id: o.id, body: bd.id }); sim.startle(o, 'body', bd.id); }
      return;
    }
  });
  // cameras
  sim.S.objects.forEach((c) => {
    if (c.kind !== 'cctv' || !c.alive || c.tripped) return;
    for (let i = 0; i < bodies.length; i++) {
      const bd = bodies[i];
      if (bd.accident || bd.zone !== c.zone || Math.abs(bd.x - c.x) > (c.range || 14)) continue;
      c.tripped = true; sim.ev.push({ k: 'camera', id: c.id });
      sim.giveaway(null, 'camera', { body: bd.id, who: 'A security camera', at: { x: c.x, y: c.y, z: c.plane ? c.plane.z : sim.S.refZ, zone: c.zone } });
      sim.raiseAlarm('camera', c.delay || 2.2);
    }
  });
};

// ---- people ----------------------------------------------------------------
Sim.prototype.place = function (a, p) {
  ['plane', 'room', 'behind', 'zone', 'x', 'y', 'face'].forEach((k) => { if (p[k] !== undefined) a[k] = p[k]; });
  if (p.room === undefined && p.plane) { a.room = null; }
  if (p.behind === undefined && p.plane) a.behind = !!p.room;
  if (p.plane || p.y !== undefined) a.lift = null;
};

// ---- changes of level ------------------------------------------------------------
// The picture is a stack of flat planes, so somebody who goes from one plane to another (a room
// to the terrace in front of it, the road to the pavement, a car seat to the street) would jump:
// from up on a roof, a nearer plane shows the same ground lower down the screen. Instead they
// change plane at the spot that looks the same from the shooter, and a.lift carries the
// difference in height: an offset from the ground (base) that eases from y0 to y1 as they walk
// `dist` metres, or over `time` seconds. On screen they walk smoothly nearer or further, or climb
// in and out. The spot along the road moves a little too (by an amount that depends on where
// the shooter is), so the walk that follows goes a touch faster or slower and they still arrive
// where and when the routine says, from every firing position.
// Where a point on plane P0 appears on plane P1, seen from the shooter's position.
Sim.prototype.onPlane = function (x, y, P0, P1) {
  const e = this.eye0, k = (P1.z - e.z) / (P0.z - e.z);
  return { x: e.x + (x - e.x) * k, y: e.y + (y - e.y) * k };
};
Sim.prototype.ease = function (a, y0, y1, o) {
  o = o || {};
  const base = o.base !== undefined ? o.base : a.lift ? a.lift.base : a.y;
  a.lift = { base, y0, y1, u: 0, dist: o.dist || 0, time: o.dist ? 0 : o.time || 0.35 };
  a.y = base + y0;
};
function liftStep(a, moved, dt) {
  const L = a.lift;
  if (a.inVeh || a.dead || a.gone) { a.lift = null; return; }
  L.u = Math.min(1, L.u + (L.dist ? moved / L.dist : dt / L.time));
  a.y = (a.yFn ? a.yFn(a.x) : L.base) + lerp(L.y0, L.y1, smooth(L.u));
  if (L.u >= 1 && !L.y1) a.lift = null;
}
// The walk that is next in the routine, if it is one.
function nextWalk(a) { const op = a.routine[a.pc]; return op && (op[0] === 'walk' || op[0] === 'run') ? op : null; }
// How fast to take a walk to x from `from` so as to arrive as if it had started at `was`.
function hurryFor(x, from, was) { const d = Math.abs(x - was); return d > 0.05 ? clamp(Math.abs(x - from) / d, 0.5, 2.5) : 1; }
// ['step', placement, dist]: onto placement's plane (and zone, room) where they stand on screen,
// losing the difference in height over the next walk (or `dist` metres; or a third of a second).
Sim.prototype.stepTo = function (a, p, dist) {
  const was = a.lift && a.lift.at !== undefined ? a.lift.at : a.x, q = this.onPlane(a.x, a.y, a.plane, p.plane), base = p.y === undefined ? 0 : p.y, op = nextWalk(a);
  this.place(a, Object.assign({}, p, { x: q.x, y: base }));
  if (op) { a.hurryOp = op; a.hurryV = hurryFor(op[1], q.x, was); }
  this.ease(a, q.y - base, 0, { base, dist: dist || (op ? Math.max(0.3, Math.abs(op[1] - q.x) * 0.85) : 0) });
};
// ['rise', placement], then a walk to x: the other way round. They stay on this plane and walk
// to the spot that lines up with x on placement's plane, climbing (or sinking) on the way to the
// height from which a 'step' to placement lands them exactly on its ground at x. For when they
// must be drawn on this plane until the moment they change (walking up to a door in the wall
// behind them, say). True if it set them walking.
Sim.prototype.riseFor = function (a, p) {
  const e = this.eye0, base = a.yFn ? a.yFn(a.x) : a.lift ? a.lift.base : a.y, py = p.y === undefined ? 0 : p.y, op = nextWalk(a);
  const k = (p.plane.z - e.z) / (a.plane.z - e.z), want = e.y + (py - e.y) / k - base;
  if (!op) { this.ease(a, a.y - base, want, { base }); return false; }
  const x = e.x + (op[1] - e.x) / k;
  a.pc++; a.goal = x; a.running = op[0] === 'run'; if (op[2] && op[0] === 'walk') a.speed = op[2];
  const d = Math.abs(op[1] - a.x); a.hurryNow = d > 0.05 ? clamp(Math.abs(x - a.x) / d, 0.5, 2.5) : 1;
  this.ease(a, a.y - base, want, { base, dist: Math.max(0.3, Math.abs(x - a.x) * 0.85) });
  a.lift.at = op[1]; // where they are on the routine's reckoning when they get there
  return true;
};

// ---- in and out of vehicles -------------------------------------------------------
// Where somebody sits in a vehicle (drawn there, through the window). Their door is at the seat.
Sim.prototype.seatPos = function (v, i) {
  const c = v.def;
  return { x: v.x + v.dir * c.seats[i] * c.len, y: v.y + (c.body + c.h) / 2 - 1.2 };
};
// Out through the door at their seat (or at `door`, {x, y} on the vehicle's plane, for back
// doors), onto the plane, ground and zone of placement p. Left out, that is the vehicle's own
// plane and road: they stand in front of it. A plane beyond the vehicle is the far door, and
// they stand behind it. They come out at the height they sat at and stand up over a moment
// before their routine goes on (so set any new routine first).
Sim.prototype.getOut = function (a, p, door) {
  const v = a.inVeh; if (!v) return;
  p = p || {};
  const s = door || this.seatPos(v, a.seat), P = p.plane || v.plane, base = p.y !== undefined ? p.y : P === v.plane ? v.y : 0;
  const q = this.onPlane(s.x, s.y, v.plane, P);
  if (v.seats[a.seat] === a.id) v.seats[a.seat] = null;
  a.inVeh = null; a.hidden = false; a.anim = a.idle = 'stand'; a.goal = null;
  this.place(a, { plane: P, x: q.x, y: base, zone: p.zone || 'street', room: null, behind: false });
  this.ease(a, q.y - base, 0, { base, time: 0.4 });
  a.wait = Math.max(a.wait || 0, 0.45);
};
// Before taking a seat: walk to the door (the spot that lines up with the seat from the
// shooter, on whatever plane they are on), then sit down into it over a moment. True while
// that is still going on. Somebody already there (as near as one step) gets straight in.
Sim.prototype.boardStep = function (a, v, seat) {
  if (!v || v.gone || !a.plane) return false;
  const s = this.seatPos(v, seat), q = this.onPlane(s.x, s.y, v.plane, a.plane), k = (v.plane.z - this.eye0.z) / (a.plane.z - this.eye0.z);
  if (Math.abs(q.x - a.x) * k <= 0.1 && Math.abs(q.y - a.y) * k <= 0.1) return false;
  if (Math.abs(q.x - a.x) > 0.02) { a.goal = q.x; a.hurryNow = 1; return true; }
  const base = a.lift ? a.lift.base : a.y;
  this.ease(a, a.y - base, q.y - base, { base, time: clamp(0.25 + Math.abs(q.y - a.y) * 0.5, 0.3, 0.7) });
  a.wait = a.lift.time; a.anim = a.idle = 'stand';
  return true;
};

// One person, one step. The wrapper notes when the pose or the facing changes so the
// figure can ease from one to the other instead of snapping (see figPoseChange).
Sim.prototype.stepActor = function (a, dt) {
  const x0 = a.x, L = a.lift;
  this.stepActorCore(a, dt);
  if (a.lift) liftStep(a, a.lift === L ? Math.abs(a.x - x0) : 0, dt); // (a lift begun this step: they have not walked yet)
  if (a.anim !== a.animCur) figPoseChange(a);
  if (!a.dead) a.faceS = approach(a.faceS === undefined ? a.face : a.faceS, a.face, dt * 9);
};
Sim.prototype.stepActorCore = function (a, dt) {
  const sim = this;
  a.t += dt;
  if (a.dead) { a.deadT += dt; return; }
  if (a.gone) return;
  // (a passenger faces the way the vehicle goes, unless a mission has turned them round: vehFace)
  if (a.inVeh) { const v = a.inVeh, s = sim.seatPos(v, a.seat); a.x = s.x; a.y = s.y; a.face = a.vehFace || v.dir; a.hidden = v.gone; if (v.gone && !a.dead) sim.leave(a); return; }
  if (a.yFn) a.y = a.yFn(a.x);
  // timers for people who have noticed something
  if (a.state === 'susp') {
    a.susp -= dt; a.anim = 'stand'; a.face = Math.sin(a.t * 3.4 + a.seed) > 0 ? 1 : -1;
    if (a.susp <= 0) { a.state = 'calm'; a.anim = a.idle; if (a.faceHome) a.face = a.faceHome; }
    return;
  }
  if (a.state === 'alarm') { // guard reaching for the radio
    a.react -= dt; a.face = Math.sin(a.t * 5) > 0 ? 1 : -1;
    if (sim.radioDown && sim.M.alarmX !== undefined && !a.room) { const dx = sim.M.alarmX - a.x; if (Math.abs(dx) > 0.6) { a.anim = 'run'; a.face = sign(dx); a.x += sign(dx) * RUN * dt; a.ph += dt * RUN * FIG_GAIT.run.k; } else a.react = Math.min(a.react, 0.2); }
    if (a.react <= 0) { sim.giveawayOf(a); sim.raiseAlarm('guard'); a.state = 'alert'; a.routine = [['wait', 999, 'aimrifle']]; a.pc = 0; }
    return;
  }
  if ((a.state === 'panic' || a.state === 'flee') && a.react > 0) { a.react -= dt; if (a.react <= 0) { sim.giveawayOf(a); sim.raiseAlarm(a.role === 'civ' ? 'witness' : 'target'); } }
  if (a.threat) {
    a.threat.t -= dt; a.anim = 'aim';
    const v = sim.byId[a.threat.id]; if (v) a.face = sign(v.x - a.x) || 1;
    if (a.threat.t <= 0) { const tid = a.threat.id; a.threat = null; if (v && !v.dead) { sim.ev.push({ k: 'npcshot', x: a.x, y: a.y }); sim.killActor(v, 'torso', 'npc', null); sim.noise(a.x, a.y, a.plane, 'npcshot', 60, a); sim.emit('executed:' + tid); } }
    return;
  }
  // moving toward a goal
  if (a.goal !== null) {
    const sp = (a.running ? RUN : WALK) * a.speed * (a.wounded ? 0.6 : 1) * (a.hurryNow || 1), dx = a.goal - a.x, stepd = sp * dt;
    a.face = sign(dx) || a.face; a.vx = a.face * sp;
    a.anim = a.running ? (a.state === 'panic' ? 'panic' : 'run') : 'walk';
    a.ph += dt * sp * (a.running ? FIG_GAIT.run : FIG_GAIT.walk).k; // the stride is worked out from this, so the feet stay put on the ground
    if (Math.abs(dx) <= stepd) { a.x = a.goal; a.goal = null; a.vx = 0; a.anim = a.idle; }
    else a.x += sign(dx) * stepd;
    return;
  }
  a.vx = 0;
  if (a.wait > 0) { a.wait -= dt; if (a.wait > 0) return; }
  if (a.waitFor) { if (sim.did(a.waitFor)) a.waitFor = null; else return; }
  // next instruction
  let guard = 0;
  while (guard++ < 12) {
    const op = a.routine[a.pc];
    if (!op) { a.anim = a.idle; return; }
    a.pc++;
    switch (op[0]) {
      case 'walk': a.goal = op[1]; a.running = false; if (op[2]) a.speed = op[2]; a.hurryNow = op === a.hurryOp ? a.hurryV : 1; a.hurryOp = null; return;
      case 'run': a.goal = op[1]; a.running = true; a.hurryNow = op === a.hurryOp ? a.hurryV : 1; a.hurryOp = null; return;
      case 'wait': a.wait = op[1]; if (op[2]) { a.anim = op[2]; a.idle = op[2]; } else a.anim = a.idle; if (op[3]) a.face = op[3]; return;
      case 'anim': a.anim = a.idle = op[1]; break;
      case 'face': a.face = op[1]; a.faceHome = op[1]; break;
      case 'hide': a.hidden = true; break;
      case 'show': a.hidden = false; break;
      case 'to': sim.place(a, op[1]); break;
      case 'step': sim.stepTo(a, op[1], op[2]); break;
      case 'rise': if (sim.riseFor(a, op[1])) return; break;
      case 'emit': sim.emit(op[1]); break;
      case 'waitFor': a.waitFor = op[1]; if (!sim.did(op[1])) { a.anim = a.idle; return; } a.waitFor = null; break;
      case 'say': sim.bubble(a, op[1], op[2] || 2.5); break;
      case 'loop': a.pc = op[1] || 0; break;
      case 'gone': sim.leave(a); return;
      case 'duck': a.hidden = true; sim.leave(a); return;
      case 'look': Object.assign(a.look, op[1]); break;
      case 'threat': a.threat = { id: op[1], t: op[2] }; sim.ev.push({ k: 'threat', id: a.id }); return;
      case 'call': op[1](sim, a); break;
      case 'speed': a.speed = op[1]; break;
      case 'role': a.role = op[1]; break;
      case 'veh': { const v = sim.byId[op[1]]; if (sim.boardStep(a, v, op[2] || 0)) { a.pc--; return; } a.inVeh = v; a.lift = null; a.seat = op[2] || 0; v.seats[a.seat] = a.id; a.anim = 'drive'; a.plane = v.plane; a.room = null; a.behind = false; a.zone = 'veh:' + v.id; return; }
      case 'back': { const s = a.stack.pop(); if (s) { a.routine = s.routine; a.pc = Math.max(0, s.pc - (s.goal !== null ? 1 : 0)); a.wait = s.wait; a.anim = a.idle = s.anim; } break; }
      default: break;
    }
  }
};
Sim.prototype.leave = function (a) {
  const sim = this;
  if (a.gone) return;
  a.gone = true; a.hidden = true;
  sim.emit('gone:' + a.id);
  if (!a.dead && sim.rules.kill.indexOf(a.id) >= 0 && !sim.winAt && sim.rules.escapeOk !== true) sim.fail('escaped', a.escapeText || 'The target got away.', 0.8);
};

Sim.prototype.killActor = function (a, part, how, bullet, src) {
  const sim = this;
  if (a.dead) return;
  if (a.anim !== a.animCur) figPoseChange(a); // a pose set this step and not yet eased into: the body falls from the one on screen
  a.dead = true; a.deadT = 0; a.deathAtT = sim.t; a.deathPose = a.anim; a.deathAt = a.t; a.deathPh = a.ph; a.bubble = null;
  a.deathHow = how; a.deathPart = part; a.deathDir = bullet ? (bullet.vx >= 0 ? 1 : -1) : 0; // for the artwork only
  const seated = /^(sit|type|drive|sleep|kneel)/.test(a.anim) || a.inVeh;
  a.deathKind = seated ? 'slump' : (sim.rng.chance(0.5) ? 'back' : 'front');
  a.accident = how === 'accident' || (how === 'blast' && sim.rules.blastAccident);
  const wasMoving = a.goal !== null; a.threat = null; a.state = 'dead';
  // round: which of the player's rounds did it (for a falling load or a blast, the last one fired)
  const k = { id: a.id, role: a.role, part, how, t: sim.t, range: bullet ? Math.hypot(a.x - bullet.ox, a.plane.z - bullet.oz) : 0, zone: a.zone, accident: a.accident, round: bullet ? bullet.id : sim.stats.shots,
    moving: !!(a.inVeh && a.inVeh.v > 2) || (!a.inVeh && wasMoving), lit: sim.S.isLit(a.room && sim.S.rooms[a.room] ? a.room : a.zone, a.x) };
  // for the picture only: how the body falls, the wounds, the blood (see src/13_ragdoll.js)
  rdNote(sim, a, part, how, bullet, src);
  sim.kills.push(k); a.goal = null;
  if (how === 'shot') { sim.stats.hits++; if (part === 'head') sim.stats.heads++; sim.stats.longest = Math.max(sim.stats.longest, k.range); }
  if (a.accident) sim.stats.accident++;
  sim.ev.push({ k: 'kill', id: a.id, part, how, x: a.x, y: a.y, plane: a.plane, role: a.role });
  sim.emit('dead:' + a.id);
  if (a.inVeh && a.seat === 0) { const v = a.inVeh; v.routine = [['brake']]; v.pc = 0; v.goal = null; v.crashed = true; sim.emit('crash:' + v.id); }
  // was that someone we were not supposed to hurt?
  const R = sim.rules;
  if (how !== 'npc') {
    if (R.protect.indexOf(a.id) >= 0 || a.role === 'hostage' || a.role === 'vip') sim.fail('protect', a.failText || 'You killed the person you were there to protect.');
    else if (a.role === 'civ' && R.civFail) sim.fail('civ', a.failText || 'You shot a bystander. The contract is void.');
    else if (R.spare && R.spare.indexOf(a.id) >= 0) sim.fail('spare', a.failText || 'That one was not to be touched.');
    else if (R.noKills && R.kill.indexOf(a.id) < 0) sim.fail('nokill', R.noKillsText || 'Nobody was supposed to die on this one.');
    else if (a.role === 'guard' && R.noGuards) sim.fail('guard', R.noGuardsText || 'The guards were off limits.');
    else if (R.accidentOnly && R.kill.indexOf(a.id) >= 0 && !a.accident) sim.fail('messy', R.accidentText || 'It had to look like an accident. A bullet hole does not.');
  } else if (R.protect.indexOf(a.id) >= 0 || a.role === 'hostage' || a.role === 'vip') {
    sim.fail('lost', a.lostText || 'You were too slow. They are gone.');
  }
  // anyone watching?
  sim.actors.forEach((o) => {
    if (o === a || o.dead || o.gone || o.inVeh || o.hidden || o.role === 'hostage') return;
    if (o.state !== 'calm' && o.state !== 'susp') return;
    if (!sim.canSee(o, a.x, a.y, a.zone)) return;
    (o.seen = o.seen || {})[a.id] = true; a.found = true;
    if (a.accident) { if (o.role === 'civ' || o.role === 'guard') sim.investigate(o, a.x, 7); else sim.suspect(o, 4); sim.ev.push({ k: 'gawk', id: o.id }); }
    else { o.sawKill = true; sim.after(0.3 + sim.rng.r(0, 0.3), () => { sim.ev.push({ k: 'bodyfound', id: o.id, body: a.id }); sim.startle(o, 'saw', a.id); }); }
  });
};
Sim.prototype.woundActor = function (a, part, bullet) {
  const sim = this;
  sim.stats.wounded++; a.wounded = true;
  sim.ev.push({ k: 'wound', id: a.id, x: a.x, y: a.y, plane: a.plane });
  if (a.role === 'hostage') { sim.fail('protect', 'You hit the hostage.'); return; }
  if (a.role === 'civ' && sim.rules.civFail) { sim.fail('civ', 'You wounded a bystander. The contract is void.'); }
  sim.noise(a.x, a.y, a.plane, 'scream', 18, a);
  a.state = 'calm'; sim.startle(a, 'hit'); a.react = Math.min(a.react || 0.6, 0.6);
};

// ---- vehicles ----------------------------------------------------------------
Sim.prototype.stepVehicle = function (v, dt) {
  const sim = this;
  if (v.gone) return;
  if (v.yFn) v.y = v.yFn(v.x);
  if (v.goal !== null) {
    const dx = v.goal - v.x; v.dir = sign(dx) || v.dir;
    const want = v.flatTire ? 0 : v.maxV;
    v.v = approach(v.v, want, dt * (v.flatTire ? 9 : 5));
    v.st.moving = v.v > 0.3;
    const stepd = v.v * dt;
    if (v.flatTire && v.v <= 0.01) { v.goal = null; v.stopped = true; sim.emit('stopped:' + v.id); return; }
    if (Math.abs(dx) <= stepd + 0.01) { v.x = v.goal; v.goal = null; v.v = v.keepV ? v.v : 0; v.st.moving = false; }
    else v.x += sign(dx) * stepd;
    return;
  }
  if (v.wait > 0) { v.wait -= dt; if (v.wait > 0) return; }
  if (v.waitFor) { if (sim.did(v.waitFor)) v.waitFor = null; else return; }
  let guard = 0;
  while (guard++ < 8) {
    const op = v.routine[v.pc]; if (!op) return; v.pc++;
    if (op[0] === 'drive') { v.goal = op[1]; v.maxV = op[2] || 8; const nx = v.routine[v.pc]; v.keepV = nx && (nx[0] === 'drive' || nx[0] === 'gone'); return; }
    if (op[0] === 'wait') { v.wait = op[1]; v.v = 0; return; }
    if (op[0] === 'waitFor') { v.waitFor = op[1]; if (!sim.did(op[1])) return; v.waitFor = null; }
    else if (op[0] === 'emit') sim.emit(op[1]);
    else if (op[0] === 'gone') { v.gone = true; sim.emit('gone:' + v.id); v.seats.forEach((id) => { const a = sim.byId[id]; if (a && !a.dead && a.inVeh === v) sim.leave(a); }); return; }
    else if (op[0] === 'brake') { v.goal = v.x + v.dir * Math.max(2, v.v * 0.9); v.maxV = 0; v.flatTire = true; return; }
    else if (op[0] === 'out') { const a = sim.byId[op[1]]; if (a && !a.dead && a.inVeh === v) sim.getOut(a, op[2]); }
    else if (op[0] === 'call') op[1](sim, v);
    else if (op[0] === 'loop') v.pc = op[1] || 0;
  }
};

// ---- bullets -----------------------------------------------------------------
Sim.prototype.groundAt = function (x, z) {
  const pl = this.S.planes;
  let g = 0, mat = this.S.groundMat, bz = 1e12;
  for (let i = 0; i < pl.length; i++) { const P = pl[i]; if (P.groundY === undefined) continue; if (P.z >= z - 0.5 && P.z < bz) { bz = P.z; g = P.groundFn ? P.groundFn(x) : P.groundY; mat = P.groundMat || mat; } }
  return { y: g, mat, found: bz < 1e11 };
};
Sim.prototype.impact = function (b, x, y, P, mat, o) {
  const sim = this;
  o = o || {};
  sim.ev.push({ k: 'impact', x, y, z: P ? P.z : b.z, plane: P, mat, tof: sim.t - b.t0, dist: (P ? P.z : b.z) - b.oz, small: o.small });
  if (P && o.decal !== false && mat !== 'water' && mat !== 'dirt') { sim.S.decals.push({ x, y, plane: P, mat }); if (sim.S.decals.length > 60) sim.S.decals.shift(); }
  // (the strike of a round that has already finished the job, going on through into a wall, only turns heads)
  if (!o.quiet) { if (sim.jobDone()) sim.lateNoise(x, y, mat === 'glass' ? 12 : 8); else sim.noise(x, y, P, 'impact', mat === 'glass' ? 12 : 8); }
  sim.crack(b, x, y, P);
};
// A suppressed round still faster than sound cracks past the people near where it lands. Two rules
// make that fair next to a loud rifle:
// - noise cover (thunder, a train, a horn) drowns the crack just as it drowns a bang;
// - the crack of the round that finishes the job no longer matters, the same as a bang that
//   arrives after the job is done: heads come up, but nobody goes looking.
Sim.prototype.crack = function (b, x, y, P, skip) {
  const sim = this, st = b.st || sim.st;
  const v = Math.hypot(b.vx, b.vy, b.vz);
  if (!(st.quiet && st.crack > 0 && v > SOUND)) return;
  if (sim.covered()) return;
  if (sim.jobDone()) { sim.lateNoise(x, y, st.crack, skip); return; }
  if (sim.noise(x, y, P, 'crack', st.crack, skip)) sim.stats.heard++;
};
Sim.prototype.stopBullet = function (b) {
  b.alive = false; b.endT = this.t;
  // a miss, or a hit that did not put them down, sets the shooter's pulse going
  const hits = b.hits || [];
  if (b.vest || hits.some((h) => !h.lethal)) this.jolt(0.3);
  else if (!hits.length && !b.obj) this.jolt(0.22);
};

Sim.prototype.hitPlane = function (P, b, bx, by) {
  const sim = this, S = sim.S, st = b.st || sim.st;
  // 1. shootable objects
  for (let i = 0; i < S.objects.length; i++) {
    const ob = S.objects[i];
    if (ob.plane !== P || ob.r <= 0 || ob.gone) continue;
    if (!ob.alive && !ob.rehit) continue;
    const hit = ob.w ? (bx >= ob.x - ob.w / 2 && bx <= ob.x + ob.w / 2 && by >= ob.y - ob.h / 2 && by <= ob.y + ob.h / 2) : Math.hypot(bx - ob.x, by - ob.y) <= ob.r;
    if (!hit) continue;
    sim.hitObject(ob, b, bx, by);
    if (!ob.pass) { sim.stopBullet(b); return true; }
  }
  // 2. people standing in the open
  for (let i = 0; i < sim.actors.length; i++) {
    const a = sim.actors[i];
    if (a.plane !== P || a.dead || a.gone || a.hidden || a.behind || a.inVeh) continue;
    if (Math.abs(bx - a.x) > 1.3 || by < a.y - 0.2 || by > a.y + 2.4) continue;
    const part = figHit(actorJoints(a), bx - a.x, by - a.y);
    if (part && sim.hitActor(a, part, b, bx, by)) return true;
  }
  // 3. vehicles
  for (let i = 0; i < sim.vehicles.length; i++) {
    const v = sim.vehicles[i];
    if (v.plane !== P || v.gone) continue;
    const c = v.def, lx = (bx - v.x) * v.dir, ly = by - v.y;
    if (lx < -c.len / 2 - 0.1 || lx > c.len / 2 + 0.2 || ly < 0 || ly > c.h) continue;
    if (c.solid) { sim.impact(b, bx, by, P, 'metal', { quiet: true }); sim.stopBullet(b); return true; }
    // tyres
    for (let w = 0; w < 2 && c.wheel; w++) {
      const wx = (w ? 0.31 : -0.31) * c.len;
      if (Math.hypot(lx - wx, ly - c.wheel) <= c.wheel + 0.03) {
        if (!v.st.flat[w]) { v.st.flat[w] = true; v.flatTire = true; sim.ev.push({ k: 'tyre', x: bx, y: by, plane: P }); sim.emit('flat:' + v.id); if (v.goal === null) { v.stopped = true; sim.emit('stopped:' + v.id); } v.routine = []; }
        sim.impact(b, bx, by, P, 'metal', { decal: false, quiet: true }); sim.stopBullet(b); return true;
      }
    }
    let inWin = -1;
    for (let w = 0; w < c.win.length; w++) if (lx >= c.win[w][0] * c.len && lx <= c.win[w][1] * c.len && ly >= c.body + 0.06 && ly <= c.h - 0.14) inWin = w;
    const inBody = ly <= c.body || (lx >= c.cab[0] * c.len && lx <= c.cab[1] * c.len) || (c.box && lx >= c.box[0] * c.len && lx <= c.box[1] * c.len);
    if (inWin < 0 && !inBody) continue;
    let ox = 0, oy = 0;
    if (inWin >= 0) {
      if (!v.st.glass[inWin]) {
        v.st.glass[inWin] = true; sim.stats.glass++; sim.ev.push({ k: 'glass', x: bx, y: by, plane: P });
        if (st.pen < 0.2) { sim.scareVehicle(v); sim.stopBullet(b); return true; }
        if (st.pen < 1) { const an = sim.shotRng.f() * TAU, m = (1 - st.pen) * 0.16; ox = Math.cos(an) * m; oy = Math.sin(an) * m; }
      }
    } else if (st.pen < 1.4) { sim.impact(b, bx, by, P, 'metal', { quiet: true }); sim.scareVehicle(v); sim.stopBullet(b); return true; }
    let got = false;
    for (let s = 0; s < v.seats.length; s++) {
      const a = sim.byId[v.seats[s]]; if (!a || a.dead || a.inVeh !== v) continue;
      const part = figHit(actorJoints(a), bx + ox - a.x, by + oy - a.y);
      if (part === 'head' || part === 'torso' || part === 'arm') { (b.hits = b.hits || []).push({ id: a.id, part: part === 'arm' ? 'torso' : part, lethal: true, role: a.role, d: P.z - b.oz }); sim.killActor(a, part === 'arm' ? 'torso' : part, 'shot', b); sim.crack(b, bx, by, P, a); got = true; break; }
    }
    sim.scareVehicle(v);
    if (got) { if (st.pen < 1.2) { sim.stopBullet(b); return true; } sim.stats.collateral++; }
    else if (inWin < 0) sim.impact(b, bx, by, P, 'metal', { quiet: true, small: true });
    return false;
  }
  // 4. loads that have already fallen
  for (let i = 0; i < S.props.length; i++) {
    const p = S.props[i];
    if (p.plane !== P || p.gone) continue;
    if (bx >= p.x - p.w / 2 && bx <= p.x + p.w / 2 && by >= p.y && by <= p.y + p.h) { sim.impact(b, bx, by, P, 'wood'); sim.stopBullet(b); return true; }
  }
  // 5. windows and gaps
  for (let i = 0; i < P.openings.length; i++) {
    const op = P.openings[i];
    if (bx < op.x || bx > op.x + op.w || by < op.y || by > op.y + op.h) continue;
    let ox = 0, oy = 0;
    if (op.glass && !op.broken) {
      op.broken = true; sim.stats.glass++;
      sim.ev.push({ k: 'glass', x: bx, y: by, plane: P, op });
      sim.noise(bx, by, P, 'glass', 9);
      sim.emit('glass:' + op.room);
      if (st.pen < 0.2) { sim.crack(b, bx, by, P); sim.stopBullet(b); return true; }
      if (st.pen < 1) { const an = sim.shotRng.f() * TAU, m = (1 - st.pen) * 0.16; ox = Math.cos(an) * m; oy = Math.sin(an) * m; }
    }
    for (let j = 0; j < sim.actors.length; j++) {
      const a = sim.actors[j];
      if (a.plane !== P || a.dead || a.gone || a.hidden || !a.behind || a.room !== op.room || a.inVeh) continue;
      if (Math.abs(bx - a.x) > 1.3) continue;
      const part = figHit(actorJoints(a), bx + ox - a.x, by + oy - a.y);
      if (part && sim.hitActor(a, part, b, bx, by)) return true;
    }
    if (op.through) return false;
    sim.impact(b, bx + ox, by + oy, P, 'interior', { decal: false, quiet: !S.rooms[op.room], small: true });
    // people in the room notice a round coming through
    if (!sim.jobDone()) sim.actors.forEach((a) => { if (!a.dead && !a.gone && a.room === op.room && a.behind) { if (Math.abs(a.x - bx) < 2.5) sim.startle(a, 'impact'); else sim.suspect(a, 3); } });
    sim.stopBullet(b); return true;
  }
  // 6. walls and cover
  for (let i = 0; i < P.solids.length; i++) {
    const s = P.solids[i];
    if (bx < s.x || bx > s.x + s.w || by < s.y || by > s.y + s.h) continue;
    const m = s.mat;
    if (m === 'leaf' || m === 'grid') continue;
    if (m === 'glasswall') { sim.ev.push({ k: 'glass', x: bx, y: by, plane: P }); continue; }
    if ((m === 'thin' || m === 'wood') && st.pen >= 1.4) { sim.impact(b, bx, by, P, m, { small: true }); continue; }
    if (m === 'wall' && st.pen >= 3 && b.walls < 1) { b.walls++; sim.impact(b, bx, by, P, 'wall', { small: true }); continue; }
    sim.impact(b, bx, by, P, m === 'thin' ? 'metal' : m === 'hard' ? 'metal' : m);
    sim.stopBullet(b); return true;
  }
  return false;
};
Sim.prototype.scareVehicle = function (v) {
  const sim = this;
  if (v.scared) return; v.scared = true;
  sim.after(0.35, () => {
    if (sim.winAt) return;
    let any = false; v.seats.forEach((id) => { const a = sim.byId[id]; if (a && !a.dead && a.inVeh === v) any = true; });
    if (!any) return;
    const drv = sim.byId[v.seats[0]];
    if (drv && !drv.dead) sim.giveaway(drv, 'vehicle');
    if (drv && !drv.dead && !v.flatTire) { v.routine = [['drive', v.dir > 0 ? 500 : -500, 18], ['gone']]; v.pc = 0; v.goal = null; v.wait = 0; v.waitFor = null; }
    sim.raiseAlarm('vehicle', 0.6);
  });
};
Sim.prototype.hitActor = function (a, part, b, bx, by) {
  const sim = this, st = b.st || sim.st;
  // (what each round did is noted on it, for the hit and miss callout: see Game.watchRounds)
  if (a.vest && part === 'torso' && st.pen < 0.5) { b.vest = true; sim.ev.push({ k: 'vest', x: bx, y: by, plane: a.plane }); sim.woundActor(a, part, b); sim.stopBullet(b); return true; }
  (b.hits = b.hits || []).push({ id: a.id, part, lethal: part === 'head' || part === 'torso', role: a.role, d: a.plane.z - b.oz });
  if (part === 'head' || part === 'torso') sim.killActor(a, part, 'shot', b);
  else sim.woundActor(a, part, b);
  sim.ev.push({ k: 'hit', x: bx, y: by, plane: a.plane, part, tof: sim.t - b.t0, dist: a.plane.z - b.oz, lethal: part === 'head' || part === 'torso' });
  sim.crack(b, bx, by, a.plane, a);
  if (st.pen >= 1.2 && (part === 'head' || part === 'torso')) { b.vx *= 0.9; b.vz *= 0.9; b.passed = (b.passed || 0) + 1; if (b.passed > 1) sim.stats.collateral++; return false; }
  sim.stopBullet(b); return true;
};
Sim.prototype.hitObject = function (ob, b, bx, by) {
  const sim = this, S = sim.S, P = ob.plane;
  sim.stats.objects++;
  const k = ob.kind;
  if (!b.obj) b.obj = ob;
  sim.ev.push({ k: 'objhit', kind: k, id: ob.id, x: bx, y: by, plane: P, tof: sim.t - b.t0, dist: P.z - b.oz });
  sim.crack(b, bx, by, P);
  if (k === 'lamp' || k === 'bulb') {
    if (!ob.alive) return;
    ob.alive = false; if (k === 'bulb' && ob.room) S.room(ob.room, false);
    sim.ev.push({ k: 'lampout', x: ob.x, y: ob.y, plane: P }); sim.noise(ob.x, ob.y, P, 'pop', ob.popR === undefined ? 9 : ob.popR);
  } else if (k === 'hook' || k === 'rope') {
    if (!ob.alive) return; ob.alive = false;
    if (ob.prop) { ob.prop.falling = true; sim.ev.push({ k: 'snap', x: ob.x, y: ob.y, plane: P }); }
  } else if (k === 'barrel' || k === 'tank') {
    if (!ob.alive) return; ob.alive = false; sim.explode(ob);
  } else if (k === 'fuse') {
    if (!ob.alive) return; ob.alive = false;
    (ob.cuts || []).forEach((c) => { if (S.rooms[c]) S.rooms[c].lit = false; S.objects.forEach((l) => { if ((l.kind === 'lamp' || l.kind === 'bulb') && (l.id === c || l.zone === c)) { l.on = false; if (l.kind === 'bulb' && l.room) S.room(l.room, false); } }); });
    if (ob.killsCams) S.objects.forEach((c) => { if (c.kind === 'cctv') c.alive = false; });
    sim.ev.push({ k: 'zap', x: ob.x, y: ob.y, plane: P }); sim.noise(ob.x, ob.y, P, 'pop', 7);
  } else if (k === 'bell' || k === 'horn') {
    ob.ringT = sim.t; sim.ev.push({ k: 'ring', kind: k, x: ob.x, y: ob.y, plane: P }); sim.noise(ob.x, ob.lureY === undefined ? ob.y : ob.lureY, P, 'lure', ob.lure || 24);
    if (ob.cover) sim.cover(ob.cover, k);
  } else if (k === 'bottle' || k === 'can' || k === 'pot') {
    if (!ob.alive) return; ob.alive = false; sim.ev.push({ k: k === 'can' ? 'clank' : 'smash', x: ob.x, y: ob.y, plane: P });
    sim.noise(ob.x, ob.lureY === undefined ? ob.y : ob.lureY, P, 'lure', ob.lure || 11);
  } else if (k === 'cctv') { ob.alive = false; sim.ev.push({ k: 'spark', x: ob.x, y: ob.y, plane: P });
  } else if (k === 'duck') { if (ob.alive) { ob.alive = false; sim.stats.duck = true; sim.ev.push({ k: 'duck', x: ob.x, y: ob.y, plane: P }); }
  } else if (k === 'valve') { if (ob.alive) { ob.alive = false; sim.steam.push({ x: ob.x, y: ob.y, plane: P, until: sim.t + (ob.dur || 14), from: sim.t }); sim.ev.push({ k: 'steam', x: ob.x, y: ob.y, plane: P }); if (ob.cover) sim.cover(ob.dur || 14, 'steam'); }
  } else if (k === 'radio' || k === 'dish') { if (ob.alive) { ob.alive = false; sim.radioDown = true; sim.ev.push({ k: 'spark', x: ob.x, y: ob.y, plane: P }); }
  } else if (k === 'lock') { if (ob.alive) { ob.alive = false; sim.ev.push({ k: 'clank', x: ob.x, y: ob.y, plane: P }); }
  } else if (k === 'flare') { if (ob.alive) { ob.alive = false; sim.ev.push({ k: 'flare', x: ob.x, y: ob.y, plane: P }); sim.actors.forEach((a) => { if (!a.dead && !a.gone && !a.room && Math.abs(a.x - ob.x) < (ob.lure || 30) && (a.state === 'calm')) { a.state = 'susp'; a.susp = 0.1; a.distractUntil = sim.t + 7; a.distractX = ob.x; } }); }
  } else if (ob.breakable) { if (ob.alive) { ob.alive = false; sim.ev.push({ k: 'spark', x: ob.x, y: ob.y, plane: P }); }
  } else { sim.impact(b, bx, by, P, ob.mat || 'metal', { quiet: true }); }
  if (ob.alive === false || k === 'bell' || k === 'horn') sim.emit('obj:' + ob.id);
  if (ob.onHit) ob.onHit(sim, ob, b); // (the round too, for steel that turns it: K.steel)
};
Sim.prototype.explode = function (ob) {
  const sim = this, R = ob.blast || (ob.kind === 'tank' ? 7.5 : 4.2);
  sim.ev.push({ k: 'boom', x: ob.x, y: ob.y, plane: ob.plane, r: R });
  sim.actors.forEach((a) => {
    if (a.dead || a.gone || a.hidden) return;
    if (a.plane !== ob.plane && Math.abs(a.plane.z - ob.plane.z) > 8) return;
    if (Math.hypot(a.x - ob.x, a.y + 0.9 - ob.y) <= R) sim.killActor(a, 'torso', 'blast', null, { x: ob.x, y: ob.y, r: R });
  });
  sim.vehicles.forEach((v) => { if (!v.gone && Math.abs(v.plane.z - ob.plane.z) < 8 && Math.abs(v.x - ob.x) < R + 1.5) { v.routine = [['brake']]; v.pc = 0; v.goal = null; v.flatTire = true; v.seats.forEach((id) => { const a = sim.byId[id]; if (a && !a.dead) sim.killActor(a, 'torso', 'blast', null, { x: ob.x, y: ob.y, r: R }); }); sim.emit('wrecked:' + v.id); } });
  sim.S.objects.forEach((o2) => { if (o2 !== ob && o2.alive && (o2.kind === 'barrel' || o2.kind === 'tank') && Math.abs(o2.plane.z - ob.plane.z) < 8 && Math.hypot(o2.x - ob.x, o2.y - ob.y) < R + 2) sim.after(0.25, () => { if (o2.alive) { o2.alive = false; sim.explode(o2); sim.emit('obj:' + o2.id); } }); });
  if (sim.rules.boomQuiet) sim.noise(ob.x, ob.y, ob.plane, 'crash', 40);
  else { sim.noise(ob.x, ob.y, ob.plane, 'boom', 70); sim.raiseAlarm('explosion', 0.8); }
};

Sim.prototype.stepBullet = function (b, dt) {
  const sim = this, S = sim.S, st = b.st || sim.st, planes = S.planes;
  let left = dt;
  const farZ = planes.length ? planes[0].z + 60 : 3000;
  while (left > 0 && b.alive) {
    const sp = Math.max(40, Math.abs(b.vz));
    const h = Math.min(left, 1 / 500, 2.5 / sp);
    const x0 = b.x, y0 = b.y, z0 = b.z;
    Bal.step(b, h, st.k, sim.wind(), 0);
    left -= h;
    // crossed any planes this step? (near to far)
    for (let i = planes.length - 1; i >= 0 && b.alive; i--) {
      const P = planes[i];
      if (P.z <= z0 || P.z > b.z) continue;
      const f = (P.z - z0) / (b.z - z0);
      const bx = lerp(x0, b.x, f), by = lerp(y0, b.y, f);
      if (sim.hitPlane(P, b, bx, by)) { b.x = bx; b.y = by; b.z = P.z; }
      else if (b.turned) { b.turned = false; b.x = bx; b.y = by; b.z = P.z + 1e-6; break; } // off a slab of steel: it goes on from there, the new way
    }
    if (!b.alive) break;
    const g = sim.groundAt(b.x, b.z);
    if (b.y < g.y && g.found) {
      const f = clamp((y0 - g.y) / Math.max(1e-6, y0 - b.y), 0, 1);
      b.x = lerp(x0, b.x, f); b.z = lerp(z0, b.z, f); b.y = g.y;
      let P = null, bz = 1e12; planes.forEach((p) => { if (p.z >= b.z - 0.5 && p.z < bz) { bz = p.z; P = p; } });
      sim.ev.push({ k: 'impact', x: b.x, y: b.y, z: b.z, plane: null, mat: g.mat === 'water' ? 'water' : (g.mat || 'dirt'), tof: sim.t - b.t0, dist: b.z - b.oz, ground: true });
      // a round kicking up dirt near someone gets noticed (unless it already did the job on its way)
      if (!sim.jobDone()) sim.actors.forEach((a) => { if (a.dead || a.gone || a.inVeh || a.room) return; if (Math.abs(a.plane.z - b.z) > 14) return; const d = Math.abs(a.x - b.x); if (d < 3) sim.startle(a, 'impact'); else if (d < 9) sim.suspect(a, 3); });
      sim.stopBullet(b); sim.stats.misses++;
      break;
    }
    if (b.z > farZ || b.vz < 30 || sim.t - b.t0 > 9) { sim.stopBullet(b); sim.ev.push({ k: 'lost' }); }
  }
  if (b.trail.length < 400) b.trail.push([b.x, b.y, b.z]);
};

// ---- falling loads -------------------------------------------------------------
Sim.prototype.stepProps = function (dt) {
  const sim = this;
  sim.S.props.forEach((p) => {
    if (!p.falling || p.landed) return;
    p.vy -= GRAV * dt; p.y += p.vy * dt;
    if (p.y <= p.floor) {
      p.y = p.floor; p.landed = true; p.falling = false; p.tilt = (sim.rng.f() - 0.5) * 0.2;
      sim.ev.push({ k: 'crash', x: p.x, y: p.y, plane: p.plane, kind: p.kind });
      sim.actors.forEach((a) => {
        if (a.dead || a.gone || a.hidden || a.inVeh) return;
        if (Math.abs(a.plane.z - p.plane.z) > 6) return;
        if (Math.abs(a.x - p.x) <= p.w / 2 + 0.35 && Math.abs(a.y - p.floor) < 1.2) sim.killActor(a, 'torso', 'accident', null, p);
      });
      sim.noise(p.x, p.y, p.plane, 'crash', 28);
      sim.emit('crash:' + p.id);
    }
  });
};

// ---- the main step ---------------------------------------------------------------
Sim.prototype.step = function (dt) {
  const sim = this;
  if (sim.state !== 'play') return;
  sim.useLoad();
  sim.t += dt;
  for (let i = sim.timers.length - 1; i >= 0; i--) if (sim.timers[i].t <= sim.t) { const fn = sim.timers[i].fn; sim.timers.splice(i, 1); fn(); }
  sim.stepShooter(dt);
  for (let i = 0; i < sim.actors.length; i++) sim.stepActor(sim.actors[i], dt);
  for (let i = 0; i < sim.vehicles.length; i++) sim.stepVehicle(sim.vehicles[i], dt);
  for (let i = 0; i < sim.bullets.length; i++) if (sim.bullets[i].alive) sim.stepBullet(sim.bullets[i], dt);
  sim.stepProps(dt);
  // people distracted by a flare look at it
  sim.actors.forEach((a) => { if (a.distractUntil && !a.dead) { if (a.distractUntil > sim.t && (a.state === 'calm' || a.state === 'susp')) { a.state = 'susp'; a.susp = 0.2; a.face = sign(a.distractX - a.x) || 1; a.goal = null; } else a.distractUntil = 0; } });
  sim._pc = (sim._pc || 0) + dt;
  if (sim._pc > 0.15) { sim._pc = 0; sim.perceive(); }
  // scripted events
  for (let i = 0; i < sim.triggers.length; i++) {
    const tr = sim.triggers[i];
    if (tr.done) continue;
    let go = false;
    if (tr.at !== undefined) go = sim.t >= tr.at;
    else if (tr.on) go = sim.did(tr.on) && (tr.delay ? sim.t >= sim.emitted[tr.on] + tr.delay : true);
    else if (tr.when) go = !!tr.when(sim, sim.A);
    if (go) { if (tr.every) { tr.at = sim.t + tr.every; } else tr.done = true; tr.do(sim, sim.A); }
  }
  if (sim.M.tick) sim.M.tick(sim, sim.A, dt);
  if (sim.hunters) sim.stepHunters(dt);
  sim.judge();
};

Sim.prototype.objectivesDone = function () {
  const sim = this, R = sim.rules;
  for (let i = 0; i < R.kill.length; i++) { const a = sim.byId[R.kill[i]]; if (!a || !a.dead) return false; }
  for (let i = 0; i < R.destroy.length; i++) { const o = sim.S.objects.find((ob) => ob.id === R.destroy[i]); if (!o || o.alive) return false; }
  if (R.until && !sim.did(R.until)) return false;
  if (R.done && !R.done(sim, sim.A)) return false;
  return true;
};
// The job is done (or is done as of this very step, before judge has had its say).
Sim.prototype.jobDone = function () { return !!this.winAt || (!this.failInfo && this.objectivesDone()); };
Sim.prototype.judge = function () {
  const sim = this, R = sim.rules, sh = sim.sh;
  if (R.time && sim.t >= R.time && !sim.winAt && !sim.failInfo) sim.fail('time', R.timeText || 'Out of time. The window closed.', 0.6);
  if (!sim.winAt && !sim.failInfo && sim.objectivesDone()) { sim.winAt = sim.t + (R.aftermath === undefined ? 2.8 : R.aftermath); sim.ev.push({ k: 'winning' }); }
  if (!sim.winAt && !sim.failInfo && sh.ammo <= 0 && sh.reserve <= 0 && sh.altAmmo + sh.altReserve <= 0 && !sim.bullets.some((b) => b.alive) && sim.t - sh.lastFire > 2.5 && !R.until) {
    sim.fail('ammo', 'Out of ammunition.', 0.5);
  }
  if (sim.failInfo && sim.t >= sim.endAt) { sim.state = 'lost'; sim.result = sim.summarise(false); sim.ev.push({ k: 'end', win: false }); return; }
  if (sim.winAt && !sim.failInfo && sim.t >= sim.winAt) { sim.state = 'won'; sim.result = sim.summarise(true); sim.ev.push({ k: 'end', win: true }); }
};
Sim.prototype.summarise = function (win) {
  const sim = this, M = sim.M;
  const clean = sim.alarmT === null && sim.stats.panics === 0 && !sim.stats.grazed;
  const par = (typeof M.par === 'function' ? M.par(sim.flags) : M.par) || Math.max(1, sim.rules.kill.length + sim.rules.destroy.length);
  const precise = sim.stats.shots <= par;
  const res = { win, fail: sim.failInfo, clean, precise, par, shots: sim.stats.shots, time: sim.t, stats: sim.stats, kills: sim.kills, stars: win ? 1 + (clean ? 1 : 0) + (precise ? 1 : 0) : 0, vantage: sim.vi, alarmBy: sim.alarmBy };
  // ghost: nobody heard a shot (a covered bang, or a crack after the job was done, does not count)
  res.ghost = !!win && sim.stats.shots > 0 && sim.stats.heard === 0;
  // who gave it away, when that cost a star or the job
  res.seenBy = sim.seenBy && (!clean || !win) ? sim.seenBy : null;
  res.firstShotT = sim.stats.firstShotT;
  res.challenge = !!(win && M.challenge && M.challenge.test(sim, res));
  res.outcome = null;
  if (win && M.outcomes) for (let i = 0; i < M.outcomes.length; i++) if (M.outcomes[i].when(sim, res)) { res.outcome = M.outcomes[i]; break; }
  res.score = sim.score(res);
  return res;
};
// Points for how the job was done, for the results screen and a best per contract. Only a win scores.
// { total, parts: [{ label, pts }] } in the order they should be listed.
Sim.prototype.score = function (res) {
  const sim = this, st = sim.stats, parts = [], add = (label, pts) => { pts = Math.round(pts); if (pts) parts.push({ label, pts }); };
  if (!res.win) return { total: 0, parts };
  add('Contract', 1000);
  if (res.clean) add('Clean', 500);
  if (res.precise) add('Precise', 500);
  if (res.ghost) add('Nobody heard a shot', 300);
  // the kills that were the point: not bystanders, not other people's doing
  const ks = sim.kills.filter((k) => k.how !== 'npc' && k.role !== 'civ' && k.role !== 'vip' && k.role !== 'hostage');
  const heads = ks.filter((k) => k.how === 'shot' && k.part === 'head').length;
  if (heads) add(heads === 1 ? 'Headshot' : heads + ' headshots', 150 * heads);
  const far = ks.reduce((s, k) => s + (k.how === 'shot' ? k.range : 0), 0);
  if (far) add('Distance ' + Math.round(sim.stats.longest) + ' m', far * 0.4);
  const acc = ks.filter((k) => k.accident).length;
  if (acc) add(acc === 1 ? 'An accident' : acc + ' accidents', 300 * acc);
  const byRound = {}; ks.forEach((k) => { byRound[k.round] = (byRound[k.round] || 0) + 1; });
  let extra = 0; for (const r in byRound) extra += byRound[r] - 1;
  if (extra) add(extra === 1 ? 'Two with one round' : (extra + 1) + ' with one round', 400 * extra);
  if (!st.breathUsed && st.shots > 0) add('No breath held', 200);
  if (res.challenge) add('Challenge', 500);
  add('Time ' + fmtTime(res.time), 300 * clamp(1 - (res.time - 15) / 90, 0, 1));
  const sub = parts.reduce((s, p) => s + p.pts, 0);
  if (sim.opts.assist === 'veteran') add('Veteran (no help)', sub * 0.25);
  return { total: parts.reduce((s, p) => s + p.pts, 0), parts };
};

// ---- helpers for the scope read-outs and for the test bot -----------------------
// Distance to whatever is under a given aim point (a straight line of sight).
Sim.prototype.rangeAt = function (ax, ay) {
  const sim = this, S = sim.S, e = sim.eye(), planes = S.planes;
  for (let i = planes.length - 1; i >= 0; i--) {
    const P = planes[i], d = P.z - e.z; if (d <= 1) continue;
    const x = e.x + (ax / 1000) * d, y = e.y + (ay / 1000) * d;
    if (P.groundY !== undefined) { const gy = P.groundFn ? P.groundFn(x) : P.groundY; if (y < gy) { const dd = ay < 0 ? Math.min(d, ((gy - e.y) / ay) * 1000) : d; return { d: P.groundFn ? d : Math.max(1, dd), x, y: gy, P, ground: true }; } }
    for (let j = 0; j < sim.actors.length; j++) { const a = sim.actors[j]; if (a.plane === P && !a.gone && !a.hidden && Math.abs(x - a.x) < 0.4 && y > a.y && y < a.y + 1.9) return { d, x, y, P, actor: a }; }
    for (let j = 0; j < sim.vehicles.length; j++) { const v = sim.vehicles[j]; if (v.plane === P && !v.gone && Math.abs(x - v.x) < v.def.len / 2 && y > v.y && y < v.y + v.def.h) return { d, x, y, P }; }
    for (let j = 0; j < S.objects.length; j++) { const o = S.objects[j]; if (o.plane === P && o.r > 0 && Math.hypot(x - o.x, y - o.y) < (o.readR || o.r + 0.2)) return { d, x, y, P }; }
    for (let j = 0; j < P.openings.length; j++) { const op = P.openings[j]; if (!op.through && x >= op.x && x <= op.x + op.w && y >= op.y && y <= op.y + op.h) return { d, x, y, P }; }
    for (let j = 0; j < P.solids.length; j++) { const s = P.solids[j]; if (s.mat !== 'leaf' && s.mat !== 'grid' && x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return { d, x, y, P }; }
  }
  return null;
};
// Where a round fired right now would actually land. The aim pip used to be drawn with the
// drop for whatever sat under the CROSSHAIR, but the bullet lands at the pip, which is lower and
// often on something nearer or further away. So the pip jumped about as the crosshair crossed
// things at different distances. This follows the bullet's own curve out through the scene
// (the same order of checks as a real round, without changing anything) and returns the first
// thing it meets, with the drop and drift at that distance. Display only: no gameplay reads it.
Sim.prototype.impactAt = function (ax, ay) {
  const sim = this, S = sim.S, st = sim.st, e = sim.eye(), w = sim.wind(), zA = sim.sh.zeroAng, planes = S.planes;
  const at = (d) => { const dp = Bal.dope(st, zA, d, w); return { d, dp, x: e.x + ((ax + dp.driftMil) / 1000) * d, y: e.y + ((ay - dp.dropMil) / 1000) * d }; };
  const done = (c, what) => ({ d: c.d, x: c.x, y: c.y, up: c.dp.dropMil, right: -c.dp.driftMil, tof: c.dp.tof, ok: c.dp.reached, what });
  let prev = null, walls = 0;
  for (let i = planes.length - 1; i >= 0; i--) {
    const P = planes[i], d = P.z - e.z; if (d <= 1) continue;
    const c = at(d);
    if (!c.dp.reached) return null; // falls short before it gets this far
    const x = c.x, y = c.y;
    // the ground between the last plane and this one
    if (P.groundY !== undefined) {
      const gy = P.groundFn ? P.groundFn(x) : P.groundY;
      if (y < gy) {
        if (!prev || prev.y <= gy) return done(c, 'ground');
        const f = clamp((prev.y - gy) / (prev.y - y), 0, 1);
        return done(at(lerp(prev.d, d, f)), 'ground');
      }
    }
    for (let j = 0; j < S.objects.length; j++) { const o = S.objects[j]; if (o.plane !== P || o.r <= 0 || o.gone || (!o.alive && !o.rehit) || o.pass) continue; if (o.w ? (x >= o.x - o.w / 2 && x <= o.x + o.w / 2 && y >= o.y - o.h / 2 && y <= o.y + o.h / 2) : Math.hypot(x - o.x, y - o.y) <= o.r) return done(c, 'object'); }
    for (let j = 0; j < sim.actors.length; j++) { const a = sim.actors[j]; if (a.plane !== P || a.dead || a.gone || a.hidden || a.behind || a.inVeh) continue; if (Math.abs(x - a.x) > 1.3 || y < a.y - 0.2 || y > a.y + 2.4) continue; if (figHit(actorJoints(a), x - a.x, y - a.y)) return done(c, 'person'); }
    for (let j = 0; j < sim.vehicles.length; j++) { const v = sim.vehicles[j]; if (v.plane !== P || v.gone) continue; const lx = (x - v.x) * v.dir, ly = y - v.y; if (lx >= -v.def.len / 2 && lx <= v.def.len / 2 && ly >= 0 && ly <= v.def.h) return done(c, 'vehicle'); }
    for (let j = 0; j < S.props.length; j++) { const p2 = S.props[j]; if (p2.plane === P && !p2.gone && x >= p2.x - p2.w / 2 && x <= p2.x + p2.w / 2 && y >= p2.y && y <= p2.y + p2.h) return done(c, 'prop'); }
    let inOpen = null;
    for (let j = 0; j < P.openings.length; j++) { const op = P.openings[j]; if (x >= op.x && x <= op.x + op.w && y >= op.y && y <= op.y + op.h) { inOpen = op; break; } }
    if (inOpen) {
      for (let j = 0; j < sim.actors.length; j++) { const a = sim.actors[j]; if (a.plane !== P || a.dead || a.gone || a.hidden || !a.behind || a.room !== inOpen.room || a.inVeh) continue; if (Math.abs(x - a.x) <= 1.3 && figHit(actorJoints(a), x - a.x, y - a.y)) return done(c, 'person'); }
      if (!inOpen.through) return done(c, 'room');
      prev = c; continue;
    }
    let stop = false;
    for (let j = 0; j < P.solids.length; j++) {
      const s2 = P.solids[j]; if (x < s2.x || x > s2.x + s2.w || y < s2.y || y > s2.y + s2.h) continue;
      const m = s2.mat;
      if (m === 'leaf' || m === 'grid' || m === 'glasswall') continue;
      if ((m === 'thin' || m === 'wood') && st.pen >= 1.4) continue;
      if (m === 'wall' && st.pen >= 3 && walls < 1) { walls++; continue; }
      stop = true; break;
    }
    if (stop) return done(c, 'cover');
    prev = c;
  }
  return null;
};
// The correction for a shot at the thing under the crosshair, given the
// current wind and zero. up > 0 means hold high; right > 0 means hold right.
Sim.prototype.holdFor = function (d, dy) {
  const sim = this, st = sim.st, w = sim.wind();
  const dp = Bal.dope(st, sim.sh.zeroAng, d, w);
  return { up: dp.dropMil, right: -dp.driftMil, tof: dp.tof, ok: dp.reached };
};
// Exact aim needed to hit a world point right now (used by the test bot and
// by the smart scope).
Sim.prototype.aimFor = function (px, py, pz, lead) {
  const sim = this, st = sim.st;
  let ax = sim.sh.ax, ay = sim.sh.ay, sol = null;
  for (let i = 0; i < 4; i++) {
    const ex = sim.eye0.x + ax * 0.011, ey = sim.eye0.y + ay * 0.004, ez = sim.eye0.z;
    let tx = px, ty = py;
    if (lead && sol) { tx += lead.vx * (sol.tof + (lead.extra || 0)); }
    sol = Bal.solve(st, sim.sh.zeroAng, tx - ex, ty - ey, pz - ez, sim.wind(), 0);
    ax = sol.ax; ay = sol.ay;
  }
  return sol;
};
Sim.prototype.partPoint = function (a, part) {
  const J = actorJoints(a);
  let p;
  if (part === 'head') p = J.head;
  else p = [lerp(J.hip[0], J.neck[0], 0.62), lerp(J.hip[1], J.neck[1], 0.62)];
  return { x: a.x + p[0], y: a.y + p[1], z: a.plane.z };
};

CB.Sim = Sim;
