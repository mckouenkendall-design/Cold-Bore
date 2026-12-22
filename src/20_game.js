// ---------------------------------------------------------------------------
// The game loop, the in-mission display, and the controls.
// ---------------------------------------------------------------------------
const Game = CB.Game = {
  state: 'menu', sim: null, view: null, mission: null, last: 0, scale: 1, touch: false, mode: 'portrait',
  aimPtr: null, pinch: null, keys: {}, locked: false, paused: false, endShown: false, hud: {},
  acc: 0, cine: false, slowT: 0, oracle: null, safe: { l: 0, r: 0, t: 0, b: 0 },
};
const SIM_STEP = 1 / 120; // the world always moves in steps of this size, which is what makes a shot predictable
const FF_RATE = 3;        // holding fast-forward runs the world this many times faster
const FOCUS_RATE = 0.5, FOCUS_TIME = 2; // focus: once a contract, the world at half speed for two seconds

Game.init = function () {
  const G = Game;
  G.cv = document.getElementById('cv');
  G.view = new View(G.cv);
  G.stage = document.getElementById('stage');
  G.touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  document.body.classList.toggle('touch', G.touch);
  G.buildHud();
  window.addEventListener('resize', G.resize);
  window.addEventListener('orientationchange', () => setTimeout(G.resize, 250));
  G.resize();
  G.bindInput();
  G.hookResults();
  requestAnimationFrame(G.loop);
};

// The results and fail screens belong to the menus. They are told where a retry would pick up
// (res.retryAt) and can offer it themselves with a button carrying data-a="retryShot" that calls
// Game.retryShot(last, res). If they do not, a button is added here, above their two.
Game.hookResults = function () {
  if (typeof UI === 'undefined' || !UI.results || UI.results._hooked) return;
  const r0 = UI.results;
  UI.results = function (M, res, last) { r0.apply(this, arguments); try { Game.offerCoach(M, res, last); Game.offerRetry(M, res, last); } catch (e) { if (window.console) console.error(e); } };
  UI.results._hooked = true;
};
// On a fail, the next level of help (unless the menus offer it themselves: data-a="coachTier").
Game.offerCoach = function (M, res, last) {
  const root = UI.root, off = res && !res.win && last && Game.coachOffer(M);
  if (!root || !off) return;
  if (root.querySelector('[data-a="coachTier"]')) { if (!UI.handlers.coachTier) UI.handlers.coachTier = () => Game.startCoached(last, off.tier); return; }
  const cta = root.querySelector('.results .cta'); if (!cta) return;
  const c = el('button', 'btn ghost retryshot coachtier', '<span>' + esc(off.label) + '</span><i>' + esc(off.desc) + '</i>');
  c.dataset.a = 'coachTier'; cta.parentNode.insertBefore(c, cta);
  UI.handlers.coachTier = () => Game.startCoached(last, off.tier);
};
Game.offerRetry = function (M, res, last) {
  if (M.practice || !last || !last.log || res.retryAt === null || res.retryAt === undefined) return;
  const root = UI.root, go = () => Game.retryShot(last, res);
  if (!root) return;
  if (root.querySelector('[data-a="retryShot"]')) { if (!UI.handlers.retryShot) UI.handlers.retryShot = go; return; }
  const cta = root.querySelector('.results .cta'); if (!cta) return;
  const b = el('button', 'btn ghost retryshot', '<span>Retry from ' + fmtTime(res.retryAt) + '</span><i>just before your first shot</i>');
  b.dataset.a = 'retryShot'; b.dataset.snd = 'go';
  cta.parentNode.insertBefore(b, cta);
  UI.handlers.retryShot = go;
};

Game.resize = function () {
  const G = Game, W = window.innerWidth, H = window.innerHeight;
  if (!G.resK) G.resK = 1;
  G.W = W; G.H = H;
  G.mode = H >= W * 1.05 ? 'portrait' : 'wide';
  document.body.classList.toggle('portrait', G.mode === 'portrait');
  document.body.classList.toggle('landscape', G.mode !== 'portrait');
  // how far the notch, the camera island and the home bar push in from each edge
  const cs = getComputedStyle(document.documentElement), px = (k) => parseFloat(cs.getPropertyValue(k)) || 0;
  G.safe = { l: px('--sal'), r: px('--sar'), t: px('--sat'), b: px('--sab') };
  const dpr = Math.max(0.75, Math.min(window.devicePixelRatio || 1, Save.data && Save.data.settings.lowRes ? 1.25 : 2) * G.resK);
  G.view.layout(W, H, dpr, G.mode);
  G.placeHud();
};

// ---- in-mission display ---------------------------------------------------------
Game.buildHud = function () {
  const G = Game, h = G.hud, root = document.getElementById('hud');
  root.innerHTML = '';
  const mk = (cls, html, parent) => { const e = el('div', cls, html); (parent || root).appendChild(e); return e; };
  h.top = mk('h-top');
  h.pause = mk('h-btn h-pause', '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 4h14v2H5zM5 9h14v2H5zM5 14h9v2H5zM5 19h12v2H5z" fill="currentColor"/></svg>', h.top);
  h.obj = mk('h-obj', '', h.top); // (sideways it moves into the caption column, see placeHud)
  h.timer = mk('h-timer', '', h.top);
  // the binoculars: a wide view for finding and tagging people (see src/24_spotter.js)
  h.spot = mk('h-btn h-spot', '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M7.2 6.5h2.6l1 5.2M16.8 6.5h-2.6l-1 5.2M10.4 12.6h3.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.6" cy="15.2" r="4" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="17.4" cy="15.2" r="4" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>', h.top);
  // hold to fast-forward (two arrowheads; "3x" lights while it runs)
  h.ff = mk('h-btn h-ff', '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M3 5.5l8.5 6.5L3 18.5zM12 5.5l8.5 6.5-8.5 6.5z" fill="currentColor"/></svg><em>3x</em>', h.top);
  h.pills = mk('h-pills');
  h.cover = mk('pill pill-cover', 'NOISE COVER', h.pills);
  h.alarm = mk('pill pill-alarm', 'ALARM', h.pills);
  // The read-outs. HOLD is the number the player acts on, so it is the big one. ZERO only shows for
  // a scope with a dial (anything else is fixed at 100 m and needs no box). The zoom is on the slider.
  h.strip = mk('h-strip');
  h.sRange = mk('cell cell-range', '<i>RANGE</i><b>--</b>', h.strip);
  h.sWind = mk('cell cell-wind', '<i>WIND</i><b>--</b>', h.strip);
  h.sHold = mk('cell cell-hold', '<i>HOLD</i><b>--</b>', h.strip);
  h.sZero = mk('cell cell-zero', '<span class="zbtn zminus">&minus;</span><div class="zrow"><i>ZERO</i><b>100</b></div><span class="zbtn zplus">+</span>', h.strip);
  // Everything anybody says, in one column at the top of the glass, clear of the crosshair: the job
  // (for a few seconds at the start), radio lines, tips. They stack, so they can never cover each other.
  h.cap = mk('h-cap');
  h.sub = mk('h-sub', '', h.cap);
  h.msg = mk('h-msg', '', h.cap);
  // what the last round did, when the kill camera does not show it: "HEADSHOT 412 m", "MISS 0.6 mil high"
  h.call = mk('h-call', '<b></b><span></span>');
  // the tagged people's checklist, in the binoculars
  h.tags = mk('h-tags');
  // zoom: a thin arc lying along the rim of the glass (a straight track when upright), with a handle that shows the zoom
  h.zoom = mk('h-zoom', '<svg class="za"><path class="a0"/><path class="a1"/></svg><div class="zt"><div class="zf"></div><div class="zk"><b>3</b><i>x</i></div></div>');
  // the bolt on the button is worked while the real one is (moved in boltHud)
  h.fire = mk('h-ctl h-fire', '<span>FIRE</span><svg class="bolt" viewBox="0 0 64 40"><path class="rc" d="M4 13h56M4 25h34M50 25h10"/><g><rect x="8" y="15.5" width="40" height="7" rx="2.5"/><g class="bh"><path d="M42 19v12"/><circle cx="42" cy="33" r="4.2"/></g></g></svg>');
  h.breath = mk('h-ctl h-breath', '<svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" class="bg"/><circle cx="50" cy="50" r="46" class="fg"/></svg><span>HOLD<br>BREATH</span><em class="bpm"><i>&#9829;</i><b>70</b></em>');
  // focus: once a contract, two seconds of the world at half speed, when you choose
  h.focus = mk('h-ctl h-focus', '<svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" class="fg"/></svg><span>FOCUS</span>');
  // the magazine: one button, ringed by the rounds left in it
  h.reload = mk('h-ctl h-reload', '<span>RELOAD</span>');
  h.ammo = mk('h-ammo');
  // MARK: lock the distance to what the crosshair is on (only shown to players who get it, see View.canMark)
  h.mark = mk('h-ctl h-mark', '<span>MARK</span><em></em>');
  h.keys = mk('h-keys', '<b>Mouse</b> aim &nbsp; <b>Click</b> fire &nbsp; <b>Wheel</b> zoom &nbsp; <b>Shift</b> hold breath &nbsp; <b>R</b> reload &nbsp; <b>Q / E</b> zero &nbsp; <span class="k-mark"><b>M</b> mark range &nbsp; </span><b>F</b> hold to fast-forward &nbsp; <b>B</b> binoculars &nbsp; <b>Z</b> focus &nbsp; <b>Esc</b> notebook');
  h.fade = mk('h-fade');
  h.banner = mk('h-banner');
  // the coach's card on a guided run (hidden otherwise)
  h.coach = mk('h-coach', '<div class="cc-eb"></div><div class="cc-hd"></div><div class="cc-tx"></div>');
};
Game.placeHud = function () {
  const G = Game, h = G.hud, V = G.view, W = G.W, Hh = G.H;
  if (!h.top) return;
  const P = (e, o) => { for (const k in o) e.style[k] = typeof o[k] === 'number' ? o[k] + 'px' : o[k]; };
  const up = G.mode === 'portrait'; G.stripW = h.strip.offsetWidth;
  if (up) { if (h.obj.parentNode !== h.top) h.top.insertBefore(h.obj, h.spot); } else if (h.obj.parentNode !== h.cap) h.cap.insertBefore(h.obj, h.cap.firstChild);
  if (up) {
    const sb = V.cy + V.R; // bottom of the scope
    const small = Hh < 720;
    P(h.strip, { left: 8, right: 8, top: sb + 14, width: 'auto', bottom: 'auto' });
    // On a guided run the coach's card sits under the read-outs and the radio moves down below it.
    // On a short phone there is no room down there, so the card takes the objective's place at the top.
    const top = small && G.coach;
    P(h.pills, { left: 0, right: 0, top: top ? G.safe.t + 96 : V.cy - V.R + 10, width: 'auto' });
    P(h.coach, top ? { left: 58, right: 8, top: G.safe.t + 6, width: 'auto', bottom: 'auto' } : { left: 12, right: 12, top: sb + 62, width: 'auto', bottom: 'auto' });
    P(h.cap, { left: 12, right: small ? 92 : 12, top: sb + (G.coach && !top ? 150 : 24 + (h.strip.offsetHeight || 40)), width: 'auto', bottom: 'auto' });
    P(h.tags, { left: 12, right: 12, top: sb + 10, width: 'auto', bottom: 'auto' });
    document.body.classList.toggle('coach-top', !!top);
    const zt = Math.max(sb + 172, Hh - 226);
    P(h.zoom, { left: 14, top: zt, height: Math.max(120, Hh - zt - 22), bottom: 'auto', right: 'auto' });
    document.body.classList.toggle('short', small);
    // MARK sits low on the left, just right of the zoom slider, level with HOLD BREATH. The rounds
    // ring the RELOAD button.
    const D = small ? { f: 100, fr: 16, fb: 22, b: 74, br: 126, bb: 18, r: 58, rr: 24, rb: 134, m: 56, ml: 76, mb: 22, o: 48, or: 140, ob: 102 } : { f: 118, fr: 20, fb: 34, b: 86, br: 150, bb: 26, r: 68, rr: 34, rb: 168, m: 62, ml: 80, mb: 38, o: 54, or: 166, ob: 124 };
    P(h.fire, { right: D.fr, bottom: D.fb, width: D.f, height: D.f, left: 'auto', top: 'auto' });
    P(h.breath, { right: D.br, bottom: D.bb, width: D.b, height: D.b, left: 'auto', top: 'auto' });
    P(h.reload, { right: D.rr, bottom: D.rb, width: D.r, height: D.r, left: 'auto', top: 'auto' });
    P(h.ammo, { right: D.rr, bottom: D.rb, width: D.r, height: D.r, left: 'auto', top: 'auto' });
    P(h.mark, { left: D.ml, bottom: D.mb, width: D.m, height: D.m, right: 'auto', top: 'auto' });
    P(h.focus, { right: D.or, bottom: D.ob, width: D.o, height: D.o, left: 'auto', top: 'auto' });
    G.zoomArc = null;
  } else {
    // Sideways: the picture is the whole screen and everything else keeps to its edges. Under the
    // right thumb, FIRE in the corner with breath, focus and the magazine in orbit round it; under
    // the left, the zoom arc along the rim of the glass; one strip of numbers along the bottom;
    // the captions along the top. Nothing is ever put within reach of the crosshair.
    document.body.classList.remove('short'); document.body.classList.remove('coach-top');
    const sf = G.safe, L = sf.l, Rt = sf.r, B = Math.min(sf.b, 15), k = Hh < 385 ? 0.94 : Hh > 420 ? 1.06 : 1, slim = W < 760; // (slim: an older, shorter phone)
    document.body.classList.toggle('slim', slim);
    const put = (e, x, y, d) => P(e, { left: Math.round(x - d / 2), top: Math.round(y - d / 2), width: d, height: d, right: 'auto', bottom: 'auto' });
    const fd = Math.round(98 * k), fx = W - Rt - 14 - fd / 2, fy = Hh - B - 10 - fd / 2;
    const orbit = (e, deg, far, d) => { const a = deg * Math.PI / 180; put(e, fx + Math.cos(a) * far * k, fy - Math.sin(a) * far * k, Math.round(d * k)); };
    put(h.fire, fx, fy, fd);
    orbit(h.breath, 159, 97, 70); orbit(h.focus, 114, 93, 50); orbit(h.reload, 73, 95, 58); orbit(h.ammo, 73, 95, 58);
    // the zoom arc: the same curve as the edge of the glass, just inside it (or inside the notch)
    const ra = V.RR - 7, xm = Math.max(L + 24, V.cx - ra), y0 = L + 6 + 42 > xm - 10 ? 78 : 66, stH = h.strip.offsetHeight || 40, sb = B + (G.touch ? 6 : 30);
    // (the strip of numbers is centred under the crosshair where there is room, always clear of FIRE)
    const right = G.touch ? fx - fd / 2 - 12 : W - Rt - 100, sw = h.strip.offsetWidth || 330, sx = clamp(V.cx - sw / 2, L + 8, Math.max(L + 8, right - sw));
    const md = Math.round(52 * k), marks = G.touch && h.mark.style.display !== 'none', beside = sx - 10 - md > L + 8, y1 = marks && beside ? Hh - B - 6 - md - 20 : Hh - sb - stH - 24 - (marks ? md + 8 : 0);
    const xAt = (y) => xm + ra - Math.sqrt(Math.max(0, ra * ra - (y - V.cy) * (y - V.cy))), zl = xm - 26, n = 24;
    P(h.zoom, { left: zl, top: y0, height: y1 - y0, width: 62, bottom: 'auto', right: 'auto' });
    let d = ''; for (let i = 0; i <= n; i++) { const y = lerp(y1, y0, i / n); d += (i ? 'L' : 'M') + (xAt(y) - zl).toFixed(1) + ' ' + (y - y0).toFixed(1); }
    h.zoom.querySelector('.a0').setAttribute('d', d); h.zoom.querySelector('.a1').setAttribute('d', d); h.zoom.querySelector('.a1').setAttribute('pathLength', '1');
    const th = (y) => Math.asin(clamp((V.cy - y) / ra, -1, 1)), t0 = th(y1), t1 = th(y0);
    G.zoomArc = { x: (u) => xAt(lerp(y1, y0, u)) - zl, f: (u) => (th(lerp(y1, y0, u)) - t0) / (t1 - t0) }; h.zoom._u = -1;
    P(h.strip, { left: Math.round(sx), top: 'auto', bottom: sb, width: 'auto', right: 'auto' });
    const clearL = marks && !beside ? L + 14 + md : sx; // (whatever stands on the strip keeps clear of MARK)
    P(h.pills, { left: Math.round(clearL), width: Math.round(sx + sw - clearL), right: 'auto', top: 'auto', bottom: sb + stH - 1 });
    // MARK sits at the left end of the strip, by the RANGE it locks, under the left thumb
    // (tucked in beside it in the corner where there is room, otherwise standing on it)
    put(h.mark, beside ? Math.max(L + 8 + md / 2, sx - 66 - md / 2) : L + 8 + md / 2, beside ? Hh - B - 6 - md / 2 : Hh - sb - stH - 8 - md / 2, md);
    // The captions: between the notebook and the buttons top right, centred on the glass where they can be.
    // On a guided run the coach's card has the top left with the captions beside it; on a slim phone the card
    // takes their place and the radio drops to the lower left, between the zoom and HOLD BREATH.
    const cl = L + 60, cr = W - Rt - (slim ? 58 : 106), half = Math.min(V.cx - cl, cr - V.cx, 236), cw = slim ? half * 2 : 300;
    P(h.coach, { left: Math.round(slim ? V.cx - half : cl), top: sf.t + 8, width: cw, right: 'auto', bottom: 'auto' });
    const low = G.coach && slim, a = low ? Math.max(marks && !beside ? clearL : 0, xAt(y1) + 28) : G.coach ? cl + cw + 10 : V.cx - half, b = low ? fx - 97 * k - 42 * k : G.coach ? cr : V.cx + half, ct = sf.t + 8;
    P(h.cap, { left: Math.round(a), right: Math.round(W - b), top: low ? 'auto' : ct, bottom: low ? sb + stH + 20 : 'auto', width: 'auto' });
    G.capRoom = V.cy - 52 - ct;
    P(h.tags, { left: L + 12, top: 76, width: Math.min(270, V.cx - L - 12 - 56), right: 'auto', bottom: 'auto' });
    // What a round did: one line over the strip, well under the crosshair
    P(h.call, { left: Math.round(slim ? (marks && !beside ? clearL : xAt(y1) + 26) : 2 * V.cx - (fx - 134 * k)), right: Math.round(W - (fx - 134 * k)), top: 'auto', bottom: sb + stH + 22 });
  }
  if (G.sim) G.zoomHud((e, t) => { e._s = t; e.innerHTML = t; });
  if (up) P(h.call, { left: 0, right: 0, top: V.cy + V.R * 0.62, bottom: 'auto' }); // (at the foot of the glass)
};

Game.updateHud = function (dt) {
  const G = Game, h = G.hud, sim = G.sim, sh = sim.sh, st = sim.st, V = G.view, A = Save.data.settings.assist;
  const set = (e, s) => { if (e._s !== s) { e._s = s; e.innerHTML = s; } };
  CB.choiceEdge(G);
  const r = V.rangeInfo, canRange = A !== 'veteran' || st.scope.lrf, mark = V.markFor(sim);
  set(h.sRange.firstChild, mark ? 'MARKED' : 'RANGE'); h.sRange.classList.toggle('marked', !!mark);
  set(h.sRange.lastChild, canRange ? (r && r.d ? Math.round(r.d) + '<em> m</em>' : 'sky') : 'by eye');
  h.mark.classList.toggle('on', !!mark); set(h.mark.lastChild, mark ? Math.round(mark.d) + ' m' : '');
  const w = sim.wind(), aw = Math.abs(w);
  set(h.sWind.lastChild, A === 'veteran' && !st.scope.smart ? 'read it' : (aw < 0.25 ? 'calm' : '<span class="warr">' + (w > 0 ? '&rarr;' : '&larr;') + '</span>' + fmt(aw, 1) + '<em>m/s</em>'));
  let hold = '<span class="hu off">--</span>';
  if ((A !== 'veteran' || st.scope.smart) && V.hold && V.hold.ok && r && r.d) {
    const up = V.hold.up, rt = V.hold.right;
    const us = Math.abs(up) < 0.15 ? 'dead on' : (up > 0 ? '&uarr;' : '&darr;') + fmt(Math.abs(up), 1);
    const ws = Math.abs(rt) < 0.15 ? '' : (rt > 0 ? '&rarr;' : '&larr;') + fmt(Math.abs(rt), 1);
    hold = '<span class="hu">' + us + '</span>' + (ws ? '<span class="hw">' + ws + '</span>' : '') + (us === 'dead on' && !ws ? '' : '<em>mil</em>');
  } else if (V.hold && !V.hold.ok) hold = '<span class="hu far">out of reach</span>';
  set(h.sHold.lastChild, hold);
  set(h.sZero.querySelector('b'), st.scope.turret ? String(sh.zeroR) : sh.zeroR + ' m');
  G.zoomHud(set);
  // a number wider than the strip was laid out for (a long shot, a big hold): lay the bottom row out again
  if (V.holdT > 0.1 && h.strip.offsetWidth > (G.stripW || 0) + 1) G.placeHud();
  // breath ring
  const fg = h.breath.querySelector('.fg'), frac = clamp(sh.breath / st.breath, 0, 1);
  fg.style.strokeDashoffset = String(289 * (1 - frac));
  set(h.breath.children[1], sh.holding ? 'HOLDING' : 'HOLD<br>BREATH');
  h.breath.classList.toggle('on', sh.holding); h.breath.classList.toggle('spent', sh.exhausted > 0 || (!sh.holding && frac < 0.2));
  // focus: the ring empties over its two seconds; the pulse beats at the heart's rate
  const ff2 = h.focus.querySelector('.fg'); const fu = G.focusT > 0 ? G.focusT / FOCUS_TIME : G.focusUsed ? 0 : 1;
  if (ff2._u !== fu) { ff2._u = fu; ff2.style.strokeDashoffset = String(283 * (1 - fu)); }
  const bpm = Math.round(64 + (sh.heart || 0) * 72 + (sh.holding ? 6 : 0)), bp = h.bpm || (h.bpm = h.breath.querySelector('.bpm'));
  set(bp.lastChild, String(bpm));
  G.beat = (G.beat || 0) + dt * bpm / 60; const bt = Math.pow(Math.max(0, Math.sin(G.beat * Math.PI)), 10);
  bp.firstChild.style.transform = 'scale(' + (1 + bt * 0.35).toFixed(3) + ')';
  bp.classList.toggle('hi', bpm >= 92); // (only worth a place on the button when it is up)
  // fire button state
  const ready = sim.canFire();
  h.fire.classList.toggle('wait', !ready); h.fire.classList.toggle('charge', sh.chargeT > 0);
  const cyc = sh.reloadT > 0 ? 1 - sh.reloadT / sh.reloadLen : sh.cycleT > 0 ? 1 - sh.cycleT / sh.cycleLen : 1;
  h.fire.style.setProperty('--p', clamp(cyc, 0, 1).toFixed(3)); G.boltHud(sh, st);
  h.spot.classList.toggle('on', !!G.spotting);
  set(h.fire.firstChild, G.spotting ? 'RIFLE' : sh.reloadT > 0 ? 'RELOADING' : sh.ammo <= 0 ? 'EMPTY' : sh.chargeT > 0 ? 'CHARGING' : G.coach && G.coach.out && G.coach.out.fire ? 'FIRE<br>NOW' : 'FIRE');
  h.reload.classList.toggle('need', sh.ammo <= 0 && sh.reserve > 0 && sh.reloadT <= 0);
  h.reload.classList.toggle('off', sh.ammo >= st.mag || sh.reserve <= 0);
  // ammo pips and the round count
  const key = sh.ammo + '/' + st.mag + '/' + sh.reserve;
  if (h.ammo._k !== key) {
    h.ammo._k = key; const n = Math.min(st.mag, 12), lit = Math.round((sh.ammo / st.mag) * n), gap = n > 1 ? Math.min(0.2, 1.3 / n) : 0; let s = '';
    for (let i = 0; i < n; i++) { const a0 = -Math.PI / 2 + (i / n) * TAU + gap / 2, a1 = a0 + TAU / n - gap - 0.001, f = (a) => (50 + Math.cos(a) * 46).toFixed(2) + ' ' + (50 + Math.sin(a) * 46).toFixed(2); s += '<path class="' + (i < lit ? 'r' : 'e') + '" d="M' + f(a0) + 'A46 46 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + f(a1) + '"/>'; }
    h.ammo.innerHTML = '<svg viewBox="0 0 100 100">' + s + '</svg><span>' + sh.ammo + '<em>/' + sh.reserve + '</em></span>';
  }
  // pills, timer
  h.cover.classList.toggle('show', sim.covered()); if (sim.covered()) set(h.cover, 'NOISE COVER: ' + String(sim.coverName).toUpperCase());
  h.alarm.classList.toggle('show', sim.alarmT !== null);
  h.ff.classList.toggle('on', !!G.ffOn); h.ff.classList.toggle('off', !G.canFF());
  document.body.classList.toggle('ffwd', !!G.ffOn);
  const R = sim.rules;
  if (R.time) { const left = R.time - sim.t; set(h.timer, fmtTime(left)); h.timer.classList.toggle('low', left < 15); h.timer.style.display = ''; } else if (sim.clock) { set(h.timer, sim.clock(sim)); h.timer.style.display = ''; } else h.timer.style.display = 'none';
  G.capHud(dt);
  // radio messages fade out
  const now = sim.t;
  [h.msg, h.sub].forEach((box) => { for (let i = box.children.length - 1; i >= 0; i--) { const c = box.children[i]; if (now > c._until) c.classList.add('out'); if (now > c._until + 0.6) box.removeChild(c); } });
  if (G.coach) G.coachHud(set);
};
// The zoom slider: the handle carries the zoom it is set to.
Game.zoomHud = function (set) {
  const G = Game, h = G.hud, sh = G.sim.sh, st = G.sim.st;
  const zu = st.zoomMax > st.zoomMin ? (Math.log(sh.zoomT / st.zoomMin) / Math.log(st.zoomMax / st.zoomMin)) : 0;
  const zk = h.zk || (h.zk = h.zoom.querySelector('.zk')), zf = h.zf || (h.zf = h.zoom.querySelector('.zf'));
  if (h.zoom._u !== zu) {
    h.zoom._u = zu; const A2 = G.zoomArc; zk.style.bottom = (zu * 100).toFixed(2) + '%'; zf.style.height = (zu * 100).toFixed(2) + '%';
    zk.style.left = A2 ? A2.x(zu).toFixed(1) + 'px' : '50%'; if (A2) h.zoom.querySelector('.a1').style.strokeDashoffset = String(1 - A2.f(zu));
  }
  set(zk.firstChild, Math.abs(sh.zoomT - Math.round(sh.zoomT)) < 0.05 ? String(Math.round(sh.zoomT)) : fmt(sh.zoomT, 1));
};
// The bolt on the FIRE button, worked in time with the real one (and with its sound: see boltTimes).
Game.boltHud = function (sh, st) {
  const f = Game.hud.fire, on = st.action === 'bolt' && sh.cycleT > 0 && sh.reloadT <= 0 && !Game.spotting;
  if (sh.cycleT > 0 && Game.objT > 0) Game.objT = 0; // (you have started: the job leaves the glass)
  if (f._bolt !== on) { f._bolt = on; f.classList.toggle('bolting', on); }
  if (!on) return;
  const g = f._bg || (f._bg = f.querySelector('.bolt g')), bh = f._bh || (f._bh = f.querySelector('.bolt .bh'));
  const t = sh.cycleLen - sh.cycleT, B = boltTimes(sh.cycleLen), lift = smooth((t - B.lift + 0.02) / 0.06) * (1 - smooth((t - B.down + 0.05) / 0.06)), back = smooth((t - B.lift - 0.03) / (B.back - B.lift - 0.03)) * (1 - smooth((t - B.fwd) / (B.home - B.fwd)));
  g.setAttribute('transform', 'translate(' + (14 * back).toFixed(1) + ' 0)'); bh.setAttribute('transform', 'translate(0 ' + (-lift * 9).toFixed(1) + ') scale(1 ' + (1 - 0.3 * lift).toFixed(2) + ')');
};
// When the captions stand back. The job shows for a few seconds at the start and again when you come
// back from the notebook. While the finger is sweeping they go faint; holding your breath they leave
// the glass (a radio line only fades: it may be the word you are waiting for). A tip that is hidden
// waits: its time does not run, and it never piles on top of the job or runs down to the crosshair.
Game.OBJ_SHOW = 6;
Game.capHud = function (dt) {
  const G = Game, h = G.hud, sim = G.sim, B = document.body.classList, wide = G.mode !== 'portrait', hold = wide && !!sim.sh.holding, tg = (k, v) => { if (G['_c' + k] !== v) { G['_c' + k] = v; B.toggle(k, v); } };
  G.aimT = Math.max(0, (G.aimT || 0) - dt); G.aimRun = G.aimT > 0 ? (G.aimRun || 0) + dt : 0;
  tg('hud-hold', hold); tg('hud-aim', wide && G.aimRun > 0.4);
  if (!hold && !G.spotting && G.objT > 0) G.objT -= dt;
  const obj = !wide || (G.objT > 0 && !G.coach && !G.spotting); if (h.obj._on !== obj) { h.obj._on = obj; h.obj.classList.toggle('show', obj); }
  const tip = h.msg.firstElementChild; if (!tip || !wide) return;
  if (tip._h === undefined || !tip._wait) tip._h = tip.offsetHeight;
  const wait = hold || G.spotting || (obj && !!h.sub.firstElementChild) || (h.sub.offsetHeight + (obj ? h.obj.offsetHeight : 0) + tip._h + 12 > G.capRoom && !!h.sub.firstElementChild);
  if (tip._wait !== wait) { tip._wait = wait; h.msg.classList.toggle('wait', wait); }
  if (wait && !tip._shut) tip._until += dt;
};
// The coach's card, and a glow on whichever button it is asking for.
Game.coachHud = function (set) {
  const h = Game.hud, o = Game.coach.out; if (!o) return;
  const k = o.kind;
  const tl = Game.coach.tier === 1 ? 'What to watch' : Game.coach.tier === 2 ? 'When to shoot' : 'Guided run';
  set(h.coach.children[0], tl + '  &middot;  shot ' + Math.min(o.shot, o.shots) + ' of ' + o.shots);
  set(h.coach.children[1], esc(o.head) + (o.count !== null ? ' <em>' + Math.ceil(o.count) + '</em>' : ''));
  set(h.coach.children[2], esc(o.text || ''));
  const cls = 'h-coach k-' + k + (o.fire ? ' fire' : '') + (o.text ? '' : ' notext');
  if (h.coach.className !== cls) h.coach.className = cls;
  h.fire.classList.toggle('go', !!o.fire);
  h.breath.classList.toggle('go', k === 'hold');
  h.reload.classList.toggle('go', k === 'reload');
  h.ammo.classList.toggle('go', k === 'ammo');
  h.sZero.classList.toggle('go', k === 'dial');
};
Game.pushMsg = function (who, text, dur) {
  const G = Game, h = G.hud;
  const hintMsg = who === 'hint';
  if (hintMsg && G.coach && G.mode !== 'portrait') return; // (on a guided run the coach is already saying it)
  if (hintMsg) { for (let i = h.msg.children.length - 1; i >= 0; i--) if (h.msg.children[i].classList.contains('hintbox')) h.msg.removeChild(h.msg.children[i]); const c = el('div', 'hintbox', '<div><b class="tl">Tip</b>' + text + '</div>'); c._until = G.sim.t + (dur || 9); h.msg.insertBefore(c, h.msg.firstChild); while (h.msg.children.length > 2) h.msg.removeChild(h.msg.lastChild); return; }
  // Sideways, a line from somebody in the story is a caption along the top of the glass, with their
  // face (if the menus can draw one, CB.portrait) or a badge with their initial. One at a time:
  // a new line takes the old one's place. Upright, it goes in the message box as before.
  if (G.mode !== 'portrait') {
    for (let i = h.sub.children.length - 1; i >= 0; i--) h.sub.removeChild(h.sub.children[i]);
    const c = el('div', 'radio sub', '<div class="sub-who"></div><div class="sub-tx"><b>' + esc(who) + '</b><span>' + text + '</span></div>');
    c.style.setProperty('--who', SPEAKER_COL[who] || '#a9b4c0');
    G.speaker(c.firstChild, who);
    c._until = G.sim.t + Math.max(dur || 5, 2.2 + text.length * 0.055);
    h.sub.appendChild(c);
    return;
  }
  const c = el('div', 'radio', '<b>' + esc(who) + '</b><span>' + text + '</span>');
  c._until = G.sim.t + (dur || 5);
  h.msg.appendChild(c);
  while (h.msg.children.length > 2) h.msg.removeChild(h.msg.firstChild);
};
// The face beside a subtitle: the menus' portrait if there is one, otherwise a round badge with the
// speaker's initial in their own colour.
const SPEAKER_COL = { Marlow: '#ffaa3c', Pip: '#5fd38a', Varga: '#6fb6ff', Rook: '#ff4a3d', Brandt: '#c58bff', Reyes: '#e2b33c' };
Game.speaker = function (box, who) {
  if (CB.portrait) {
    try {
      const S = 44, dpr = Math.min(3, window.devicePixelRatio || 1), cv = document.createElement('canvas');
      cv.width = cv.height = Math.round(S * dpr); cv.style.width = cv.style.height = S + 'px';
      const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
      CB.portraitLive(cv, who, S, 'talk');
      box.appendChild(cv); box.classList.add('pic'); return;
    } catch (e) { box.innerHTML = ''; }
  }
  const col = SPEAKER_COL[who] || '#a9b4c0';
  box.innerHTML = '<span style="border-color:' + col + ';color:' + col + '">' + esc(String(who).charAt(0)) + '</span>';
};
Game.banner = function (text, cls) { const b = Game.hud.banner; b.className = 'h-banner show ' + (cls || ''); b.innerHTML = text; clearTimeout(b._t); b._t = setTimeout(() => { b.className = 'h-banner'; }, 1700); };

// ---- starting and ending a mission -------------------------------------------------
Game.start = function (missionId, opts) {
  const G = Game; opts = opts || {};
  const M = MISSION_BY_ID[missionId];
  const gunId = opts.gun || Save.data.equipped;
  const cfg = opts.cfg || (Save.data.guns[gunId] && Save.data.guns[gunId].cfg) || defaultConfig(gunId);
  const st = buildStats(gunId, issueRounds(M, gunId, cfg)); // (a contract that needs AP rounds issues them)
  const resume = opts.resume || null; delete opts.resume;
  G.mission = M; G.lastStart = { missionId, opts: Object.assign({}, opts, { gun: gunId, cfg }) };
  // (a retry runs with the story choices the first attempt had, so the world it replays is the same one)
  const flags = resume && resume.flags ? resume.flags : Save.data.flags;
  const simOpts = { flags, shotSeed: opts.shotSeed === undefined ? (Date.now() & 0xffffff) : opts.shotSeed, assist: Save.data.settings.assist, guided: !!opts.guided };
  G.sim = new Sim(M, st, opts.vantage || 0, simOpts);
  G.lastStart.flags = Object.assign({}, flags);
  // Everything the player did to the scope, one entry per world step: where it pointed, the zoom and
  // the zero dial. With it a retry can run the same contract again, off screen, to any moment before
  // the first shot and come out in exactly the same world (see Game.replay).
  G.ilog = [];
  // a shadow copy of the mission that can be run ahead to see where a shot will land
  G.oracle = null;
  if (G.killcamWhen() !== 'off' && CB.KillCam) { try { G.oracle = new Oracle(M, st, opts.vantage || 0, simOpts).attach(G.sim); } catch (e) { G.oracle = null; } }
  // a guided run: the coach reads the mission's own three-star script and shows each step
  G.coach = null;
  if (opts.guided) { try { G.coach = new Coach(G.sim, opts.guided === true ? 3 : opts.guided); } catch (e) { G.coach = null; if (window.console) console.error(e); } }
  document.body.classList.toggle('guided', !!G.coach);
  G.hud.coach.className = 'h-coach'; ['fire', 'breath', 'reload', 'sZero'].forEach((k) => G.hud[k].classList.remove('go'));
  G.acc = 0; G.cine = false; G.slowT = 0; G.medalQ = []; G.medalT = 0; G.gunId = gunId; G.cfg = cfg; document.body.classList.remove('cine');
  G.view.fx = []; G.view.assist = Save.data.settings.assist; G.view.pax = undefined; G.view.hold = null; G.view.pip = null; G.view.rangeInfo = null; G.view.bdcCache = null;
  // every mission starts with no mark; the MARK button and the M key only for players who get it
  G.view.mark = null; clearTimeout(G.markT);
  const canMark = G.view.canMark(G.sim);
  G.hud.mark.style.display = canMark ? '' : 'none'; G.hud.keys.querySelector('.k-mark').style.display = canMark ? '' : 'none';
  G.hud.ammo._k = null;
  G.scale = 1; G.paused = false; G.endShown = false; G.state = 'mission'; G.fireHeld = false; G.view.gore = Save.data.settings.gore !== false;
  document.body.classList.add('in-mission');
  const h = G.hud;
  h.obj.innerHTML = '<b>' + esc(M.title) + '</b><span>' + esc(typeof M.objective === 'function' ? M.objective(Save.data.flags) : M.objective) + '</span>';
  h.msg.innerHTML = ''; h.fade.className = 'h-fade in'; G.objT = Game.OBJ_SHOW; G.aimT = 0; h.msg.className = 'h-msg'; h.call.className = 'h-call'; G.view.kick = G.view.brass = G.view.smoke = null; G.view.calm = G.view.soft = 0; G.missFx = null;
  h.sZero.classList.toggle('dial', !!st.scope.turret); h.strip.classList.toggle('has-dial', !!st.scope.turret);
  h.sZero.style.display = st.scope.turret ? '' : 'none';
  h.zoom.style.display = st.zoomMax > st.zoomMin ? '' : 'none';
  h.sub.innerHTML = ''; h.call.className = 'h-call'; G.callT = 0; G.seenFx = null;
  Spotter.reset(); G.tagN = 0;
  G.focusT = 0; G.focusUsed = false; h.focus.classList.remove('used'); h.focus.classList.remove('on');
  h.sHold.style.display = Save.data.settings.assist === 'veteran' && !st.scope.smart ? 'none' : '';
  setTimeout(() => { h.fade.className = 'h-fade'; }, 60);
  Sfx.missionStart(G.sim);
  G.slowN = 0; G.frames = 0; G.fastN = 0; G.missionT = 0;
  if (G.resK < 1) { G.resK = 1; G.resize(); } // every contract starts sharp again
  // keep the screen awake while a mission is running, where the browser allows it
  if (navigator.wakeLock && !G.wake) { try { navigator.wakeLock.request('screen').then((w) => { G.wake = w; w.addEventListener('release', () => { G.wake = null; }); }, () => {}); } catch (e) { /* fine */ } }
  G.ffHeld = false; G.ffOn = false;
  if (resume) G.replay(resume);
  G.resize();
};
// One step of the world, noted in the input log first.
Game.simStep = function () {
  const G = Game, sim = G.sim, sh = sim.sh;
  if (G.ilog) G.ilog.push(sh.ax, sh.ay, sh.zoom, sh.zeroR);
  sim.step(SIM_STEP);
};
// Run the contract on, off screen, to `resume.t` seconds, pointing the scope (and setting the zoom
// and the zero dial) exactly as the earlier attempt did on every step. The world steps in fixed
// slices and draws no random number from the player, so it arrives in the same state, to the
// last raindrop. Only the time before the first shot can be replayed this way. Radio lines still
// on the air and noise cover still running are put back on screen afterwards.
Game.replay = function (resume) {
  const G = Game, sim = G.sim, sh = sim.sh, log = resume.log || [], coach = G.coach;
  const n = Math.min(Math.floor(log.length / 4), Math.max(0, Math.round(resume.t / SIM_STEP)));
  for (let i = 0; i < n && sim.state === 'play'; i++) {
    const j = i * 4;
    sh.ax = log[j]; sh.ay = log[j + 1]; sh.zoom = sh.zoomT = log[j + 2];
    if (log[j + 3] !== sh.zeroR) { sh.zeroR = log[j + 3]; sh.zeroAng = Bal.zeroAngle(sim.st, sh.zeroR); }
    G.simStep(); sim.ev.length = 0;
    if (coach && (i & 1)) coach.update();
  }
  if (G.oracle) G.oracle.catchUp(1e6);
  sh.zoomT = sh.zoom; sh.breath = sim.st.breath; sh.holding = false; sh.holdK = 0; sh.move = 0; sh.exhausted = 0;
  sim.msgs.forEach((m) => { if (m.t + m.dur > sim.t + 0.5) G.pushMsg(m.who, m.text, m.t + m.dur - sim.t); });
  if (sim.covered()) sim.ev.push({ k: 'cover', name: sim.coverName, dur: sim.coverUntil - sim.t });
  G.view.pax = undefined; if (G.objT > 0) G.objT = 3;
  G.banner('BACK TO ' + fmtTime(sim.t), 'good');
};
// Where "Retry from just before your first shot" picks up: five seconds before it. Null when the
// first shot came so early that starting over is the same thing.
Game.retryPoint = function (res) { const t = res && res.firstShotT; return t !== null && t !== undefined && t > 6 ? Math.floor((t - 5) * 10) / 10 : null; };
// Start the same contract again from just before the first shot of the attempt that just ended.
// `last` is what UI.results was given; `res` the result. Returns false if there is no such point.
Game.retryShot = function (last, res) {
  const t = Game.retryPoint(res);
  if (t === null || !last || !last.log) return false;
  UI.launch(last.missionId, Object.assign({}, last.opts, { resume: { log: last.log, t, flags: last.flags } }));
  return true;
};
Game.stop = function () {
  const G = Game;
  G.state = 'menu'; G.sim = null; G.oracle = null; G.coach = null; G.cine = false; document.body.classList.remove('in-mission'); document.body.classList.remove('cine'); document.body.classList.remove('guided');
  G.view.mark = null; clearTimeout(G.markT);
  if (CB.KillCam && CB.KillCam.active) CB.KillCam.stop();
  if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
  Sfx.missionEnd();
  if (G.wake) { try { G.wake.release(); } catch (e) { /* fine */ } G.wake = null; }
};
Game.pause = function (on) {
  const G = Game;
  if (G.state !== 'mission' || !G.sim || G.sim.state !== 'play') return;
  if (on && G.cine) { if (CB.KillCam.skip) CB.KillCam.skip(); return; } // never open the notebook over the kill camera
  G.paused = on;
  if (on) { if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock(); UI.notebook(G.sim); Sfx.duck(true); }
  else { UI.closeOverlay(); Sfx.duck(false); G.objT = Math.max(G.objT || 0, 4); } // (a reminder of the job on the way back in)
};

// ---- the loop ------------------------------------------------------------------------
Game.loop = function (ts) {
  const G = Game;
  requestAnimationFrame(G.loop);
  let dt = Math.min(0.05, (ts - G.last) / 1000 || 0.016); G.last = ts;
  if (G.state !== 'mission' || !G.sim) { UI.tick && UI.tick(dt); return; }
  const sim = G.sim;
  if (G.paused) { return; }
  // if the phone is struggling, quietly draw at a lower resolution rather than stutter; when it
  // keeps up again, go back up. The first seconds of a contract, the kill camera and moments
  // when sounds are being made ahead (each takes a few hundredths of a second) never count:
  // those slow frames are not the picture's fault, and used to blur the game for good.
  G.missionT = (G.missionT || 0) + dt;
  const busy = G.missionT < 4 || G.cine || (Sfx.jobs && Sfx.jobs.length) || (Sfx.jobAt && performance.now() - Sfx.jobAt < 400);
  if (!busy && !Game.noAutoPause) {
    G.slowN = (G.slowN || 0) * 0.98 + (dt > 0.03 && !G.cine ? 1 : 0); G.frames = (G.frames || 0) + 1;
    G.fastN = dt < 0.022 ? (G.fastN || 0) + 1 : 0;
    if (G.slowN > 34 && G.frames > 180 && G.resK > 0.99) { G.resK = 0.82; /* one small step, never a blurry picture */ G.slowN = 0; G.frames = 0; G.fastN = 0; G.resize(); }
    else if (G.resK < 1 && G.fastN > 360) { G.resK = Math.min(1, G.resK * 1.25); G.fastN = 0; G.slowN = 0; G.frames = 0; G.resize(); }
  }
  const KC = CB.KillCam;
  if (CB.Director && CB.Director.on) { CB.Director.tick(dt); return; } // the kill cam director runs the film itself
  G.medalTick(dt);
  // ---- the kill camera has the picture: it sets the pace, the world follows ----
  if (G.cine && KC && KC.active) {
    const until = KC.advance(dt); let guard = 0;
    while (sim.state === 'play' && sim.t + SIM_STEP <= until + 1e-9 && guard++ < 60) G.simStep();
    G.pumpEvents();
    if (G.state !== 'mission' || !G.sim) return;
    KC.draw(dt);
    Sfx.tick(sim, dt, clamp(KC.rate === undefined ? 0.2 : KC.rate, 0.05, 1));
    if (KC.done) { KC.stop(); G.cine = false; document.body.classList.remove('cine'); G.scale = 0.22; G.slowT = 0.9; G.view.pax = undefined; }
    return;
  }
  // A brief slow motion as the last target drops (used when the kill camera did not run).
  if (G.slowT > 0) G.slowT -= dt;
  const want = G.slowT > 0 ? 0.3 : 1;
  G.scale += (want - G.scale) * Math.min(1, dt * (want < G.scale ? 14 : 3.2));
  if (Math.abs(G.scale - 1) < 0.01 && want === 1) G.scale = 1;
  if (sim.state === 'play') {
    // keyboard nudging for fine aim on a computer
    const k = G.keys, nud = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0), nudY = (k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0);
    if (nud || nudY) sim.moveAim(nud * dt * 60 / sim.sh.zoom, nudY * dt * 60 / sim.sh.zoom);
    // fast-forward while it is held and nothing is happening that matters
    const ff = G.ffOn = !!(G.ffHeld && G.canFF());
    if (G.focusT > 0) { G.focusT -= dt; if (G.focusT <= 0) { G.focusT = 0; document.body.classList.remove('focusing'); G.hud.focus.classList.remove('on'); } }
    const rate = G.focusT > 0 ? FOCUS_RATE : ff ? FF_RATE : 1;
    G.acc = Math.min(G.acc + dt * G.scale * rate, 0.1 * rate);
    while (G.acc >= SIM_STEP && sim.state === 'play') {
      G.simStep(); G.acc -= SIM_STEP;
      if (G.oracle && G.oracle.last) { // a round has just left the barrel and we know how it ends
        const pr = G.oracle.last; G.oracle.last = null;
        if (G.startCine(pr)) break;
      }
      if (ff && !G.canFF()) { G.acc = Math.min(G.acc, SIM_STEP * 0.99); G.ffOn = false; } // the alarm went up, or a round is out: back to real time at once
    }
    if (G.oracle) G.oracle.catchUp(2.5);
    G.simRate = G.focusT > 0 ? FOCUS_RATE : G.ffOn ? FF_RATE : 1;
  }
  G.pumpEvents();
  if (G.state !== 'mission' || !G.sim) return;
  if (G.cine) { KC.draw(0); return; }
  G.view.updateReadout(sim, dt);
  if (G.coach) G.coach.update(); // after the world has moved on, before the picture is drawn
  G.watchRounds();
  G.view.draw(sim, dt, dt * G.scale * (G.simRate || 1));
  Spotter.draw(G.view);
  if (G.coach) G.coach.draw(G.view, G.view.rt);
  G.drawSplash(G.view); G.drawSeen(G.view);
  G.updateHud(dt);
  Sfx.tick(sim, dt, G.scale * (G.focusT > 0 ? FOCUS_RATE : 1)); // (focus muffles the world, as slow motion does)
};
// hand what happened in the world to the picture and the sound
// Medals made certain during the run (CB.Medals.watch, 50_medals.js) wait while the kill camera has the
// screen, then show one at a time.
Game.medalTick = function (dt) {
  const G = Game, sim = G.sim; if (!sim || !CB.Medals || sim.M.practice) return;
  try { const got = CB.Medals.watch(sim); if (got && got.length) G.medalQ = (G.medalQ || []).concat(got); } catch (e) { /* medals are a nicety */ }
  G.medalT = Math.max(0, (G.medalT || 0) - dt);
  if (!G.cine && G.medalQ && G.medalQ.length && G.medalT <= 0) { CB.Medals.toast(G.medalQ.shift()); G.medalT = 0.9; }
};
Game.pumpEvents = function () {
  const G = Game, sim = G.sim;
  if (!sim.ev.length) return;
  const evs = sim.ev; sim.ev = [];
  for (let i = 0; i < evs.length; i++) {
    const e = evs[i];
    G.view.onEvent(e, sim); Sfx.onEvent(e, sim);
    if (CB.KillCam && CB.KillCam.active && CB.KillCam.onEvent) CB.KillCam.onEvent(e, sim);
    if (e.k === 'msg') G.pushMsg(e.who, e.text, e.dur);
    else if (e.k === 'winning' && !G.cine && sim.kills.length && sim.kills[sim.kills.length - 1].how === 'shot' && sim.t - sim.kills[sim.kills.length - 1].t < 0.1) G.slowT = 0.75;
    else if (e.k === 'alarm') G.banner('ALARM RAISED', 'bad');
    else if (e.k === 'giveaway') G.noteGiveaway(sim);
    else if (e.k === 'duck') G.banner('RUBBER DUCK FOUND', 'good');
    else if (e.k === 'nobreath') G.hud.breath.classList.add('shake'), setTimeout(() => G.hud.breath.classList.remove('shake'), 300);
    else if (e.k === 'end') G.finish();
  }
};
// When the kill camera runs: Save.data.settings.killcamWhen is 'always' (the default, as it always
// was), 'notable' or 'off'. The older on/off switch (settings.killcam) still turns it off.
(function () { const f0 = Save.fresh; Save.fresh = function () { const d = f0.apply(this, arguments); d.settings.killcamWhen = 'always'; return d; }; })();
Game.killcamWhen = function () { const s = Save.data.settings; if (s.killcam === false) return 'off'; return s.killcamWhen === 'notable' || s.killcamWhen === 'off' ? s.killcamWhen : 'always'; };
// A shot worth the camera on 'notable': a headshot, two at once, a long one (500 m or more, or half as
// far again as the contract's own range), a moving target, a round through glass or cover, or the
// last contract of a chapter.
Game.notable = function (pr) {
  const sim = Game.sim, M = sim.M, k = pr.kills[pr.kills.length - 1], a = sim.byId[k.id], d = k.z - pr.path[0][3];
  if (pr.kills.length >= 2 || pr.kills.some((q) => q.part === 'head')) return true;
  if (d >= 500 || (M.range && d >= M.range * 1.5)) return true;
  if (a && ((a.inVeh && a.inVeh.v > 2) || (!a.inVeh && a.goal !== null))) return true;
  if (pr.kills.some((q) => q.cover && q.cover.length)) return true;
  const chap = MISSIONS.filter((m) => m.ch === M.ch);
  return chap.length > 0 && chap[chap.length - 1] === M;
};
// Start the kill camera for a shot the oracle says will finish the contract with a hit on a person.
Game.startCine = function (pr) {
  const G = Game, sim = G.sim, KC = CB.KillCam, set = Save.data.settings;
  if (!pr || !KC || !pr.win || !pr.kills.length || G.cine) return false;
  const when = G.killcamWhen(); if (when === 'off' || (when === 'notable' && !G.notable(pr))) return false;
  const k = pr.kills[pr.kills.length - 1], a = sim.byId[k.id], b = sim.bullets[pr.i];
  if (!a || !b) return false;
  let ok = false;
  // The full film the first time a contract is won and for any notable shot; after that the short cut
  // (about five seconds), so a replayed contract does not make you sit through the same film again.
  const rec = Save.data.missions && Save.data.missions[sim.M.id], cut = rec && rec.done && !G.notable(pr) && !sim.M.practice ? 'short' : 'full';
  try { ok = KC.start({ sim, view: G.view, gunId: G.gunId, cfg: G.cfg, bullet: b, path: pr.path, t0: pr.t0, tHit: k.t, hit: k, actor: a, kills: pr.kills, gore: set.gore !== false, step: SIM_STEP, cut }) !== false; } catch (e) { ok = false; if (window.console) console.error(e); }
  if (!ok) return false;
  b.cine = true; // (no callout under the crosshair for this round: the kill camera shows what it did)
  if (G.focusT > 0) { G.focusT = 0; document.body.classList.remove('focusing'); G.hud.focus.classList.remove('on'); }
  G.cine = true; G.acc = 0; document.body.classList.add('cine');
  return true;
};
Game.finish = function () {
  const G = Game, sim = G.sim;
  if (G.endShown) return; G.endShown = true;
  if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
  G.hud.fade.className = 'h-fade out';
  Sfx.result(sim.result.win);
  const last = G.lastStart; last.log = G.ilog; G.ilog = null;
  sim.result.retryAt = G.retryPoint(sim.result);
  G.noteBest(G.mission, sim.result, !!last.opts.guided);
  G.noteTry(G.mission, sim.result, !!last.opts.guided);
  setTimeout(() => { const res = sim.result, M = G.mission; G.stop(); UI.results(M, res, last); }, 1100);
};

// The best score for each contract is kept with its record (bestScore). The result carries the
// previous best (res.best, null the first time) and res.newBest when this run beat it. A guided run
// shows its score but never sets a best.
Game.noteBest = function (M, res, guided) {
  if (!M || M.practice || !res || !res.score) return;
  try {
    const rec = Progress.rec(M.id), prev = rec.bestScore || null;
    res.best = prev;
    res.newBest = !!(res.win && !guided && res.score.total > (prev || 0));
    if (res.newBest) rec.bestScore = res.score.total;
  } catch (e) { /* no save to read */ }
};

// ---- help after a fail -------------------------------------------------------------------------
// Each contract's record counts the runs lost since it was last won (failsSinceWin; guided runs
// do not count). The fail screen can offer the next level of help with Game.coachOffer(M), which
// returns { tier, label, desc } (null when the contract has no guided run): after one failure
// "what to watch", after two "when", after three the full guided run. Game.startCoached(last, tier)
// starts it, with `last` as UI.results was given it. Coached runs are guided runs: no caches.
Game.noteTry = function (M, res, guided) {
  if (!M || M.practice || !res || guided) return;
  try { const rec = Progress.rec(M.id); rec.failsSinceWin = res.win ? 0 : (rec.failsSinceWin || 0) + 1; } catch (e) { /* no save */ }
};
const COACH_TIERS = [null,
  { label: 'Show me what to watch', desc: 'Who and what matters next, and nothing about when.' },
  { label: 'Show me when', desc: 'What to watch and when to shoot. The aiming is yours.' },
  { label: 'Guide me through it', desc: 'Every step, with a mark for the crosshair.' }];
Game.coachOffer = function (M) {
  if (!M || M.practice || !M.solve) return null;
  let n = 1; try { n = Save.data.missions[M.id] && Save.data.missions[M.id].failsSinceWin || 1; } catch (e) { n = 1; }
  const tier = clamp(n, 1, 3);
  return Object.assign({ tier }, COACH_TIERS[tier]);
};
Game.startCoached = function (last, tier) {
  if (!last) return false;
  UI.launch(last.missionId, Object.assign({}, last.opts, { guided: clamp(tier || 3, 1, 3) }));
  return true;
};

// ---- controls ---------------------------------------------------------------------------
Game.aimDelta = function (dxPx, dyPx, speed) {
  const G = Game, sim = G.sim; if (!sim || sim.state !== 'play' || G.paused || G.cine) return;
  const ppm = G.view.ppm(sim.sh.zoom), sens = Save.data.settings.sens;
  // slow finger = fine control, fast finger = cover ground
  const acc = clamp(0.5 + speed / 700, 0.5, 1.7);
  const inv = Save.data.settings.invert ? -1 : 1;
  sim.moveAim(-(dxPx / ppm) * sens * acc * inv, (dyPx / ppm) * sens * acc * inv);
  if (Math.abs(dxPx) + Math.abs(dyPx) > 0.5) G.aimT = 0.3;
};
// Fast-forward is allowed while nothing is happening that the player must see in real time: no
// round in the air, no alarm, nothing charging, the job not yet done or lost.
Game.canFF = function () {
  const G = Game, sim = G.sim;
  if (!sim || G.state !== 'mission' || sim.state !== 'play' || G.paused || G.cine || G.slowT > 0 || G.focusT > 0) return false;
  if (sim.alarmT !== null || sim.alarmPending || sim.failInfo || sim.winAt || sim.sh.chargeT > 0) return false;
  for (let i = 0; i < sim.bullets.length; i++) if (sim.bullets[i].alive) return false;
  return true;
};
// Focus: once a contract, two seconds of the world at half speed (the sway, the target, the wind
// all slow), started when the player chooses.
Game.focus = function () {
  const G = Game; if (!G.sim || G.state !== 'mission' || G.paused || G.cine || G.sim.state !== 'play' || G.focusUsed) { if (G.focusUsed) { G.hud.focus.classList.add('shake'); setTimeout(() => G.hud.focus.classList.remove('shake'), 300); } return false; }
  G.focusUsed = true; G.focusT = FOCUS_TIME; G.ffHeld = false;
  document.body.classList.add('focusing'); G.hud.focus.classList.add('on'); G.hud.focus.classList.add('used');
  return true;
};
Game.fire = function () { const G = Game; if (G.spotting) { Spotter.toggle(false); return; } if (G.sim && G.state === 'mission' && !G.paused && !G.cine) { Sfx.unlock(); if (G.sim.fire() && navigator.vibrate) { try { navigator.vibrate(G.sim.st.quiet ? 15 : 35); } catch (e) { /* not supported */ } } } };
// MARK: measure what the crosshair is on and lock that distance (see View.setMark). On the open
// sky it clears the mark instead. Holding the button (or the M key) down clears it too.
Game.markTarget = function () {
  const G = Game, sim = G.sim, V = G.view;
  if (!sim || G.state !== 'mission' || G.paused || G.cine || sim.state !== 'play' || !V.canMark(sim)) return false;
  const had = !!V.markFor(sim), m = V.setMark(sim);
  if (m || had) Sfx.ui(m ? 'tap' : 'back');
  return !!m;
};
Game.clearMark = function () { const G = Game; if (!G.sim || !G.view.markFor(G.sim)) return; G.view.clearMark(); Sfx.ui('back'); };
const MARK_HOLD = 0.6; // seconds held down that clear the mark
Game.markDown = function () { const G = Game; G.markTarget(); clearTimeout(G.markT); G.markT = setTimeout(() => G.clearMark(), MARK_HOLD * 1000); };
Game.markUp = function () { clearTimeout(Game.markT); };
Game.zoomBy = function (f) { const s = Game.sim; if (s && !Game.spotting) s.setZoom(s.sh.zoomT * f); };
Game.zoomTo = function (u) { const s = Game.sim; if (s && !Game.spotting) s.setZoom(s.st.zoomMin * Math.pow(s.st.zoomMax / s.st.zoomMin, clamp(u, 0, 1))); };

Game.bindInput = function () {
  const G = Game, h = G.hud, stage = G.stage;
  const ptrs = new Map();
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  const onCtl = (t) => t.closest && t.closest('.h-ctl,.h-zoom,.h-btn,.zbtn,.ui,.overlay');
  stage.addEventListener('pointerdown', (e) => {
    if (G.state !== 'mission' || G.paused) return;
    Sfx.unlock();
    if (G.cine) { if (CB.KillCam && CB.KillCam.skip) CB.KillCam.skip(); e.preventDefault(); return; }
    if (onCtl(e.target)) return;
    if (e.pointerType === 'mouse') {
      if (e.button === 0 && G.spotting) { if (!Spotter.tapAt(G.locked ? G.view.cx : e.clientX, G.locked ? G.view.cy : e.clientY) && !G.locked && stage.requestPointerLock && !G.touch) { try { stage.requestPointerLock(); } catch (er) { /* fine */ } G.mouseAim = true; } return; }
      if (e.button === 0) { if (!G.locked && stage.requestPointerLock && !G.touch) { try { stage.requestPointerLock(); } catch (er) { /* fine */ } G.mouseAim = true; if (G.clickArms) { G.clickArms = false; return; } } G.fire(); }
      else if (e.button === 2) G.sim.holdBreath(!G.sim.sh.holding);
      return;
    }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp, x0: e.clientX, y0: e.clientY, t0: e.timeStamp });
    if (ptrs.size === 2) { const a = [...ptrs.values()]; G.pinch = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), z: G.sim.sh.zoomT }; }
    e.preventDefault();
  });
  stage.addEventListener('pointermove', (e) => {
    if (G.state !== 'mission' || G.paused) return;
    if (e.pointerType === 'mouse') {
      if (G.locked || (e.buttons === 0 && G.mouseAim)) G.aimDelta(-e.movementX * 1.1, -e.movementY * 1.1, 500);
      return;
    }
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y, dtm = Math.max(1, e.timeStamp - p.t);
    p.x = e.clientX; p.y = e.clientY; p.t = e.timeStamp;
    if (ptrs.size >= 2 && G.pinch) { if (G.spotting) return; const a = [...ptrs.values()]; const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); G.sim.setZoom(G.pinch.z * Math.pow(d / Math.max(20, G.pinch.d), 1.3)); return; }
    G.aimDelta(dx, dy, (Math.hypot(dx, dy) / dtm) * 1000);
    e.preventDefault();
  });
  // a quick tap in the binoculars (no drag) tags whoever is under the finger
  const up = (e) => {
    const p = ptrs.get(e.pointerId);
    if (p && G.spotting && e.type === 'pointerup' && ptrs.size === 1 && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 10 && e.timeStamp - p.t0 < 450) Spotter.tapAt(e.clientX, e.clientY);
    ptrs.delete(e.pointerId); if (ptrs.size < 2) G.pinch = null;
  };
  // a quick tap on a radio message or a hint closes it early (a drag that starts there still aims)
  let tap = null;
  [h.msg, h.sub].forEach((area) => {
    area.addEventListener('pointerdown', (e) => { const box = e.target.closest && e.target.closest('.radio,.hintbox'); tap = box ? { box, x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
    area.addEventListener('pointerup', (e) => {
      const T = tap; tap = null;
      if (!T || !G.sim || Math.hypot(e.clientX - T.x, e.clientY - T.y) > 12 || e.timeStamp - T.t > 900) return;
      T.box._shut = true; if (T.box._until > G.sim.t) T.box._until = G.sim.t; // fades out over half a second, then goes
    });
  });
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  document.addEventListener('pointerlockchange', () => { G.locked = document.pointerLockElement === stage; if (!G.locked && G.state === 'mission' && !G.paused && G.sim && G.sim.state === 'play' && G.wasLocked) G.pause(true); G.wasLocked = G.locked; });
  stage.addEventListener('wheel', (e) => { if (G.state !== 'mission' || G.paused) return; e.preventDefault(); G.zoomBy(e.deltaY < 0 ? 1.14 : 1 / 1.14); }, { passive: false });

  // buttons: press, not release, so the shot breaks the instant you touch
  const press = (elm, fn, rel) => {
    elm.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); Sfx.unlock(); elm.classList.add('down'); fn(e); });
    const r = (e) => { elm.classList.remove('down'); if (rel) rel(e); };
    elm.addEventListener('pointerup', r); elm.addEventListener('pointercancel', r); elm.addEventListener('pointerleave', r);
  };
  press(h.fire, () => G.fire());
  press(h.breath, () => { if (G.sim && !G.spotting) G.sim.holdBreath(!G.sim.sh.holding); });
  press(h.reload, () => { if (G.sim) G.sim.reload(); });
  press(h.mark, () => G.markDown(), () => G.markUp());
  press(h.pause, () => G.pause(true));
  press(h.ff, () => { G.ffHeld = true; }, () => { G.ffHeld = false; });
  press(h.spot, () => Spotter.toggle());
  press(h.focus, () => G.focus());
  press(h.sZero.querySelector('.zminus'), () => { if (G.sim) G.sim.dial(-1); });
  press(h.sZero.querySelector('.zplus'), () => { if (G.sim) G.sim.dial(1); });
  // zoom slider: drag up for more magnification
  const zt = h.zoom;
  const zon = (v) => zt.classList.toggle('down', v);
  const zset = (e) => { const r = zt.querySelector('.zt').getBoundingClientRect(); G.zoomTo(clamp(1 - (e.clientY - r.top) / r.height, 0, 1)); };
  zt.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); zt.setPointerCapture(e.pointerId); zt._d = true; zon(true); zset(e); });
  zt.addEventListener('pointermove', (e) => { if (zt._d) zset(e); });
  const zr = () => { zt._d = false; zon(false); }; zt.addEventListener('pointerup', zr); zt.addEventListener('pointercancel', zr);

  window.addEventListener('keydown', (e) => {
    G.keys[e.key] = true;
    if (G.state !== 'mission') return;
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { G.pause(!G.paused); e.preventDefault(); return; }
    if (G.paused || !G.sim) return;
    if (G.cine) { if ((e.key === ' ' || e.key === 'Enter') && CB.KillCam.skip) CB.KillCam.skip(); e.preventDefault(); return; }
    if (e.key === 'Shift') { if (!e.repeat) G.sim.holdBreath(true); }
    else if (e.key === 'r' || e.key === 'R') G.sim.reload();
    else if (e.key === 'm' || e.key === 'M') { if (!e.repeat) G.markDown(); }
    else if (e.key === 'f' || e.key === 'F') G.ffHeld = true;
    else if ((e.key === 'b' || e.key === 'B') && !e.repeat) Spotter.toggle();
    else if ((e.key === 'z' || e.key === 'Z') && !e.repeat) G.focus();
    else if (e.key === ' ') { if (!e.repeat) G.fire(); e.preventDefault(); }
    else if (e.key === 'q' || e.key === 'Q' || e.key === '[') G.sim.dial(e.ctrlKey ? -4 : -1);
    else if (e.key === 'e' || e.key === 'E' || e.key === ']') G.sim.dial(e.ctrlKey ? 4 : 1);
    else if (e.key === '=' || e.key === '+') G.zoomBy(1.15);
    else if (e.key === '-' || e.key === '_') G.zoomBy(1 / 1.15);
  });
  window.addEventListener('keyup', (e) => { G.keys[e.key] = false; if (e.key === 'Shift' && G.sim && G.state === 'mission') G.sim.holdBreath(false); if (e.key === 'm' || e.key === 'M') G.markUp(); if (e.key === 'f' || e.key === 'F') G.ffHeld = false; });
  window.addEventListener('blur', () => { G.keys = {}; G.markUp(); G.ffHeld = false; if (G.state === 'mission' && !G.paused && G.sim && G.sim.state === 'play' && !Game.noAutoPause) G.pause(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'mission' && !G.paused && G.sim && G.sim.state === 'play' && !Game.noAutoPause) G.pause(true); });
};
