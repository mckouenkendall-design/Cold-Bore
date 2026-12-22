// Overwatch and the daily contract through the real menus, the real loop and real taps:
//   - one tap on the contracts screen starts a run; the strip and the goal ladder show and lead somewhere
//   - a run played on the glass scores, a mistake costs one of three, the job line and the score box
//     never touch anything else on the glass, at three sizes
//   - ending a run from the notebook keeps what it earned; the best is kept; an old save still loads
//   - today's contract is won, pays once, starts a streak, and carries on the next day
//   - drawing time per frame against an ordinary contract
// usage: node test/overwatch_ui.js      (pictures in shots/owui_*.png)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch(); let bad = 0; const ok = (c, t, ...x) => { if (!c) { bad++; console.log('FAIL', t, ...x); } else console.log('  ok ', t); };
  for (const [w, h, side, bot] of [[844, 390, 50, 21], [667, 375, 50, 21], [932, 430, 59, 21]]) {
    console.log(w + 'x' + h);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await ctx.newPage();
    page.on('pageerror', (e) => { bad++; console.log('PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')); });
    await page.goto('file://' + path.join(__dirname, '..', 'index.html') + '?test'); await page.waitForTimeout(400);
    const ev = (f, a) => page.evaluate(f, a), snap = (n) => page.screenshot({ path: path.join(__dirname, '..', 'shots', 'owui_' + w + '_' + n + '.png') });
    // a save from before any of this, with one contract done
    await ev((i) => { const r = document.documentElement.style; r.setProperty('--sal', i[0] + 'px'); r.setProperty('--sar', i[0] + 'px'); r.setProperty('--sab', i[1] + 'px'); CB.Game.resize(); const d = CB.Save.fresh(); d.seen = { prologue: 1, ch1: 1 }; delete d.goals; delete d.over; d.daily = { day: 20260101, id: 'c1m1', paid: 1 }; localStorage.setItem('coldbore.save.v1', JSON.stringify(d)); CB.Save.load(); CB.UI.tab = 'contracts'; CB.UI.hub(); }, [side, bot]);
    ok(!(await page.$('[data-a="overwatch"]')), 'a brand new player sees only the goal'); await snap('new');
    await ev(() => { CB.Save.data.missions.c1m1 = { done: true, stars: 2, ch: false, plays: 1, best: null }; CB.UI.hub(); });
    await page.tap('[data-a="goals"]'); await page.waitForTimeout(250); ok(await page.$('.goals .gl'), 'the ladder opens'); await snap('goals'); await page.tap('.goals .gl'); await page.waitForTimeout(300); ok(await page.$('#ui.is-brief'), 'its first line leads to the next contract');
    await ev(() => { CB.UI.tab = 'contracts'; CB.UI.hub(); }); await page.tap('[data-a="overwatch"]'); await page.waitForTimeout(500);
    ok(await ev(() => CB.Game.state === 'mission' && !!CB.Game.sim.ow), 'one tap starts Overwatch');
    // play: aim perfectly with the game's own solver, tap FIRE
    const overlap = () => ev(() => { const L = ['.h-timer', '.h-obj', '.h-spot', '.h-ff', '.h-pause', '.h-reload', '.h-focus', '.h-fire', '.h-breath', '.h-strip', '.h-zoom .zk', '.h-sub .radio'].map((s) => [s, document.querySelector('#hud ' + s)]).filter((q) => q[1] && getComputedStyle(q[1]).display !== 'none' && q[1].getBoundingClientRect().width).map((q) => [q[0], q[1].getBoundingClientRect()]), out = []; for (let i = 0; i < L.length; i++) { const A = L[i][1]; if (A.right > innerWidth - 1 || A.left < 0 || A.top < 0) out.push(L[i][0] + ' off the screen'); for (let j = i + 1; j < L.length; j++) { const B = L[j][1], round = /reload|focus|fire|breath/; if (round.test(L[i][0]) && round.test(L[j][0])) continue; if (Math.min(A.right, B.right) - Math.max(A.left, B.left) > 1 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 1) out.push(L[i][0] + ' on ' + L[j][0]); } } return out; });
    const play = (jobs, fast) => ev(([jobs, fast]) => new Promise((done) => {
      const G = CB.Game; let n0 = G.sim.ow.log.length, last = null, since = 0; const t0 = performance.now();
      const id = setInterval(() => { const s = G.sim; if (!s || G.state !== 'mission') { clearInterval(id); done('ended'); return; } const W = s.ow;
        if (W.log.length - n0 >= jobs || performance.now() - t0 > 100000) { clearInterval(id); done(W.log.length - n0); return; }
        if (G.cine) return; if (fast && !s.bullets.some((b) => b.alive)) for (let i = 0; i < 6 && s.state === 'play' && !W.over; i++) G.simStep(); // (hurry the waiting along)
        const J = W.job; if (J !== last) { last = J; since = s.t; } if (!J || s.t - since < 0.6 || W.over) return;
        let p, vx = 0; if (J.kind === 'car') { const v = s.byId[J.car]; if (!v || Math.abs(v.x) > 30) return; p = { x: v.x + v.dir * 0.31 * v.def.len, y: v.def.wheel, z: v.plane.z }; vx = v.v * v.dir; } else { const a = s.byId[J.who.t]; if (!a || a.dead || a.gone || (a.room && a.goal !== null)) return; p = s.partPoint(a, 'torso'); vx = a.goal !== null ? a.vx : 0; if (s.actors.some((q) => q !== a && !q.dead && !q.gone && !q.inVeh && q.plane && q.plane.z <= a.plane.z && Math.abs(q.x - a.x) < 1)) return; }
        const sol = s.aimFor(p.x, p.y, p.z, { vx }); s.sh.ax = sol.ax - s.sh.swx - s.sh.recx - s.sh.offx; s.sh.ay = sol.ay - s.sh.swy - s.sh.recy - s.sh.offy; if (s.canFire() && !s.bullets.some((b) => b.alive)) G.fire(); }, 15); }), [jobs, fast]);
    const n1 = await play(3, true), st = await ev(() => { const W = CB.Game.sim.ow; return { score: W.score, done: W.done, box: document.querySelector('.h-timer').textContent, oracle: !!CB.Game.oracle, log: W.log.map((l) => l.kind + (l.ok ? '' : ' ' + l.why)) }; });
    ok(n1 >= 3 && st.done >= 2 && st.score > 0, 'jobs are played and scored on the glass', JSON.stringify(st)); ok(!st.oracle, 'an endless run carries no second copy of the world');
    await page.waitForFunction(() => CB.Game.sim && CB.Game.sim.ow.job, null, { timeout: 60000 }); await page.waitForTimeout(700); const o1 = await overlap(); ok(!o1.length, 'nothing on the glass touches anything else', o1.join(', ')); await snap('play');
    await ev(() => { const W = CB.Game.sim.ow; W.oops = { code: 'civ' }; }); await page.waitForTimeout(400); const lv = await ev(() => ({ lives: CB.Game.sim.ow.lives, m: CB.Game.sim.ow.mult, pips: document.querySelectorAll('.h-timer i.x').length })); ok(lv.lives <= 2 && lv.m === 1 && lv.pips >= 1, 'a mistake costs one of three and the multiplier', JSON.stringify(lv)); await snap('mistake');
    // drawing time
    if (w === 844) { const time = () => ev(() => { const G = CB.Game, t = []; for (let i = 0; i < 40; i++) { const a = performance.now(); G.view.draw(G.sim, 0.016, 0.016); G.view.ctx && G.view.ctx.getImageData(0, 0, 1, 1); t.push(performance.now() - a); } t.sort((p, q) => p - q); return +t[20].toFixed(1); }); const a = await time(); const people = await ev(() => CB.Game.sim.actors.filter((q) => !q.gone).length); await ev(() => { CB.Game.stop(); CB.UI.launch('c1m5', {}); for (let i = 0; i < 900; i++) CB.Game.sim.step(1 / 60); }); const b = await time(); console.log('  drawing one frame here (no GPU): Overwatch ' + a + ' ms with ' + people + ' people, The 9:15 ' + b + ' ms'); ok(a < b * 1.6 + 4, 'Overwatch draws about as fast as a contract'); await ev(() => { CB.Game.stop(); CB.UI.startOverwatch(5); }); await play(1, true); }
    const before = await ev(() => { const d = CB.Save.data; return { cr: d.credits, done: CB.Game.sim.ow.done, score: CB.Game.sim.ow.score }; });
    await page.tap('.h-pause'); await page.waitForTimeout(300); await snap('notebook'); await page.tap('#overlay [data-a="leave"]'); await page.waitForTimeout(700);
    const af = await ev(() => { const d = CB.Save.data; return { cr: d.credits, best: d.over.best, runs: d.over.runs, page: !!document.querySelector('.owres'), kills: d.stats.kills }; }); ok(af.page && af.cr > before.cr && af.best >= before.score && af.runs >= 1 && af.kills > 0, 'ending a run from the notebook keeps what it earned', JSON.stringify([before, af])); await snap('end');
    // the daily contract, to its end
    await page.tap('.owres [data-a="leave"]'); await page.waitForTimeout(400); ok(await page.$('.gstrip'), 'back on the contracts screen'); await page.tap('[data-a="daily"]'); await page.waitForTimeout(400); ok(await ev(() => CB.Game.sim.ow.daily && !!CB.Game.oracle), 'the daily contract starts');
    let r = await play(6, true); let film = false; for (let i = 0; i < 240 && !(await page.$('.owres')); i++) { film = film || await ev(() => CB.Game.cine); if (film) await page.touchscreen.tap(w / 2, h / 2); await page.waitForTimeout(250); }
    await page.waitForTimeout(600); const D = await ev(() => { const d = CB.Save.data, T = CB.Overwatch.daily(); return { run: d.dailyRun, done: T.done, txt: (document.querySelector('.owres') || {}).innerText }; }); console.log('  the last shot ' + (film ? 'had the kill camera' : 'did not have the kill camera')); await snap('daily');
    ok(D.txt, 'the daily contract ends on its page'); if (!D.done) console.log('  (this machine player lost it: ' + (D.txt || '').replace(/\n/g, ' | ') + ')');
    const S = await ev(() => { const O = CB.Overwatch, d = CB.Save.data; d.dailyRun = null; const c0 = d.credits, a = O.bankDaily(20261230, 100, true), b = O.bankDaily(20261230, 100, true), c = O.bankDaily(20261231, 100, true), e = O.bankDaily(20270101, 100, true), f = O.bankDaily(20270103, 100, true); return [a.fee, b.fee, c.fee, e.fee, f.fee, d.dailyRun.streak, d.dailyRun.best]; });
    ok(S.join() === '1200,0,1400,1600,1200,1,3', 'it pays once a day, more for each day in a row (over New Year too), and a missed day starts again', S.join());
    await ctx.close();
  }
  await browser.close(); console.log(bad ? bad + ' problems' : 'overwatch_ui: all good'); process.exitCode = bad ? 1 : 0;
})();
