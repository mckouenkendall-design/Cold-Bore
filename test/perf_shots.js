// The same frames as perf.js, saved as pictures, to lay one build beside another.
//   node test/perf_shots.js <page.html> <out folder> [missions] [cases] ; then: python3 test/perf_diff.py <folder A> <folder B>
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const [file, dir, mis = 'c1m1,c1m3,c1m5,c2m2,c2m4,c3m1,c3m4,c4m2,c4m5,c5m2,c5m5,c6m2', cases = 'idleMin,idleMax,sweepMax,holdMax,fireMax,zoomMid'] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto('file://' + path.resolve(file) + '?test'); await page.waitForTimeout(500); await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'perf_page.js'), 'utf8') });
  for (const m of mis.split(',')) for (const c of cases.split(',')) {
    const u = await page.evaluate(([m, c]) => { window.perfSt = perfState(m, c); perfRun(c === 'fireMax' ? 12 : 16, 1); return perfSt.V.cv.toDataURL('image/png'); }, [m, c]);
    fs.writeFileSync(path.join(dir, m + '_' + c + '.png'), Buffer.from(u.split(',')[1], 'base64'));
  }
  await browser.close();
})();
