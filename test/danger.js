// The marksmen who look for you (src/30b_danger.js). For every mission that has one:
//   - a shot while his lens is dark is not seen; a shot while it glints starts a search
//   - hold your fire and he loses you; fire again and he aims, hits your scope (which costs the clean
//     star), and a second hit loses the contract with the reason 'hunted'
//   - dropping him while he aims stops it
//   - it plays out identically twice, and with the shot oracle running alongside
//   - fast-forward lets go while he is on to you
// Then it takes pictures of each state in the real game: shots/danger_<w>_<state>.png
// usage: node test/danger.js [missionId,missionId] [width,width]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : null, widths = (process.argv[3] || '844,667').split(',').map(Number);
  const browser = await chromium.launch();
  const errs = []; let bad = 0;
  const ok = (c, w) => { console.log((c ? '  PASS ' : '  FAIL ') + w); if (!c) bad++; };
  const open = async (w) => { const h = w === 667 ? 375 : w === 932 ? 430 : 390, page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(); page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n'))); await page.goto('file://' + path.join(__dirname, '..', 'index.html') + '?test'); await page.waitForTimeout(400); return page; };
  const page = await open(widths[0]);
  const res = await page.evaluate((only) => {
    const out = [], dt = 1 / 120;
    CB.MISSIONS.forEach((M) => {
      if (only && only.indexOf(M.id) < 0) return;
      const gun = CB.GUNS.map((g) => g.id).find((g) => !CB.gunAllowed(M, CB.buildStats(g, CB.Test.cfgFor(M, g)))), st = CB.buildStats(gun, CB.Test.cfgFor(M, gun));
      const fresh = (orc) => { const s = new CB.Sim(M, st, 0, { flags: (M.testFlags || [{}])[0], shotSeed: 5 }); if (orc) s._o = new CB.Oracle(M, st, 0, { flags: (M.testFlags || [{}])[0], shotSeed: 5 }).attach(s); return s; };
      const run = (s, fn, max) => { const t1 = s.t + (max || 60); while (s.state === 'play' && s.t < t1 && !fn(s)) { s.step(dt); if (s._o) { s._o.last = null; s._o.catchUp(1e6); } s.ev.length = 0; } return s.state === 'play' && fn(s); };
      const eye = (s) => (s.hunters || []).find((a) => !a.dead && !a.hidden && a.hunter.mode !== 'off');
      const sky = (s) => { s.sh.ay = 400; s.sh.ammo = 5; s.sh.cycleT = 0; s.sh.reloadT = 0; const r = s.fire(); return r; };
      // everybody else is deaf, and nothing but the marksman can end it
      const alone = (s) => { const f0 = s.fail; s.noiseAll = () => {}; s.rules.time = 0; s.rules.strict = false; s.fail = function (c) { if (c === 'hunted') f0.apply(s, arguments); }; return s; };
      const play = (orc) => {
        const s = fresh(orc), r = { id: M.id, log: [] };
        alone(s); if (s._o) { const mk = s._o.mk; s._o.mk = () => alone(mk()); s._o.s = s._o.mk(); }
        if (!run(s, () => !!eye(s), 45)) return null;
        const a = eye(s), h = a.hunter;
        run(s, () => { const q = CB.lensAt(h, s.t); return !q.at && q.left > 2; }, 20); sky(s); run(s, () => false, 0.6); r.darkShot = h.mode;
        run(s, () => s.sh.chargeT <= 0 && h.mode === 'sweep' && CB.lensAt(h, s.t).at, 30); sky(s); run(s, () => false, 0.2); r.litShot = h.mode; r.t1 = s.t;
        r.lost = run(s, () => h.mode === 'sweep', h.hold + 1); r.graze0 = s.stats.grazed;
        run(s, () => CB.lensAt(h, s.t).at, 20); sky(s); run(s, () => false, 0.3); sky(s); run(s, () => false, 0.1); r.second = h.mode; r.hunted = s.hunted;
        r.hit = run(s, () => s.stats.grazed === 1, h.aim + 3); r.t2 = s.t; r.after = h.mode;
        sky(s); run(s, () => false, 0.2); r.third = h.mode; run(s, () => false, h.aim + 5);
        r.end = s.state; r.code = s.failInfo && s.failInfo.code; r.t3 = s.t; r.clean = s.result ? s.result.clean : null;
        return r;
      };
      const A = play(false); if (!A) return;
      const B = play(true);
      // dropping him while he aims
      const s = alone(fresh()); run(s, () => !!eye(s), 45); const a = eye(s), h = a.hunter; run(s, () => CB.lensAt(h, s.t).at, 20); sky(s); run(s, () => false, 0.3); sky(s); run(s, () => h.mode === 'lock', 1); s.killActor(a, 'torso', 'shot', null); run(s, () => false, 6);
      out.push({ A, B, saved: !s.stats.grazed && !s.hunted });
    });
    return out;
  }, only);
  for (const r of res) {
    const a = r.A; console.log(a.id);
    ok(a.darkShot === 'sweep', 'a shot while his lens is dark is not seen'); ok(a.litShot === 'search', 'a shot while it glints starts a search');
    ok(a.lost && !a.graze0, 'hold your fire and he loses you'); ok(a.second === 'lock' && a.hunted === 2, 'fire again and he takes aim'); ok(a.hit && a.after === 'search', 'then he hits your scope, and searches again');
    ok(a.end === 'lost' && a.code === 'hunted' && a.clean === false, 'the second hit loses the contract (' + a.code + ')'); ok(r.saved, 'dropping him while he aims stops it');
    ok(JSON.stringify(r.A) === JSON.stringify(r.B), 'the same with the shot oracle alongside');
  }
  if (!res.length) ok(false, 'no mission with a marksman');
  await page.close();
  for (const w of widths) {
    const p = await open(w), id = (only || ['c6m2'])[0];
    const step = (js) => p.evaluate(js), shot = (n) => p.screenshot({ path: path.join(__dirname, '..', 'shots', 'danger_' + w + '_' + n + '.png') });
    await step(`(() => { const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; const G = CB.Game; G.noAutoPause = true; CB.UI.attractStop(); CB.Save.data.settings.killcam = false;
      const M = CB.MISSION_BY_ID['${id}'], gun = CB.GUNS.map((g) => g.id).filter((g) => !CB.gunAllowed(M, CB.buildStats(g, CB.Test.cfgFor(M, g)))).pop(); G.start('${id}', { gun, cfg: CB.Test.cfgFor(M, gun), shotSeed: 3 }); let ts = performance.now();
      window.__go = (fn, max) => { const s = G.sim; for (let i = 0; i < (max || 30) * 60 && !fn(s); i++) { if (window.__aim) { const a = window.__aim === 'off' ? { x: -40, y: 3, plane: s.S.planes.find((q) => q.z === s.S.refZ) || s.hunters[0].plane } : s.hunters[0], d = a.plane.z - s.eye0.z; s.sh.ax = ((a.x + 3 - s.eye0.x) / d) * 1000; s.sh.ay = ((a.y + 1 - s.eye0.y) / d) * 1000; s.sh.zoom = s.sh.zoomT = window.__zoom || s.st.zoomMax * 0.7; } ts += 16.7; G.loop(ts); } };
      window.__aim = 'on'; })()`);
    await step(`__go((s) => s.hunters && s.hunters[0] && CB.lensAt(s.hunters[0].hunter, s.t).at && CB.lensAt(s.hunters[0].hunter, s.t).left < 2.4, 60)`); await p.waitForTimeout(900); await shot('1glint');
    const ff0 = await step(`CB.Game.canFF()`);
    await step(`CB.Game.sim.sh.ay = 300; CB.Game.sim.fire(); __go((s) => s.hunted === 1); let n = 0; __go(() => n++ > 90)`); await shot('2search');
    ok(ff0 && !(await step(`CB.Game.canFF()`)), w + ': fast-forward lets go while he searches');
    await step(`CB.Game.sim.sh.cycleT = 0; CB.Game.sim.fire(); __go((s) => s.hunted === 2); __go((s) => s.hunters[0].hunter.t < 1.6)`); await shot('3aim');
    await step(`window.__aim = 'off'; __go((s) => s.hunters[0].hunter.t < 0.9)`); await shot('4aim_off');
    await step(`window.__aim = 'on'; __go((s) => s.stats.grazed)`); await step(`let n = 0; __go(() => n++ > 45)`); await p.waitForTimeout(400); await shot('5hit');
    await p.close();
  }
  if (errs.length) { console.log([...new Set(errs)].join('\n')); bad++; }
  await browser.close(); process.exit(bad ? 1 : 0);
})();
