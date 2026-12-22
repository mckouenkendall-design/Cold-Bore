// Overwatch, played by a machine. It plays 200 seeded jobs through the real simulation (every place,
// every kind of job, from the first to the hardest) and proves each one can be done, by somebody who
// needs time to react: the bot does nothing for the first 1.5 s after a call comes in (0.9 s after a
// gunman draws), then waits for a clear line and fires once at the chest. It also checks:
//   - the same seed gives the same place, jobs, people and wind, and exactly the same run
//   - nobody else in a line-up fits the description, and no passer-by does either
//   - doing nothing ends the run after three mistakes, and shooting a bystander is a mistake
//   - the daily contract is the same for everyone on a date and different the next day
//
// usage: node test/overwatch.js [jobs per run] [rifles]     (default 20 jobs, 10 runs, fenwick; then a
//        short run with four awkward rifles)
const { chromium } = require('playwright');
const path = require('path');
const BOT = function () {
  const Sim = CB.Sim, O = CB.Overwatch;
  // will a round fired now at (x, y, z), moving at vx, meet somebody or a car first?
  const blocked = (sim, id, pt, tof) => {
    const e = sim.eye(), at = (z) => { const k = (z - e.z) / (pt.z - e.z); return { x: e.x + (pt.x + pt.vx * tof - e.x) * k, y: e.y + (pt.y - e.y) * k }; };
    return sim.actors.some((a) => { if (a.id === id || a.dead || a.gone || a.hidden || a.inVeh || !a.plane || a.plane.z > pt.z + 0.01 || (a.behind !== (sim.byId[id] ? sim.byId[id].behind : false) && a.plane.z === pt.z)) return false; const q = at(a.plane.z), ax = a.x + (a.goal !== null ? a.vx : 0) * tof; return Math.abs(ax - q.x) < 0.62 && q.y < a.y + 2.1; })
      || sim.vehicles.some((v) => { if (v.gone || v.id === id || !v.plane || v.plane.z >= pt.z) return false; const q = at(v.plane.z); return Math.abs(v.x + v.v * v.dir * tof - q.x) < v.def.len / 2 + 0.25 && q.y < v.y + v.def.h + 0.05; });
  };
  window.owPlay = function (seed, gun, o) {
    o = o || {};
    const st = CB.buildStats(gun), M = O.mission({ seed, arena: o.arena, lives: o.lives || 9999, daily: o.daily }), sim = new Sim(M, st, 0, { flags: {}, shotSeed: 1 }), W = sim.ow;
    sim.setZoom(st.zoomMax); sim.sh.zoom = st.zoomMax;
    const sig = [], people = [];
    let last = null, quiet = 0, maxGap = 0, gap = 0, maxActors = 0, w0 = null, charging = false;
    const lim = (o.jobs || 20) * 45;
    while (sim.state === 'play' && sim.t < lim && W.log.length < (o.jobs || 20)) {
      const J = W.job;
      if (J !== last) { if (J) { sig.push(J.kind + '|' + J.text + '|' + J.time.toFixed(2) + '|' + sim.windBase.toFixed(2)); w0 = sim.t; maxGap = Math.max(maxGap, gap);
        // does anybody else fit?
        const T = J.cast.find((c) => c.part === 't'); if (T && J.kind !== 'drop') sim.actors.forEach((a) => { if (a.id !== J.who.t && !a.gone && !a.dead && a.look && a.look.hat === T.look.hat && a.look.hatCol === T.look.hatCol && a.look.coat === T.look.coat && (J.kind !== 'find' || a.look.bag === T.look.bag)) people.push(J.k + ':' + a.id); }); }
        last = J; gap = 0; charging = false; }
      if (!J) gap += 1 / 60;
      maxActors = Math.max(maxActors, sim.actors.length);
      if (J && !o.idle) {
        const wait = J.kind === 'protect' ? (J.drawAt ? sim.t - J.drawAt > (o.draw || 0.9) : false) : sim.t - w0 > (o.react || 1.5);
        let pt = null, id = J.who.t;
        if (o.civ) { const a = sim.actors.find((q) => q.owAmb && !q.inVeh && !q.dead && !q.gone && Math.abs(q.x) < 30); if (a) { id = a.id; const p = sim.partPoint(a, 'torso'); pt = { x: p.x, y: p.y, z: p.z, vx: a.goal !== null ? a.vx : 0 }; } }
        else if (J.kind === 'car') { const v = sim.byId[J.car]; if (v && !v.gone && Math.abs(v.x) < 34) { id = v.id; pt = { x: v.x + v.dir * 0.31 * v.def.len, y: v.def.wheel, z: v.plane.z, vx: v.v * v.dir }; } }
        else { const a = sim.byId[id]; if (a && !a.dead && !a.gone && !a.hidden) { const p = sim.partPoint(a, 'torso'); pt = { x: p.x, y: p.y, z: p.z, vx: a.goal !== null ? a.vx : 0 }; if (a.room) { const op = a.plane.openings.find((q) => q.room === a.room); if (!op || p.x < op.x + 0.15 || p.x > op.x + op.w - 0.15 || p.y < op.y || p.y > op.y + op.h || a.goal !== null) pt = null; } } }
        if (pt) {
          const extra = st.action === 'charge' ? (charging ? Math.max(0, sim.sh.chargeT) : 0.85) : 0;
          const sol = sim.aimFor(pt.x, pt.y, pt.z, { vx: pt.vx, extra }), sh = sim.sh;
          sh.ax = sol.ax - (sh.swx + sh.recx + sh.offx); sh.ay = sol.ay - (sh.swy + sh.recy + sh.offy);
          const inLim = sh.ax > sim.lim.x0 - 2 && sh.ax < sim.lim.x1 + 2, busy = sim.bullets.some((b) => b.alive);
          if (wait && inLim && !busy && !charging && sim.canFire() && Math.abs(sh.recy) < 0.05 && !blocked(sim, id, pt, sol.tof + extra)) { sim.fire(); if (st.action === 'charge') charging = true; }
          if (charging && sh.chargeT <= 0) charging = false;
        }
      }
      sim.step(1 / 60); sim.ev.length = 0;
    }
    let h = 2166136261; const S = JSON.stringify([sig, W.log, sim.kills.map((k) => [k.id, k.t.toFixed(3)]), W.score]); for (let i = 0; i < S.length; i++) { h ^= S.charCodeAt(i); h = Math.imul(h, 16777619); }
    return { seed, arena: W.A.id, gun, log: W.log, sig, score: W.score, mult: W.maxMult, t: +sim.t.toFixed(1), over: W.over, won: W.won, state: sim.state, mistakes: W.mistakes, same: people, maxGap: +maxGap.toFixed(1), maxActors, hash: (h >>> 0).toString(16), n: W.n };
  };
};
(async () => {
  const [jobs = '20', guns = ''] = process.argv.slice(2);
  const browser = await chromium.launch(), page = await browser.newPage(); let bad = 0; const no = (...a) => { bad++; console.log('FAIL', ...a); };
  page.on('pageerror', (e) => no('PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await page.goto('file://' + path.join(__dirname, '..', 'index.html') + '?test'); await page.waitForTimeout(400);
  await page.evaluate(BOT);
  const play = (seed, gun, o) => page.evaluate(([s, g, q]) => window.owPlay(s, g, q), [seed, gun, o || {}]);
  const arenas = await page.evaluate(() => CB.Overwatch.ARENAS.map((A) => A.id));
  const kinds = {}; let total = 0, won = 0, worst = null, secs = 0;
  const count = (r) => {
    r.log.forEach((l) => { total++; const k = kinds[l.kind] || (kinds[l.kind] = { n: 0, ok: 0, took: 0, left: 99 }); k.n++; if (l.ok) { won++; k.ok++; k.took += l.took; if (l.kind !== 'protect') k.left = Math.min(k.left, l.left); } else no(r.gun, 'seed ' + r.seed, r.arena, 'job ' + l.n, l.kind, l.why, 'after ' + l.took.toFixed(1) + ' s, rounds ' + l.used); });
    if (r.same.length) no('somebody else fits the description', r.seed, r.arena, r.same.join(' '));
    if (r.maxGap > 14) no('a gap of ' + r.maxGap + ' s between jobs', r.seed, r.arena);
    secs += r.t;
  };
  const list = guns ? guns.split(',') : ['fenwick'];
  for (const g of list) for (let i = 0; i < 10; i++) { const r = await play(1001 + i * 37, g, { arena: arenas[i % arenas.length], jobs: +jobs }); console.log(g.padEnd(9), String(r.seed), r.arena.padEnd(6), r.log.filter((l) => l.ok).length + '/' + r.log.length, 'in ' + r.t + ' s, longest gap ' + r.maxGap + ' s, most people ' + r.maxActors + ', score ' + r.score); count(r); }
  console.log(won + ' of ' + total + ' jobs won, ' + (secs / total).toFixed(1) + ' s each with the wait between them');
  Object.keys(kinds).forEach((k) => { const q = kinds[k]; console.log('  ' + k.padEnd(8), q.ok + '/' + q.n, 'took ' + (q.took / Math.max(1, q.ok)).toFixed(1) + ' s on average' + (q.left < 99 ? ', least time left ' + q.left.toFixed(1) + ' s' : '')); });
  if (total < 200 && !guns && +jobs >= 20) no('only ' + total + ' jobs were played');
  if (!guns) {
    for (const g of ['ratter', 'ibex', 'whisper', 'stormglass']) for (const a of arenas) { const r = await play(77 + a.length, g, { arena: a, jobs: 9, react: 1.2 }); const n = r.log.filter((l) => l.ok).length; if (n < r.log.length) r.log.filter((l) => !l.ok).forEach((l) => no(g, a, 'job ' + l.n, l.kind, l.why)); else console.log(g.padEnd(10), a.padEnd(6), n + '/' + r.log.length); }
    const a = await play(4242, 'fenwick', { jobs: 14 }), b = await play(4242, 'fenwick', { jobs: 14 }), c = await play(4243, 'fenwick', { jobs: 14 });
    if (a.hash !== b.hash) no('the same seed played differently', a.hash, b.hash); if (a.hash === c.hash) no('two seeds played the same');
    const idle = await play(4242, 'fenwick', { jobs: 14, idle: true, lives: 3 });
    if (idle.sig.some((s, i) => s !== a.sig[i])) no('the jobs changed with how well it was played'); if (!idle.over || idle.log.length !== 3 || idle.log.some((l) => l.ok)) no('doing nothing did not end in three mistakes', JSON.stringify(idle.mistakes));
    const civ = await play(4242, 'fenwick', { jobs: 14, civ: true, lives: 3 }); if (!civ.over || !civ.mistakes.some((m) => /bystander/.test(m.why))) no('shooting a bystander was not a mistake', JSON.stringify(civ.mistakes));
    const days = await page.evaluate(() => (CB.Overwatch.dailyFor ? [20270101, 20270101, 20270102].map((d) => JSON.stringify(CB.Overwatch.dailyFor(d))) : null));
    if (days) { if (days[0] !== days[1] || days[0] === days[2]) no('the daily contract is not one a day'); }
    for (let d = 0; d < 30; d++) { const s = await page.evaluate((q) => CB.Overwatch.dailyFor(20270101 + q).seed, d); const r = await play(s, 'fenwick', { daily: true, lives: 3, jobs: 6 }); if (!r.log.length || r.log.some((l) => !l.ok)) no('daily ' + (20270101 + d), JSON.stringify(r.log.filter((l) => !l.ok))); }
    console.log('same seed same run, idle run ends, 30 daily contracts played');
  }
  await browser.close(); console.log(bad ? bad + ' problems' : 'overwatch: all good'); process.exitCode = bad ? 1 : 0;
})();
