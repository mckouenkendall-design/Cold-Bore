// ---------------------------------------------------------------------------
// The story films: how a chapter opens and closes, the prologue, the ending. Each one is a few
// shots played in the game's own world: a real scene with its light and weather, stick figures
// walking their routines in it, and a camera that stands among the planes and moves, so near
// things slide past far ones. A few lines of text come up in time with what happens.
//
// A film is a list of shots (what they say and show is in 40c_films.js):
//   set    a mission id, whose scene is borrowed, or a function (H is what SCN.x returns)
//   key    shots with the same key carry on in the same world, without building it again
//   look   whose colours to wear when set is a function (a mission id in 07i_looks.js)
//   cast, vehicles   as in a mission; dress(H, f) adds things to draw
//   cam    { z, a: [x, y, h, d], b: [x, y, h, d], up }  the camera at the start and end of the shot:
//          x, y the middle of the picture on the plane at z (metres), h how many metres of that
//          plane the screen is high, d how far away the camera stands (less is a stronger
//          sideways slide between near and far), up how far above the middle the eye is,
//          off how far right of the middle of the screen x lies, as a share of its width
//   go(sim, H, f)    called as the shot starts
//   lines  the words, one or two short sentences each; h a title, k a line over it, who a face
//   side   'r' puts the words on the right;  min  the shortest the shot may be, in seconds
//   over(ctx, W, H, t, sim, V)   drawn over the picture, on the screen
// How long a shot lasts is worked out from its words, so nobody is ever rushed or kept waiting.
// ---------------------------------------------------------------------------
const CINE_WORD = 0.27, CINE_GAP = 0.75; // seconds to read a word, and to take a line in
const cineWords = (s) => String(s).split(/\s+/).length;
// When each line of a shot comes up, and when the shot is over.
function cineTimes(shot) {
  let t = shot.h ? 1.0 : 0.45; const at = [];
  (shot.lines || []).forEach((l) => { at.push(t); t += CINE_GAP + cineWords(l) * CINE_WORD; });
  return { at, end: Math.max(shot.min || 0, t + 0.35) };
}

// Build the world of a shot: a mission with nobody to shoot and nothing to lose.
function cineWorld(shot) {
  const f = Save.data.flags || {}, base = typeof shot.set === 'string' ? MISSION_BY_ID[shot.set] : null;
  const setup = base ? base.setup : function (k, fl) { const prev = LK.id; LK.id = shot.look || null; try { return shot.set(fl); } finally { LK.id = prev; } };
  const M = {
    id: 'cine', range: 0, setup(k, fl) { const H = setup.call(this, k, fl); if (shot.dress) shot.dress(H, fl); return H; },
    cast: shot.cast || (() => []), vehicles: shot.vehicles, triggers: () => [], wind: shot.wind || { v: 2, gust: 1 },
    rules: { kill: [], destroy: [], protect: [], until: 'never', civFail: false }, vantages: [{ name: '', eye: [0, 20, 0] }], tick: shot.tick,
  };
  const sim = new Sim(M, buildStats('halden'), 0, { flags: f, shotSeed: 1 });
  sim.S.objects.forEach((o) => { if (o.kind === 'duck') o.gone = true; }); // the films never give away a hidden duck
  for (let i = 0; i < Math.round((shot.pre || 0.4) * 30); i++) sim.step(1 / 30);
  return sim;
}
// Where the camera is, k of the way through a shot.
function cineCam(shot, sim, W, H, k, t) {
  const c = typeof shot.cam === 'function' ? shot.cam(sim.A, sim) : shot.cam, e = c.ease === 'in' ? k * k : smooth(k), q = [0, 1, 2, 3].map((i) => lerp(c.a[i], (c.b || c.a)[i], e));
  const z = typeof c.z === 'number' ? c.z : (c.z || sim.A.PS).z, up = c.up === undefined ? 1.2 : c.up, still = UI.calm();
  const x = q[0] + (still ? 0 : 0.012 * q[2] * vnoise(t * 0.35, 3)), y = q[1] + (still ? 0 : 0.008 * q[2] * vnoise(t * 0.3, 9));
  // the words stand at the left, so the people stand to the right of the middle
  const off = c.off === undefined ? (shot.h ? 0.15 : shot.who ? 0.12 : 0.07) : c.off, ox = off * W * (q[2] / H);
  const d = q[3], ppm = ((H / q[2]) * d) / 1000, ey = y + up;
  return { cx: W / 2, cy: H / 2, hw: W / 2, hh: H / 2, ex: x - ox, ey, ez: z - d, ax: 0, ay: ((y - ey) / d) * 1000, ppm };
}

// Play a film. done() is called when it ends or is skipped.
//   o: { wait: true } hold on the last shot until it is tapped
UI.film = function (shots, done, o) {
  o = o || {};
  const old = UI._film; if (old) old.over = true;
  const F = UI._film = { over: false }, still = UI.calm();
  let i = -1, sim = null, key = null, T = null, t = 0, V = null, shot = null, last = false, H = null, slow = 0, n = 0;
  UI.render(`<div class="scr story cine film" data-a="next" data-quiet="1">
    <canvas class="cn-pic"></canvas><div class="cn-shade"></div>
    <div class="cn-lb"></div><div class="cn-lb bot"></div>
    <div class="st-in"></div>
    <div class="cn-bar" aria-hidden="true">${shots.length > 1 ? shots.map(() => '<i><b></b></i>').join('') : ''}</div>
    <span class="cn-tap">Tap to continue</span>
    <button class="st-skip" data-a="skip" data-snd="back">Skip</button></div>`, {
    next() {
      if (F.over) return;
      const l = T.at.length ? T.at[T.at.length - 1] : 0;
      if (t < l) { t = l; words(); return; } // the first tap brings up the rest of the words, the next moves on
      Sfx.ui('page'); step();
    },
    skip() { finish(); },
  }, 'is-story');
  const root = UI.root.querySelector('.film'), cv = root.querySelector('.cn-pic'), box = root.querySelector('.st-in'), bars = root.querySelectorAll('.cn-bar b');
  const finish = () => { if (F.over) return; F.over = true; UI._film = null; sim = null; if (V) { V.cv.width = V.cv.height = 1; V = null; } UI.storyLeave = null; done(); };
  const words = () => { const ls = box.querySelectorAll('.cl'); for (let j = 0; j < ls.length; j++) if (t >= T.at[j]) ls[j].classList.add('on'); };
  const step = () => {
    i++; if (i >= shots.length) { finish(); return; }
    shot = shots[i]; T = cineTimes(shot); t = 0; last = i === shots.length - 1;
    for (let j = 0; j < bars.length; j++) bars[j].style.transform = 'scaleX(' + (j < i ? 1 : 0) + ')';
    const who = shot.who;
    box.className = 'st-in' + (shot.side === 'r' ? ' right' : '') + (shot.h ? ' titled' : '') + (who ? ' faced' : '');
    box.innerHTML = (who ? `<canvas class="st-face" data-portrait="${who}" data-mood="${shot.mood || 'calm'}" data-live="1"></canvas>` : '') + '<div class="st-txt">' + (shot.k ? '<p class="st-k">' + esc(shot.k) + '</p>' : '') + (shot.h ? '<h2>' + esc(shot.h) + '</h2>' : '') +
      (shot.lines || []).map((l) => '<p class="st-p cl">' + esc(l) + '</p>').join('') + '</div>';
    if (still) box.querySelectorAll('.cl').forEach((p) => p.classList.add('on'));
    root.classList.remove('waiting'); box.classList.remove('in'); void box.offsetWidth; box.classList.add('in');
    // words too long for a small screen step down a size rather than run off it
    const tx = box.querySelector('.st-txt'); for (let fs = 0; fs < 7 && box.scrollHeight > box.clientHeight + 1; fs++) tx.style.setProperty('--fs', 20 - fs + 'px');
    UI.paintIn(box);
    F.fresh = !(shot.key && shot.key === key);
    if (F.fresh) { sim = null; key = shot.key || null; }
  };
  const draw = (dt) => {
    const w = root.clientWidth, h = root.clientHeight; if (!w || !h) return;
    if (!sim) { // built while the screen is black between shots
      try { sim = cineWorld(shot); H = sim.A; } catch (e) { sim = null; if (CB.cineErr) CB.cineErr(e, shot); shot = Object.assign({}, shot, { set: 'c1m1', cast: null, dress: null, go: null, over: null, tick: null, cam: { z: 155, a: [0, 8, 20, 80] } }); sim = cineWorld(shot); H = sim.A; }
      if (!V) { V = new View(cv); V.gore = false; }
      dt = 0; F.fresh = true;
    }
    if (F.fresh !== null) { F.fresh = null; if (shot.go) shot.go(sim, H, Save.data.flags || {}); }
    const dpr = Math.min(slow > 1 ? 1 : slow ? 1.5 : 2, window.devicePixelRatio || 1);
    if (V.W !== w || V.H !== h || V.dpr !== dpr) V.layout(w, h, dpr, 'plain');
    const c = V.ctx, k = clamp(t / T.end, 0, 1); V.rt += dt; V.flash *= Math.exp(-dt * 7);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    const cam = cineCam(shot, sim, w, h, still ? 0.6 : k, V.rt);
    c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); V.drawWorld(sim, cam, dt, dt, { near: 6 }); c.restore();
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (V.flash > 0.02) { c.fillStyle = 'rgba(255,240,214,' + V.flash.toFixed(3) + ')'; c.fillRect(0, 0, w, h); }
    if (shot.over) { c.save(); shot.over(c, w, h, t, sim, V); c.restore(); }
    // in from black, and out to it when the next shot is somewhere else
    const nx = shots[i + 1], cut = nx && nx.key && nx.key === key, a = Math.max(t < 0.5 && !(shot.key && i && shots[i - 1].key === shot.key) ? 1 - t / 0.5 : 0, !cut && !(last && o.wait) ? clamp((t - T.end + 0.4) / 0.4, 0, 1) : 0);
    if (a > 0) { c.fillStyle = 'rgba(0,0,0,' + a.toFixed(3) + ')'; c.fillRect(0, 0, w, h); }
  };
  step();
  UI.anim((dt) => {
    if (F.over || !root.isConnected) { F.over = true; return false; }
    // a phone that cannot keep up gets a slightly softer picture, not a slow one
    if (dt > 0.026) n++; else if (n > 0) n -= 0.5; if (n > 14 && slow < 2) { slow++; n = -20; }
    dt = Math.min(dt, 0.05);
    if (sim) { sim.step(dt); sim.ev.length = 0; }
    t += dt; words();
    try { draw(dt); } catch (e) { if (CB.cineErr) CB.cineErr(e, shot); }
    if (bars[i]) bars[i].style.transform = 'scaleX(' + clamp(t / T.end, 0, 1).toFixed(3) + ')';
    if (t >= T.end) { if (last && o.wait) root.classList.add('waiting'); else { step(); if (F.over) return false; } }
    return true;
  });
};
CB.cineTimes = cineTimes;

// ---- the decisions -------------------------------------------------------------------------------
// After a contract that turned on a choice, before the results: whose life it was, large, and the
// choice in plain words. Their face changes with it. Then what it will mean. Nothing else on screen.
UI.decided = function (M, res, done) {
  const D = DECISION_BY_M[M.id], yes = !!Save.data.flags[D.flag], ways = Object.keys(D.ways).length, seen = Object.keys((Save.data.outcomes || {})[M.id] || {}).length, still = UI.calm();
  let t = 0, over = false, n = 0;
  const at = still ? [0, 0, 0] : [1.5, 3.4, 5.2], end = 14;
  UI.render(`<div class="scr story cine decided ${yes ? 'lived' : 'died'}" data-a="next" data-quiet="1">
    <div class="dd-glow"></div><canvas class="dd-face" data-portrait="${D.who}" data-mood="${still ? (yes ? 'calm' : 'gone') : 'alarm'}"></canvas>
    <div class="dd-t"><p class="dd-q">${esc(D.q)}</p><h2 class="dd-s">${esc(D.ways[res.outcome.id] || (yes ? D.yes : D.no))}.</h2><p class="dd-s dd-l">${esc(D.later[yes ? 'yes' : 'no'])}</p><p class="dd-s dd-w">You have seen ${seen || 1} of the ${ways} ways this can go.</p></div>
    <span class="cn-tap">Tap to continue</span></div>`, {
    next() { if (over) return; if (n < 3) { t = at[2]; show(); return; } over = true; done(); },
  }, 'is-story');
  const root = UI.root.querySelector('.decided'), face = root.querySelector('.dd-face'), S = root.querySelectorAll('.dd-s');
  const show = () => { while (n < 3 && t >= at[n]) { S[n].classList.add('on'); if (n === 0) { face.dataset.mood = yes ? (D.flag === 'arrestedAurel' ? 'grim' : 'calm') : 'gone'; root.classList.add('done'); if (!still) Sfx.ui('page'); } n++; if (n === 3) root.classList.add('waiting'); } };
  UI.anim((dt) => { if (over || !root.isConnected) return false; t += Math.min(dt, 0.05); show(); if (t > end) { over = true; done(); return false; } return true; });
};
// While a choice is being made in the scope the edges of the picture close in. Called every frame by
// the display (Game.updateHud); looks only a few times a second.
CB.choiceEdge = function (G) {
  const sim = G.sim, D = sim && DECISION_BY_M[sim.M.id]; let e = G._choice;
  if (!D) { if (e) e.classList.remove('on'); return; }
  if (!e || !e.isConnected) { e = G._choice = document.createElement('div'); e.className = 'h-choice'; const h = document.getElementById('hud'); h.insertBefore(e, h.firstChild); }
  if (sim._chT !== undefined && Math.abs(sim.t - sim._chT) < 0.2) return; sim._chT = sim.t;
  let on = false; try { on = !sim.winAt && !sim.failInfo && !G.cine && !!D.when(sim); } catch (x) { on = false; }
  e.classList.toggle('on', on);
};
