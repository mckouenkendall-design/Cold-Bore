// (runs inside the page: see perf.js)
window.perfState = function (m, c) {
  const G = CB.Game; let sd = 12345; Math.random = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  if (G.sim) G.stop(); G.noAutoPause = true; if (CB.UI) CB.UI.attractStop(); document.getElementById('ui').style.display = 'none';
  const M = CB.MISSION_BY_ID[m], gun = (CB.GUNS.find((g) => g.id === 'halden' && !CB.gunAllowed(M, CB.buildStats(g.id, CB.Test.cfgFor(M, g.id)))) || CB.GUNS.find((g) => !CB.gunAllowed(M, CB.buildStats(g.id, CB.Test.cfgFor(M, g.id))))).id;
  CB.Save.data.settings.killcam = false; G.start(m, { gun, cfg: CB.Test.cfgFor(M, gun), shotSeed: 1 }); G.paused = true;
  const s = G.sim, V = G.view; V.rt = 0; ['_pz', '_sunSeen', 'lens', '_lwT'].forEach((k) => { V[k] = undefined; }); V.pulseT = 0; V.thump = 0; V.low = 0; V.shadowX = V.shadowY = V.shvx = V.shvy = V.flash = V.shake = V.blackout = 0;
  const run = (t) => { while (s.t < t && s.state === 'play') s.step(1 / 120); s.ev.length = 0; }; run(6);
  const a = s.actors.find((q) => !q.hidden && !q.gone && q.role === 'target') || s.actors.find((q) => !q.hidden && !q.gone) || { x: 0, y: 0, plane: { z: s.S.refZ } }, d = a.plane.z - s.eye0.z;
  s.sh.ax = (a.x - s.eye0.x) / d * 1000; s.sh.ay = (a.y + 1.1 - s.eye0.y) / d * 1000;
  const z = /Min/.test(c) ? s.st.zoomMin : /Max/.test(c) ? s.st.zoomMax : Math.sqrt(s.st.zoomMin * s.st.zoomMax); s.sh.zoom = s.sh.zoomT = z;
  const ax0 = s.sh.ax; let n = 0;
  if (/fire/.test(c)) { s.sh.cycleT = s.sh.reloadT = 0; }
  return { G, s, V, step() {
    n++; if (/sweep/.test(c)) s.sh.ax = ax0 + Math.sin(n * 0.08) * 60 / z * 3; if (/zoom/.test(c)) s.sh.zoom = s.sh.zoomT = z * (1 + 0.25 * Math.sin(n * 0.15));
    if (/hold/.test(c)) { s.sh.holding = true; s.sh.breath = s.st.breath * 0.5; V.calm = 1; }
    if (/fire/.test(c) && n % 24 === 1) { s.sh.cycleT = s.sh.reloadT = 0; s.sh.ammo = Math.max(2, s.sh.ammo); s.state = 'play'; s.fire(); }
    s.step(1 / 120); s.step(1 / 120); const ev = s.ev.splice(0); if (/fire/.test(c)) ev.forEach((e) => { try { V.onEvent(e, s); } catch (x) { /* fine */ } });
  } };
};
// mode 0: the world alone; 1: and the picture; 2: and the display round it
window.perfRun = function (n, mode) {
  const st = perfSt, { G, s, V } = st;
  for (let i = 0; i < n; i++) { st.step(); V.updateReadout(s, 1 / 60); if (mode) V.draw(s, 1 / 60, 1 / 60); V.ctx.getImageData(0, 0, 1, 1); if (mode > 1) { G.updateHud(1 / 60); void document.body.offsetHeight; } }
};
window.perfWhere = function () {
    const st = perfSt, { s, V } = st, names = {}, sync = () => V.ctx.getImageData(0, 0, 1, 1);
    let stack = []; const wrap = (o, k, name) => { const f = o[k]; if (typeof f !== 'function') return; o[k] = function () { sync(); const t = performance.now(); stack.push(0); const v = f.apply(this, arguments); sync(); const el = performance.now() - t, kid = stack.pop(); if (stack.length) stack[stack.length - 1] += el; (names[name] = names[name] || []).push(el - kid); return v; }; undo.push(() => { o[k] = f; }); }, undo = [];
    ['drawSky', 'drawWeather', 'drawGrade', 'drawShimmer', 'keepFrame', 'drawGlassFx', 'drawSoft', 'drawHide', 'drawFlare', 'drawLensWet', 'drawRim', 'drawFrost', 'drawMark', 'drawReticleLit', 'drawEyeBox', 'drawLens', 'drawWorld', 'drawTrace', 'draw'].forEach((k) => { const own = Object.prototype.hasOwnProperty.call(V, k); wrap(V, k, k); if (!own) undo.push(() => { delete V[k]; }); });
    s.S.planes.forEach((P) => P.items.forEach((it, i) => wrap(it, 'draw', 'item ' + P.name + '#' + i + ' L' + it.layer + ' ' + String(it.draw).replace(/\s+/g, ' ').slice(0, 110))));
    s.S.objects.forEach((o) => { if (o.draw) wrap(o, 'draw', 'obj ' + o.id); });
    const n = 10; for (let i = 0; i < n; i++) { st.step(); V.draw(s, 1 / 60, 1 / 60); } undo.reverse().forEach((f) => f());
    return Object.keys(names).map((k) => [k, names[k].sort((a, b) => a - b)]).map(([k, a]) => [k, a[Math.floor(a.length * 0.3)] * a.length / n]).sort((a, b) => b[1] - a[1]).filter((x) => x[1] > 0.4).map((x) => x[1].toFixed(1) + '  ' + x[0]);
};
window.perfHud = function () { const st = perfSt, T = []; for (let i = 0; i < 20; i++) { st.step(); st.V.updateReadout(st.s, 1 / 60); const t = performance.now(); st.G.updateHud(1 / 60); void document.body.offsetHeight; T.push(performance.now() - t); } T.sort((a, b) => a - b); return T[10]; };
