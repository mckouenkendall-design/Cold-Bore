// How much canvas the page holds while several contracts are played one after another (iPhone Safari
// closes a page that holds too much), and what start-up costs.   node test/memory.js [page.html] [missions]
// Megabytes are width x height x 4 of every canvas alive: 'held' after the browser has cleared up, 'made'
// all that was created during the contract, which is what a slow clear-up could pile up at worst.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const [file = path.join(__dirname, '..', 'index.html'), mis = 'c1m1,c2m2,c3m4,c4m5,c5m2,c6m2'] = process.argv.slice(2), browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })).newPage(); page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.addInitScript(() => {
    const o = document.createElement.bind(document), all = []; window.__made = 0; const D = {}; ['width', 'height'].forEach((k) => { D[k] = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, k); Object.defineProperty(HTMLCanvasElement.prototype, k, { get() { return D[k].get.call(this); }, set(v) { D[k].set.call(this, v); if (k === 'height') window.__made += D.width.get.call(this) * v * 4; } }); });
    document.createElement = function (t) { const e = o(t); if (String(t).toLowerCase() === 'canvas') all.push(new WeakRef(e)); return e; };
    window.__held = () => { let b = 0, n = 0; const L = []; const cs = new Set(document.querySelectorAll('canvas')); all.forEach((r) => { const c = r.deref(); if (c) cs.add(c); }); cs.forEach((c) => { const v = c.width * c.height * 4; if (v > 8) { b += v; n++; L.push([c.width + 'x' + c.height, v]); } }); L.sort((a, b2) => b2[1] - a[1]); return [b / 1048576, n, L.slice(0, 12).map((x) => x[0]).join(' ')]; };
  });
  const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
  await page.goto('file://' + path.resolve(file) + '?test'); await page.waitForTimeout(1500);
  const say = async (name) => { await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(100); await cdp.send('HeapProfiler.collectGarbage'); const h = await page.evaluate(() => __held()), made = await page.evaluate(() => { const m = __made / 1048576; __made = 0; return m; }); console.log(name.padEnd(18), 'held ' + h[0].toFixed(1) + ' MB in ' + h[1], ' made ' + made.toFixed(0) + ' MB   ' + h[2]); };
  await say('menu');
  await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'perf_page.js'), 'utf8') });
  for (const m of mis.split(',')) {
    for (const c of ['idleMin', 'zoomMid', 'idleMax', 'fireMax', 'zoomMid', 'holdMax']) await page.evaluate(([m, c]) => { window.perfSt = perfState(m, c); perfRun(45, 1); }, [m, c]);
    await say(m + ' playing'); await page.evaluate(() => { window.perfSt = null; CB.Game.stop(); }); await say(m + ' left');
  }
  await browser.close();
})();
