// Draw time per frame, measured in headless Chrome. There is no graphics card there, so everything
// is drawn in software and the numbers are far higher than a phone's: what they are good for is one
// build against another. Every case draws the same frames from the same state.
//   node test/perf.js a.html,b.html [missions|all] [cases] [out.json]    (one page is fine too)
//   WHERE=1 node test/perf.js ...     also split each case (of the last page) by drawing step and scene item
// The two pages take turns in small batches, and the quickest third of the batches counts, so other
// work on the machine hits both alike. CPU time of the page's own thread, in ms a frame.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const MIS = 'c1m1,c1m3,c1m5,c2m2,c2m4,c3m1,c3m4,c4m2,c4m5,c5m2,c5m5,c6m2', CASES = 'idleMin,idleMax,sweepMin,sweepMax,holdMax,fireMax,zoomMid';
(async () => {
  const [a0, a1, a2, out] = process.argv.slice(2), files = a0 || path.join(__dirname, "..", "index.html"), mis = a1 || MIS, cases = a2 || CASES, browser = await chromium.launch(), P = [];
  for (const f of files.split(',')) {
    const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })).newPage();
    page.on('pageerror', (e) => console.log('PAGEERROR', f, e.message)); await page.goto('file://' + path.resolve(f) + '?test'); await page.waitForTimeout(500);
    await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'perf_page.js'), 'utf8') });
    const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
    P.push({ page, cpu: async () => (await cdp.send('Performance.getMetrics')).metrics.find((x) => x.name === 'ThreadTime').value * 1000 });
  }
  const want = mis === 'all' ? await P[0].page.evaluate(() => CB.MISSIONS.map((m) => m.id)) : mis.split(','), res = {}, sum = {}, low = (a) => { a.sort((x, y) => x - y); const n = Math.max(1, Math.round(a.length / 3)); return a.slice(0, n).reduce((x, y) => x + y, 0) / n; };
  for (const m of want) for (const c of cases.split(',')) {
    for (const p of P) { await p.page.evaluate(([m, c]) => { window.perfSt = perfState(m, c); perfRun(8, 2); }, [m, c]); p.d = []; p.s = []; }
    const n = 4; for (let b = 0; b < 9; b++) for (const p of P) { const t0 = await p.cpu(); await p.page.evaluate((n) => perfRun(n, 0), n); const t1 = await p.cpu(); await p.page.evaluate((n) => perfRun(n, 1), n); p.s.push((t1 - t0) / n); p.d.push((await p.cpu() - t1) / n); }
    const r = P.map((p) => Math.max(0, low(p.d) - low(p.s))), hud = []; for (const p of P) hud.push(await p.page.evaluate(() => perfHud()));
    res[m + ' ' + c] = r; (sum[c] = sum[c] || []).push(r);
    console.log((m + ' ' + c).padEnd(16), 'picture ' + r.map((x) => x.toFixed(1)).join(' -> '), '  display ' + hud.map((x) => x.toFixed(2)).join(' -> '));
    if (process.env.WHERE) console.log('   ' + (await P[P.length - 1].page.evaluate(() => perfWhere())).slice(0, 16).join('\n   '));
  }
  for (const c in sum) console.log(c.padEnd(10), 'mean ' + P.map((p, i) => (sum[c].reduce((a, r) => a + r[i], 0) / sum[c].length).toFixed(1)).join(' -> '), '  worst ' + P.map((p, i) => Math.max(...sum[c].map((r) => r[i])).toFixed(1)).join(' -> '));
  if (out) fs.writeFileSync(out, JSON.stringify(res, null, 1));
  await browser.close();
})();
