// How long a rifle takes to draw: each moving skin drawn 120 frames at the bench's size on a phone, and how
// long its textures take to make the first time. usage: node test/gunperf.js [page.html] [skins|r4|all] [gun]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const [html = path.join(__dirname, '..', 'index.html'), what = 'r4', gun = 'corvid'] = process.argv.slice(2);
  const b = await chromium.launch(), p = await b.newPage(); await p.goto('file://' + path.resolve(html) + '?test'); await p.waitForTimeout(400); await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  const r = await p.evaluate(({ what, gun }) => {
    const L = what === 'r4' ? CB.SKINS.filter((s) => s.r === 4 && !s.mastery) : what === 'all' ? CB.SKINS.filter((s) => !s.mastery) : what.split(',').map((i) => CB.SKIN_BY_ID[i]).filter(Boolean), c = document.createElement('canvas'); c.width = 1420; c.height = 480; const x = c.getContext('2d', { willReadFrequently: true });
    return L.map((s) => { const cfg = Object.assign(CB.defaultConfig(gun), { skin: s.id }), d = (t) => { x.clearRect(0, 0, 1420, 480); CB.drawGun(x, gun, cfg, 710, 240, 1400, 460, { time: t }); }; let t0 = performance.now(); d(0.5); const first = performance.now() - t0; d(0.52); d(0.54); x.getImageData(0, 0, 1, 1); t0 = performance.now(); for (let i = 0; i < 60; i++) d(1 + i / 60); x.getImageData(0, 0, 1, 1); return [s.id, +first.toFixed(0), +((performance.now() - t0) / 60).toFixed(2)]; });
  }, { what, gun });
  r.sort((a, c) => c[2] - a[2]); console.log('skin            first draw ms   per frame ms'); r.forEach((q) => console.log(q[0].padEnd(16), String(q[1]).padStart(8), String(q[2]).padStart(14))); console.log('average per frame', (r.reduce((a, q) => a + q[2], 0) / r.length).toFixed(2), ' slowest first draw', Math.max(...r.map((q) => q[1]))); await b.close();
})();
