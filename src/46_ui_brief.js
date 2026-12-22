// ---------------------------------------------------------------------------
// The briefing. The left half is the place itself, through a scope, with the target marked: the
// distance, wind, light and guards in one line under it, then your rifle and the button. On the
// right, the job in a sentence, then the target: a close-up of whoever you are looking for, drawn by the
// same code that draws them in the mission (03_figures.js), with what to look for as short
// points; then the handler's message cut into short lines, the rest a tap away.
// ---------------------------------------------------------------------------

// A copy of the mission, run on until the first target is in view, for the photos and counts.
// Kept for the mission and position being looked at; a copy is a nicety and never changes the run.
UI.briefSims = {};
UI.briefSim = function (M, v) {
  const key = M.id + '/' + (v || 0) + '/' + JSON.stringify(Save.data.flags || {});
  if (UI.briefSims[key]) return UI.briefSims[key];
  let out = null;
  try {
    const sim = new Sim(M, buildStats('halden'), v || 0, { flags: Save.data.flags, shotSeed: 1 });
    sim.S.objects.forEach((o) => { if (o.kind === 'duck') o.alive = false; });
    // whoever the contract is about: the people to kill, or failing that the people marked as targets
    let ids = (sim.rules.kill || []).slice();
    if (!ids.length) ids = sim.actors.filter((a) => a.role === 'target').map((a) => a.id);
    const b = sim.S.bounds;
    const look = () => ids.map((id) => sim.byId[id]).filter((a) => a && !a.dead && !a.gone && !a.hidden && a.plane && a.x > b.x0 + 2 && a.x < b.x1 - 2);
    for (let i = 0; i < 24; i++) sim.step(1 / 15);
    let seen = look();
    for (let i = 0; i < 420 && !seen.length && sim.state === 'play'; i++) { sim.step(1 / 15); if (i % 3 === 0) seen = look(); }
    const all = ids.map((id) => sim.byId[id]).filter((a) => a && a.plane);
    // something to wreck rather than someone
    const objs = (sim.rules.destroy || []).map((id) => sim.S.objects.find((o) => o.id === id)).filter((o) => o && o.plane);
    out = { sim, targets: seen.length ? seen : all, objs, ids, guards: sim.actors.filter((a) => a.role === 'guard').length, light: timeLabel(sim.S), dist: Math.round(sim.S.refZ - sim.eye0.z) };
  } catch (e) { out = null; }
  UI.briefSims = {}; UI.briefSims[key] = out; // one at a time: a whole mission is not small
  return out;
};

// The copied mission seen through a scope at a point (pt: x, y, z, and h, w of the thing there),
// span metres across. Draws into x (w x h) and returns where the thing ended up in the picture.
function briefScope(x, w, h, B, pt, span, lift) { // lift: how far above the middle to put it, as a share of the height
  const sim = B.sim, off = document.createElement('canvas'), V = new View(off), dpr = Math.min(2, window.devicePixelRatio || 1);
  V.layout(w, h, dpr, 'plain');
  const e = sim.eye(), dz = Math.max(1, pt.z - e.z);
  sim.sh.ax = ((pt.x - e.x) / dz) * 1000; sim.sh.ay = ((pt.y + pt.h * 0.5 - e.y) / dz) * 1000;
  sim.sh.zoom = sim.sh.zoomT = clamp((FOV_AT_1X / (((span / dz) * 1000) * 0.5)) * ((V.R * 2) / w), 1.2, 30);
  sim.sh.ay -= ((lift || 0) * h) / V.ppm(sim.sh.zoom);
  sim.sh.swx = sim.sh.swy = 0;
  V.draw(sim, 0.016, 0);
  x.drawImage(off, 0, 0, off.width, off.height, 0, 0, w, h);
  const top = V.project(sim, pt.x, pt.y + pt.h, pt.z), bot = V.project(sim, pt.x, pt.y, pt.z);
  return { x: top[0], y0: top[1], y1: bot[1], hw: Math.max(10, pt.w * 0.5 * top[2]) };
}
// Four corners in red pencil round the target.
function briefBox(x, box) {
  if (!box) return;
  const bw = box.hw * 2 + 10, bh = Math.max(24, box.y1 - box.y0) + 8, a = box.x - bw / 2, b = box.y0 - 4, L = Math.min(9, bw * 0.3);
  x.strokeStyle = '#ff5240'; x.lineWidth = 2.2; x.lineCap = 'round'; x.beginPath();
  [[a, b, 1, 1], [a + bw, b, -1, 1], [a, b + bh, 1, -1], [a + bw, b + bh, -1, -1]].forEach((c) => { x.moveTo(c[0], c[1] + c[3] * L); x.lineTo(c[0], c[1]); x.lineTo(c[0] + c[2] * L, c[1]); });
  x.stroke();
}

// The close-up for the target card: the person, big, against a dark backdrop lit from one side,
// like a photo clipped into a file. Several targets stand side by side.
UI.paintTarget = function (cv, M, v) {
  const c = UI.fitCanvas(cv); if (!c) return;
  const x = c.x, w = c.w, h = c.h, B = UI.briefSim(M, v);
  const bg = x.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#8b98a8'); bg.addColorStop(1, '#4a5562'); x.fillStyle = bg; x.fillRect(0, 0, w, h);
  const gl = x.createRadialGradient(w * 0.62, h * 0.3, 2, w * 0.62, h * 0.3, h * 0.9); gl.addColorStop(0, 'rgba(255,236,200,0.32)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gl; x.fillRect(0, 0, w, h);
  // a copy of each, standing still and facing right, the way a file photo would have them
  const T = B ? B.targets.slice(0, 3).map((A) => Object.assign(Object.create(Object.getPrototypeOf(A)), A, { inVeh: null, hidden: false, gone: false, dead: false, anim: 'stand', animCur: 'stand', animFrom: null, faceS: undefined, face: 1, seat: undefined, y: A.inVeh ? 0 : A.y })) : [];
  if (T.length) {
    const k = (h * (T.length > 1 ? 0.98 : 1.16)) / 2.05, step = Math.min(w / T.length, k * 0.8);
    T.forEach((A, i) => {
      x.save(); x.translate(w / 2 + (i - (T.length - 1) / 2) * step, h * 0.07 + k * 1.98); x.scale(k, -k); x.translate(-A.x, -A.y);
      try { drawFigure(x, A, { px: 1 / k, t: B.sim.t, ink: '#13161b', light: 1, rim: 'rgba(255,240,215,0.55)', wind: 0 }); } catch (e) { /* drawn without */ }
      x.restore();
    });
  } else if (B && B.objs.length) { // something to wreck rather than someone: a close look at it through the scope
    const o = B.objs[0], r = o.r || 0.5, pt = { x: o.x, y: o.y - r, z: o.plane.z, h: r * 2, w: r * 2 + 0.3 };
    try { const box = briefScope(x, w, h, B, pt, Math.max(4, r * 7)); briefBox(x, box); } catch (e) { /* plain */ }
  } else { // nobody and nothing to show: a question mark
    x.fillStyle = 'rgba(255,255,255,0.08)'; x.font = '800 ' + Math.round(h * 0.5) + 'px ' + GR_HEAD; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', w / 2, h * 0.5);
  }
  // a little grain
  const R = makeRng(5); x.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 260; i++) x.fillRect(R.f() * w, R.f() * h, 1, 1);
};

// The intel photo: the target's stretch of the scene through a scope, with a red box on the target.
UI.paintIntel = function (cv, M, v) {
  const c = UI.fitCanvas(cv); if (!c) return;
  const x = c.x, w = c.w, h = c.h, B = UI.briefSim(M, v);
  if (!B) { const s = UI.sceneShot(M, v, w, h); if (s) x.drawImage(s.cv, 0, 0, w, h); return; }
  const A = B.targets.find((a) => !a.inVeh && !a.hidden && !a.gone) || B.targets[0], o = B.objs[0];
  let box = null;
  try {
    const e = B.sim.eye();
    let pt = null, span = 34;
    if (A && A.plane) { pt = { x: A.x, y: A.y - 0.1, z: A.plane.z, h: 2.1, w: 1.1 }; span = clamp((A.plane.z - e.z) * 0.11, 18, 70); }
    else if (o) { const r = o.r || 0.5; pt = { x: o.x, y: o.y - r, z: o.plane.z, h: r * 2, w: r * 2 + 0.4 }; span = clamp((o.plane.z - e.z) * 0.1, 14, 60); }
    else pt = { x: (B.sim.S.bounds.x0 + B.sim.S.bounds.x1) / 2, y: 0, z: B.sim.S.refZ, h: 2, w: 1 };
    box = briefScope(x, w, h, B, pt, span, 0.13);
    if (!A && !o) box = null;
  } catch (e) { const s = UI.sceneShot(M, v, w, h); if (s) x.drawImage(s.cv, 0, 0, w, h); }
  if (box) box.y1 = Math.min(box.y0 + (box.y1 - box.y0) * (A ? 0.6 : 1), h * 0.52); // head and chest: the rest is often behind a sill
  briefBox(x, box);
};

// Who to look for, from the intel: lines written "Name: details" become a target each, the details
// cut at commas into short points. Anything else stays in the list of what we know.
function briefTargets(M, intel) {
  const out = [], rest = [];
  intel.forEach((line) => {
    const m = /^([A-Z][A-Za-z']*(?: [A-Za-z']+)?):\s+(.+)$/.exec(line);
    // (a name, not a place: "Tannery roof: close, but..." is about where to shoot from)
    if (m && out.length < 3 && m[2].length < 130 && !/\b(fit|note|tip|range|wind|seconds?|minutes?|first|then)\b/i.test(m[1]) && !/\b(roof|tower|peak|ridge|window|gate|pier|deck|road|position|bank|box)$/i.test(m[1]) && !/^Pip$/.test(m[1])) {
      const pts = m[2].replace(/\.$/, '').split(/,\s+|\.\s+/).map((s) => s.trim()).filter(Boolean).map((s) => s.charAt(0).toUpperCase() + s.slice(1));
      out.push({ name: m[1] === 'Target' ? '' : m[1], pts: pts.slice(0, 6) });
    } else rest.push(line);
  });
  if (!out.length && intel.length && intel[0].length < 110 && !/^(Fit|Range|Pip)/.test(intel[0])) { // a first line that only describes him
    const pts = intel[0].replace(/\.$/, '').split(/,\s+|\.\s+/).map((s) => s.trim()).filter(Boolean).map((s) => s.charAt(0).toUpperCase() + s.slice(1));
    if (pts.length >= 2 && pts.every((p) => p.length < 50)) { out.push({ name: '', pts }); rest.shift(); }
  }
  return { targets: out, rest: rest.length ? rest : out.length ? [] : intel };
}
// The handler's message as short lines: the first two shown, the rest behind a tap.
function briefLines(text) { return String(text || '').match(/[^.!?]+[.!?]+["']?\s*|[^.!?]+$/g) || [String(text || '')]; }

UI.brief = function (M, keep) {
  const d = Save.data, flags = d.flags, rec = d.missions[M.id] || { stars: 0 };
  if (!keep) UI.pick = { v: 0 };
  const P = UI.pick, V = M.vantages || [{ name: 'Position', desc: '' }];
  const gunId = d.equipped, cfg = gunCfg(gunId), st = buildStats(gunId, cfg), why = gunAllowed(M, st), g = GUN_BY_ID[gunId];
  const intel = missionText(M, 'intel') || [], who = speakerOf(M), pkey = CB.portraitKey(who);
  const wind = M.wind || { v: 0 }, aw = Math.abs(wind.v || 0) * (V[P.v].windMul === undefined ? 1 : V[P.v].windMul);
  const par = (typeof M.par === 'function' ? M.par(flags) : M.par) || 1;
  const choice = M.outcomes && M.outcomes.some((o) => o.set);
  const T = briefTargets(M, intel), lines = briefLines(missionText(M, 'brief'));
  const objective = missionText(M, 'objective');
  // the facts that need the copy of the mission (distance, light, guards) fill in with the photos
  const factsFor = (B) => {
    const guards = B ? B.guards : null, dist = B ? B.dist : M.range, f = (v, l, c) => `<span class="${c || ''}"><b>${v}</b><i>${l}</i></span>`;
    return f(fmtCr(dist) + ' m', 'away') + f(aw < 0.3 ? 'Calm' : ((wind.v || 0) > 0 ? '&rarr; ' : '&larr; ') + fmt(aw, 1), aw < 0.3 ? 'no wind' : 'm/s wind') + f(B ? esc(B.light.split(',')[0]) : '&nbsp;', 'light') + f(guards === null ? '&nbsp;' : guards ? String(guards) : 'None', guards === 1 ? 'guard' : 'guards');
  };
  const tcard = `<p class="tc-obj">${esc(objective)}</p>
    <div class="tcard"><canvas class="tc-fig"></canvas><div class="tc-b">${T.targets.map((t) => `<div class="tc-who">${t.name ? '<b>' + esc(t.name) + '</b>' : '<b>Look for</b>'}<ul>${t.pts.map((p) => '<li>' + esc(p) + '</li>').join('')}</ul></div>`).join('')}
    ${choice ? '<p class="choice">You have a decision to make here. It changes what comes later.</p>' : ''}</div></div>`;
  const echo = CB.storyEcho && CB.storyEcho(M), echoHtml = echo ? `<div class="b-echo"><canvas data-portrait="${echo.who}"></canvas><p>${esc(echo.text)}</p></div>` : '';
  const say = `<div class="say brief-say">${pkey ? `<canvas class="sp-face" data-portrait="${pkey}"></canvas>` : ''}<div class="sp-t"><b>${esc(who)}</b>${lines.slice(0, 2).map((l) => '<p>' + esc(l.trim()) + '</p>').join('')}${lines.length > 2 ? `<details><summary>The rest of the message</summary>${lines.slice(2).map((l) => '<p>' + esc(l.trim()) + '</p>').join('')}</details>` : ''}</div></div>`;
  UI.render(`<div class="scr brief">
    <div class="split">
      <div class="side">
        <canvas class="ip-pic"></canvas><div class="ip-shade"></div>
        <div class="bar"><button class="ib" data-a="back" data-snd="back" aria-label="Back">${ICON.back}</button><div class="bar-t"><h2>${esc(M.title)}</h2>${UI.isDaily && UI.isDaily(M) ? '<p>Double fee today</p>' : ''}</div></div>
        <div class="bfacts">${factsFor(null)}</div>
        <button class="gcard ${why ? 'bad' : ''}" data-a="gun"><span class="gc-pic"><canvas data-gun="${gunId}"></canvas></span><span class="gc-t"><b>${esc(g.name)}</b><i>${why ? esc(why) : esc(st.scope.name)}</i></span><span class="chg">Change</span></button>
        <div class="cta"><button class="btn ghost howbtn" data-a="showhow">Show me how</button><button class="btn pri ${why ? 'off' : ''}" data-a="go" data-snd="go">${why ? 'Wrong rifle' : 'Take the shot'}</button></div>
      </div>
      <div class="main scroll">
        ${tcard}
        ${echoHtml}
        ${say}
        ${!why && !st.quiet ? '<p class="note loud"><b>Your rifle is loud.</b> Everyone in earshot hears it unless something louder covers the shot.</p>' : ''}
        ${V.length > 1 ? `<div class="vant"><h4>Where to set up</h4><div class="vgrid">${V.map((v, i) => `<button class="vcard ${i === P.v ? 'on' : ''}" data-a="vant" data-i="${i}"><b>${esc(v.name)}</b>${v.tag ? '<em>' + esc(v.tag) + '</em>' : ''}<span>${esc(v.desc || '')}</span></button>`).join('')}</div></div>` : `<div class="vant one"><h4>Your position</h4><p>${esc(V[0].name)}. ${esc(V[0].desc || '')}</p></div>`}
        ${T.rest.length ? `<div class="intel"><h4>What else we know</h4><ul>${T.rest.map((t) => '<li>' + esc(t) + '</li>').join('')}</ul></div>` : ''}
        <div class="goals"><h4>${rec.stars ? 'You have ' + rec.stars + ' of 3 stars' : 'Three stars'}</h4>
          <div class="goal"><i>${ICON.star}</i><span>Finish the contract</span></div>
          <div class="goal"><i>${ICON.star}</i><span>No alarm, and nobody sees it happen</span></div>
          <div class="goal"><i>${ICON.star}</i><span>${par === 1 ? 'One shot' : 'No more than ' + par + ' shots'}</span></div>
          <div class="goal ch ${rec.ch ? 'got' : ''}"><i>${ICON.medal}</i><span>Challenge: ${esc(M.challenge.text)}</span></div>
          <div class="goal ch ${d.ducks[M.id] ? 'got' : ''}"><i>${ICON.duck}</i><span>A rubber duck is hidden somewhere in the scene</span></div>
          <p class="bpay">Pays <b>${fmtCr(M.reward.cr)}</b> credits and <b>${M.reward.xp}</b> xp the first time, more for stars and the challenge.${UI.dailyPay ? UI.dailyPay(M) : ''}</p>
        </div>
      </div>
    </div>
  </div>`, {
    back() { UI.hub(); },
    vant(ds) { P.v = +ds.i; UI.keepScroll(); UI.brief(M, true); },
    gun() { UI.gunPicker(M); },
    go() { UI.launch(M.id, { vantage: P.v }); },
    showhow() { UI.showHow(M); },
  }, 'is-brief');
  // the photos are drawn a moment after the page is up, so opening a briefing never waits on them
  const root = UI.root.querySelector('.brief'), paint = () => {
    if (!root.isConnected) return;
    const B = UI.briefSim(M, P.v), row = root.querySelector('.bfacts'); if (row) row.innerHTML = factsFor(B);
    UI.paintIntel(root.querySelector('.ip-pic'), M, P.v); UI.paintTarget(root.querySelector('.tc-fig'), M, P.v);
  };
  if (UI.briefSims[M.id + '/' + (P.v || 0) + '/' + JSON.stringify(Save.data.flags || {})]) paint(); else setTimeout(paint, 30);
};
