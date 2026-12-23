// The close look at a rifle: time to draw each frame while it zooms in, with and without the reuse of the
// last picture, and whether the picture it settles on is the sharp one. usage: node test/gunzoom.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); let bad = 0; p.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.message); });
  await p.goto('file://' + path.join(__dirname, '..', 'index.html') + '?test'); await p.waitForTimeout(400); await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  const r = await p.evaluate(() => {
    const mk = () => { const c = document.createElement('canvas'); c.width = 1420; c.height = 480; return c.getContext('2d', { willReadFrequently: true }); }, x = mk(), out = [];
    const d = (y, cfg, z, o) => { y.clearRect(0, 0, 1420, 480); CB.drawGun(y, 'corvid', cfg, 710, 240, 1190 * z, 300 * z, Object.assign({ time: 1 }, o)); };
    for (const skin of ['factory', 'living']) {
      const cfg = Object.assign(CB.defaultConfig('corvid'), { skin }), run = (zooming) => { for (let i = 0; i < 4; i++) d(x, cfg, 1); x.getImageData(0, 0, 1, 1); const T = []; for (let i = 1; i <= 20; i++) { const t = performance.now(); d(x, cfg, 1 + 0.079 * i, { zooming }); x.getImageData(0, 0, 1, 1); T.push(performance.now() - t); } return +(T.reduce((a, q) => a + q, 0) / 20).toFixed(1); };
      const plain = run(false), reuse = run(true); for (let i = 0; i < 3; i++) d(x, cfg, 2.6); const y = mk(); y.imageSmoothingEnabled = true; d(y, cfg, 2.6);
      const A = x.getImageData(0, 0, 1420, 480).data, B = y.getImageData(0, 0, 1420, 480).data; let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) > 40) n++;
      out.push([skin, plain, reuse, n]);
    } return out;
  });
  r.forEach((q) => console.log(q[0], 'ms a frame while zooming: redrawn', q[1], ' reused', q[2], ' pixels off once settled', q[3])); await b.close(); process.exit(bad ? 1 : 0);
})();
