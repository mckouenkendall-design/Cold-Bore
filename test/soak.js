// Plays every contract BADLY, to find the states a tidy test bot never reaches: contracts that
// can no longer be won or lost ("limbo"), contracts won by doing nothing, people who are stuck.
// Each mission is played with a set of clumsy habits (never fires; fires at once; puts a round in
// the ground beside the target and waits; shoots a guard first; shoots every object in the scene;
// empties the rifle at the sky), and every run must end by itself inside `seconds`, or still be
// winnable at that point (a target alive, on the scene and moving about counts as winnable).
// usage: node test/soak.js [missionId,missionId|all] [seconds] [all]     ("all" lists every run)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : null, maxT = +(process.argv[3] || 200), list = process.argv[4] === 'all';
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
  await page.goto('file://' + path.join(__dirname, '..', 'index.html') + '?test');
  await page.waitForTimeout(400);
  const ids = (await page.evaluate(() => CB.MISSIONS.map((m) => m.id))).filter((id) => !only || only.indexOf(id) >= 0);
  let bad = 0, runs = 0;
  for (const id of ids) {
    const rows = await page.evaluate(({ id, maxT }) => {
      const M = CB.MISSIONS.find((m) => m.id === id), out = [];
      const loudId = CB.GUNS.map((g) => g.id).filter((g) => !CB.gunAllowed(M, CB.buildStats(g, CB.Test.cfgFor(M, g))));
      const pick = loudId.indexOf('fenwick') >= 0 ? 'fenwick' : loudId[0];
      const cfg = CB.Test.cfgFor(M, pick), st = CB.buildStats(pick, cfg);
      const habits = ['idle', 'at once', 'ground then wait', 'ground then shoot', 'guard first', 'every object', 'sky'];
      (M.testFlags || [{}]).forEach((flags) => habits.forEach((h) => {
        const sim = new CB.Sim(M, st, 0, { flags, shotSeed: 7 }), dt = 1 / 60; let fired = 0, wait = 0, oi = 0, gi = 0;
        const objs = sim.S.objects.filter((o) => o.kind !== 'duck' && o.r > 0);
        const kills = sim.rules.kill.length ? sim.rules.kill : sim.actors.filter((a) => a.role === 'target' || a.role === 'hostile').map((a) => a.id);
        const at = (p, vx) => { const s = sim.aimFor(p.x, p.y, p.z, vx ? { vx } : null); sim.sh.ax = s.ax - sim.sh.swx - sim.sh.recx - sim.sh.offx; sim.sh.ay = s.ay - sim.sh.swy - sim.sh.recy - sim.sh.offy; if (sim.sh.ax < sim.lim.x0 || sim.sh.ax > sim.lim.x1 || sim.sh.ay < sim.lim.y0 || (h !== 'sky' && sim.sh.ay > sim.lim.y1)) return; /* the scope cannot point there */ if (sim.canFire() && Math.abs(sim.sh.recvy) < 0.6 && Math.abs(sim.sh.recy) < 0.05) { sim.fire(); fired++; wait = 2.5; } };
        const live = () => kills.map((k) => sim.byId[k]).find((a) => a && !a.dead && !a.gone && !a.hidden);
        const inRoomView = (a) => !a.behind || a.plane.openings.some((o) => o.room === a.room && a.x > o.x + 0.1 && a.x < o.x + o.w - 0.1);
        const shootLive = () => { const a = live(); if (a && inRoomView(a)) at(sim.partPoint(a, 'torso'), a.goal !== null ? a.vx : a.inVeh ? a.inVeh.v * a.inVeh.dir : 0); };
        const ground = () => { const a = live() || sim.actors.find((q) => !q.gone && !q.hidden); if (a) at({ x: a.x + 4, y: Math.max(a.y - 0.4, -0.4), z: a.plane.z }); };
        const texts = [];
        while (sim.state === 'play' && sim.t < maxT) {
          wait -= dt;
          if (wait <= 0 && sim.t > 1) {
            if (h === 'at once') shootLive();
            else if (h === 'ground then wait') { if (!fired) ground(); }
            else if (h === 'ground then shoot') { if (!fired) ground(); else if (sim.t > 8) shootLive(); }
            else if (h === 'guard first') { const g = sim.actors.filter((a) => a.role === 'guard' && !a.dead && !a.gone && !a.hidden); if (g[0] && gi < 3 && inRoomView(g[0])) { gi++; at(sim.partPoint(g[0], 'torso'), g[0].goal !== null ? g[0].vx : 0); } else if (gi) shootLive(); }
            else if (h === 'every object') { if (oi < objs.length) { const o = objs[oi]; if (o.alive && !o.gone && fired < 40) { const n = fired; at({ x: o.x, y: o.y, z: o.plane.z }); if (fired > n) oi++; } else oi++; } }
            else if (h === 'sky') at({ x: 0, y: 150, z: sim.S.refZ });
          }
          sim.step(dt); sim.ev.length = 0;
        }
        const r = sim.result, a = kills.map((k) => sim.byId[k]).filter((q) => q && !q.dead);
        const row = { h, flags, t: +sim.t.toFixed(0), shots: sim.stats.shots, end: sim.state === 'play' ? 'limbo' : r.win ? 'won' : 'lost', code: r && r.fail ? r.fail.code : '', text: r && r.fail ? r.fail.text : '', stars: r ? r.stars : 0, alarm: sim.alarmT === null ? null : +sim.alarmT.toFixed(1), left: a.map((q) => q.id + (q.gone ? ' GONE' : '') + (q.hidden ? ' HIDDEN' : '') + ' ' + q.state + ' ' + q.anim + ' x' + q.x.toFixed(1) + (q.behind && !inRoomView(q) ? ' out of sight' : '')) };
        // trouble: over by itself with a win nobody earned, or never over and nobody left to hit
        row.bad = (row.end === 'won' && row.shots === 0 && !M.outcomes) || (row.end === 'limbo' && (a.length === 0 ? !sim.rules.destroy.length && !sim.rules.until && true : a.every((q) => q.gone || q.hidden || (q.behind && !inRoomView(q) && q.goal === null))));
        out.push(row);
      }));
      return out;
    }, { id, maxT });
    rows.forEach((r) => { runs++; if (r.bad) bad++; if (list || r.bad || (r.end === 'won' && r.stars === 3 && r.t < 12)) console.log((r.bad ? 'BAD  ' : r.end === 'limbo' ? 'open ' : '     ') + id.padEnd(6) + r.h.padEnd(18) + r.end.padEnd(6) + (r.code || '').padEnd(9) + 't=' + String(r.t).padEnd(4) + ' shots ' + String(r.shots).padEnd(3) + (r.end === 'won' ? ' ' + '*'.repeat(r.stars) : '') + ' alarm ' + r.alarm + ' ' + JSON.stringify(r.flags) + ' ' + (r.end === 'limbo' ? r.left.join('; ') : r.text)); });
  }
  console.log('soak: ' + runs + ' runs, ' + bad + ' bad');
  if (errs.length) { console.log([...new Set(errs)].slice(0, 5).join('\n')); bad++; }
  await browser.close(); process.exit(bad ? 1 : 0);
})();
