// The economy, simulated: a player through 60 contracts on a fresh save, with the real reward code
// (Progress.apply, medals, mastery, ranks, chapter gold, Overwatch, the daily contract), buying the
// next rifle as soon as it can be had and parts with what is left over. Shows what each contract
// brought, how long the player ever goes with nothing, and when each rifle arrives.
//
// "Something worthwhile" is any of: a cache, a rank, a medal, a mastery step, a rifle or a part
// bought, a gift, a goal paid. Plain credits do not count.
//
// usage: node test/economy.js [players] [contracts] [mode] [list]
//   mode   story     only contracts: the story in order, going back for missing stars now and then
//          mixed     the same, plus an Overwatch run after every fourth contract and the daily contract
//                    after every sixth (one evening's play)
//   list   "list" prints every contract of the first player
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [players = '20', contracts = '60', only = '', list = ''] = process.argv.slice(2);
  const browser = await chromium.launch(), page = await browser.newPage(); page.on('pageerror', (e) => { console.log('PAGEERROR ' + e.message); process.exitCode = 1; });
  await page.goto('file://' + path.join(__dirname, '..', 'index.html') + '?test'); await page.waitForTimeout(400);
  for (const mode of only ? [only] : ['story', 'mixed']) {
    const out = await page.evaluate(([N, C, mode]) => {
      const { Save, Progress, MISSIONS, GUNS } = CB, all = [], G = CB.Goals, O = CB.Overwatch; const write = Save.write; Save.write = () => {};
      const parts = CB.PARTS || [], scopes = CB.SCOPES || [];
      for (let p = 0; p < N; p++) {
        const R = CB.util.makeRng(500 + p); Math.random = R.f; Save.data = Save.fresh(); const d = Save.data; d.seen.prologue = 1;
        const rows = [], guns = {}, buy = () => { const got = [];
          for (let g = 0; g < 3; g++) { const want = GUNS.filter((q) => !d.guns[q.id] && !q.special).sort((a, b) => a.price - b.price).find((q) => q.id !== 'ratter'); if (want && !Progress.buy('gun', want.id)) { got.push(want.name); guns[want.name] = rows.length + 1; d.equipped = want.id; } else break; }
          const nx = GUNS.filter((q) => !d.guns[q.id] && !q.special && q.id !== 'ratter').sort((a, b) => a.price - b.price)[0];
          // a part now and then: never more than a quarter of what is saved for the next rifle
          const pt = parts.concat(scopes).filter((q) => q.price > 0 && !d.parts[q.id] && !d.scopes[q.id] && q.price <= d.credits * 0.25).sort((a, b) => b.price - a.price)[0];
          if (pt && nx && !Progress.buy(parts.indexOf(pt) >= 0 ? 'part' : 'scope', pt.id)) got.push(pt.name); return got; };
        let day = 0;
        for (let i = 0; i < C; i++) {
          const nextM = MISSIONS.find((m) => !(d.missions[m.id] && d.missions[m.id].done)), back = MISSIONS.filter((m) => d.missions[m.id] && d.missions[m.id].done && (d.missions[m.id].stars < 3 || !d.missions[m.id].ch));
          const again = !nextM || (i % 5 === 4 && back.length), M = again ? (back.length ? back[R.i(0, back.length - 1)] : MISSIONS[R.i(0, MISSIONS.length - 1)]) : nextM;
          const better = again ? 0.2 : 0, clean = R.chance(0.55 + better), precise = R.chance(0.5 + better), n = Math.max(1, (M.rules && M.rules.kill || []).length), range = M.range || 300;
          const kills = []; for (let k = 0; k < n; k++) kills.push({ id: 'k' + k, how: 'shot', part: R.chance(0.4) ? 'head' : 'torso', range: range * R.r(0.95, 1.1), t: 20 + k * 9, moving: R.chance(0.25), lit: !R.chance(0.25), accident: false });
          const shots = n + (precise ? 0 : R.i(1, 3)), stars = 1 + (clean ? 1 : 0) + (precise ? 1 : 0);
          const res = { win: true, stars, clean, precise, challenge: R.chance(again ? 0.45 : 0.3), shots, par: n, time: R.r(25, 100), kills, outcome: null, stats: { longest: Math.max(...kills.map((k) => k.range)), heads: kills.filter((k) => k.part === 'head').length, glass: R.i(0, 1), misses: shots - n, breathUsed: true, duck: R.chance(0.35) } };
          const c0 = d.credits, pay = Progress.apply(M, res, { gun: d.equipped }), got = [];
          pay.caches.forEach((c) => got.push(c + ' cache')); if (pay.rankUps.length) got.push('rank ' + pay.rankUp.n); pay.medals.forEach((m) => got.push('medal ' + m.name)); if (pay.mastery.ups.length) got.push('mastery'); pay.unlocked.forEach((u) => got.push(u.text));
          if (G) G.sweep(true).forEach((g) => got.push('goal: ' + g.name));
          if (mode === 'mixed' && O && O.bank && i % 4 === 3) { const jobs = Math.round(5 + i / 7 + R.r(0, 4)), b = O.bank({ seed: 1, done: jobs, score: Math.round(jobs * jobs * 55 * R.r(0.8, 1.2)), maxMult: O.mult(jobs - 2), clean: 0 }, { kills: Array.from({ length: jobs }, () => ({ how: 'shot', part: R.chance(0.3) ? 'head' : 'torso', range: 170, t: 0, moving: R.chance(0.4), lit: true })), stats: { glass: 0 }, shots: jobs * 1.4 | 0, win: false }, d.equipped); got.push('[Overwatch ' + jobs + ': ' + b.cr + ' cr' + (b.got.length ? ', ' + b.got.join(', ') : '') + ']'); }
          if (mode === 'mixed' && O && O.bankDaily && i % 6 === 5) { day++; const b = O.bankDaily(20270100 + day, 5000, true, true); if (b) got.push('[daily: ' + b.cr + ' cr, ' + b.got.join(', ') + ']'); }
          while (d.caches.length) Progress.openCache();
          got.push(...buy()); rows.push({ i: i + 1, id: M.id, again, stars, cr: d.credits, earned: pay.cr, rank: Progress.rankNow().n, got });
        }
        let gap = 0, worst = 0, dry = 0; rows.forEach((r) => { if (r.got.length) gap = 0; else { gap++; dry++; } worst = Math.max(worst, gap); });
        all.push({ rows, guns, worst, dry, rifles: Object.keys(d.guns).length, credits: d.credits, skins: Object.keys(d.skins).length, rank: Progress.rankNow().n, medals: CB.Medals.have() });
      }
      Save.write = write; return { all, nGuns: GUNS.length, nMedals: CB.Medals.count() };
    }, [+players, +contracts, mode]);
    const A = out.all, avg = (f) => (A.reduce((s, a) => s + f(a), 0) / A.length);
    console.log('\n' + mode.toUpperCase() + ': ' + A.length + ' players, ' + contracts + ' contracts each');
    console.log('  contracts that brought nothing but credits: ' + avg((a) => a.dry).toFixed(1) + ' of ' + contracts + ', longest run of them ' + Math.max(...A.map((a) => a.worst)) + ' (average ' + avg((a) => a.worst).toFixed(1) + ')');
    console.log('  at the end: rank ' + avg((a) => a.rank).toFixed(0) + ' of 60, ' + avg((a) => a.rifles).toFixed(1) + ' of ' + out.nGuns + ' rifles, ' + avg((a) => a.skins).toFixed(0) + ' skins, ' + avg((a) => a.medals).toFixed(0) + ' of ' + out.nMedals + ' medals, ' + Math.round(avg((a) => a.credits)) + ' credits');
    const names = {}; A.forEach((a) => Object.keys(a.guns).forEach((g) => { (names[g] = names[g] || []).push(a.guns[g]); }));
    console.log('  rifles arrive at contract: ' + Object.keys(names).map((g) => [g, names[g].reduce((s, x) => s + x, 0) / names[g].length, names[g].length]).sort((a, b) => a[1] - b[1]).map((x) => x[0] + ' ' + x[1].toFixed(0) + (x[2] < A.length ? ' (' + x[2] + '/' + A.length + ')' : '')).join(', '));
    const at = [5, 10, 20, 30, 40, 50, 60].filter((n) => n <= +contracts); console.log('  earned from contracts by contract ' + at.map((n) => n + ': ' + Math.round(avg((a) => a.rows.slice(0, n).reduce((s, r) => s + r.earned, 0)))).join(', '));
    if (list) A[0].rows.forEach((r) => console.log(String(r.i).padStart(3), r.id, r.again ? 'again' : '     ', r.stars + '*', String(r.earned).padStart(6), 'rank ' + r.rank, '|', r.got.join('; ') || '-'));
  }
  await browser.close();
})();
