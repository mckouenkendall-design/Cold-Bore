// Pictures of Overwatch as it is played, one per kind of job, at a phone's size, through the real loop.
// usage: node test/owshots.js <prefix> [size 844|667|932] [arena,arena] [kinds] [zoom]
// Each picture is shots/<prefix>_<size>_<arena>_<kind>.png, taken shortly after the job is called with
// the scope near the person or car it is about. "end" and "dayend" are the two result pages.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [prefix = 'ow', size = '844', arenas = 'brick', kinds = 'find,drop,protect,crowd,car,run,window', zoom = '5'] = process.argv.slice(2);
  const [w, h, side, bot] = { 844: [844, 390, 50, 21], 667: [667, 375, 0, 0], 932: [932, 430, 59, 21] }[size];
  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await ctx.newPage();
  page.on('pageerror', (e) => { console.log('PAGEERROR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')); process.exitCode = 1; });
  await page.goto('file://' + path.join(__dirname, '..', 'index.html') + '?test'); await page.waitForTimeout(400);
  await page.evaluate((i) => { const r = document.documentElement.style; r.setProperty('--sal', i[0] + 'px'); r.setProperty('--sar', i[0] + 'px'); r.setProperty('--sab', i[1] + 'px'); CB.Game.resize(); CB.Save.data.missions.c1m1 = { done: true, stars: 3 }; CB.Game.noAutoPause = true; }, [side, bot]);
  const snap = (n) => page.screenshot({ path: path.join(__dirname, '..', 'shots', prefix + '_' + size + '_' + n + '.png') });
  for (const a of arenas.split(',')) for (const k of kinds.split(',')) {
    if (k === 'end' || k === 'dayend') {
      await page.evaluate(([a, day]) => { document.getElementById('ui').innerHTML = ''; const G = CB.Game, UI = CB.UI; if (day) UI.startDaily(); else { UI.startOverwatch(31); CB.MISSION_BY_ID.overwatch = CB.Overwatch.mission({ seed: 31, arena: a }); UI.launch('overwatch', {}); }
        const s = G.sim; for (let i = 0; i < 600; i++) s.step(1 / 60); const W = s.ow; W.score = day ? 6120 : 14385; W.done = day ? 5 : 13; W.maxMult = day ? 2 : 4; W.mistakes = [{ n: 4, kind: 'find', why: 'You hit a bystander' }].concat(day ? [] : [{ n: 9, kind: 'car', why: 'It got through' }, { n: 14, kind: 'crowd', why: 'That was your one shot' }]); W.lives = day ? 2 : 0; W.over = true; W.news.length = 0; }, [a, k === 'dayend']);
      await page.waitForFunction(() => document.querySelector('.owres'), null, { timeout: 60000 }); await page.waitForTimeout(900); await snap(a + '_' + k); continue;
    }
    const got = await page.evaluate(([a, k, z]) => {
      const G = CB.Game, O = CB.Overwatch; let seed = 1, n = 0;
      for (; seed < 400; seed++) { const M = O.mission({ seed, arena: a }), H = M.setup ? null : null; const sh = window._shape && window._shape[a] || ((window._shape = window._shape || {})[a] = (() => { const s = new CB.Sim(M, CB.buildStats('halden'), 0, { flags: {}, shotSeed: 1 }); return s.ow.shape; })()); if (sh && O.job(seed, 1, sh).kind && [1, 2, 3].some((q) => { if (O.job(seed, q, sh).kind === k) { n = q; return true; } return false; })) break; }
      if (!n) return null;
      CB.MISSION_BY_ID.overwatch = O.mission({ seed, arena: a }); CB.UI.launch('overwatch', { gun: 'halden' }); const s = G.sim, W = s.ow; let t = 0;
      const J0 = W.jobs[n]; // skip to the job we want
      if (n > 1) { W.n = n - 1; for (let q = 1; q < n; q++) delete W.jobs[q]; }
      while (!(W.job && W.job.k === n) && t++ < 6000) s.step(1 / 60);
      for (let i = 0; i < (k === 'car' ? 420 : k === 'protect' ? 2000 : 110); i++) { s.step(1 / 60); if (k === 'protect' && W.job && W.job.drawAt && s.t - W.job.drawAt > 0.9) break; if (k === 'window' && i > 70 && W.job && s.byId[W.job.who.t].goal === null) break; }
      s.ev.length = 0; const J = W.job; if (!J) return 'job over'; const T = k === 'car' ? s.byId[J.car] : s.byId[J.who.t], e = s.eye0, d = T.plane.z - e.z;
      s.sh.ax = ((T.x + 1 - e.x) / d) * 1000; s.sh.ay = ((T.y + 1.6 - e.y) / d) * 1000; s.sh.zoom = s.sh.zoomT = +z; return J.head + ': ' + J.text + '  wind ' + s.windBase.toFixed(1);
    }, [a, k, zoom]);
    console.log(a, k, got); if (!got) continue;
    await page.waitForTimeout(700); await snap(a + '_' + k); await page.evaluate(() => { CB.Game.stop(); CB.UI.tab = 'contracts'; });
  }
  await browser.close();
})();
