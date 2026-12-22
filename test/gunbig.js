// Rifles large, two pictures each (whole, and close on the action), for checking the artwork.
// usage: node test/gunbig.js <guns|all> [skin] [cfgJSON] [name] [pageWidth] [time]   env: HTML=other page, CLOSE=0 whole only, X=share of the rifle to look at (0..1), Z=zoom
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const [guns = 'all', skin = 'factory', cfg = '{}', name = 'big', W = '1500', time = '1.3'] = process.argv.slice(2), E = process.env;
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1000, height: 800 } })).newPage();
  let bad = 0; p.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 4).join('\n')); });
  await p.goto('file://' + path.resolve(E.HTML || path.join(__dirname, '..', 'index.html')) + '?test'); await p.waitForTimeout(400);
  fs.mkdirSync(path.join(__dirname, '..', 'shots'), { recursive: true });
  const url = await p.evaluate(({ guns, skin, cfg, W, time, close, X, Z }) => {
    const L = guns === 'all' ? CB.GUNS.map((g) => g.id) : guns.split(','), sk = skin.split(','), rows = []; L.forEach((g) => sk.forEach((s) => rows.push([g, s])));
    const cols = close ? 2 : Math.min(2, rows.length), cw = W / cols, ch = Math.round(cw * 0.33), n = close ? rows.length : Math.ceil(rows.length / cols);
    const c = document.createElement('canvas'); c.width = W; c.height = n * ch; const x = c.getContext('2d'); x.fillStyle = '#39424c'; x.fillRect(0, 0, W, n * ch);
    rows.forEach(([g, s], i) => {
      const k = Object.assign(CB.defaultConfig(g), cfg, { skin: s }), cx = close ? 0 : (i % cols) * cw, cy = (close ? i : Math.floor(i / cols)) * ch;
      x.save(); x.beginPath(); x.rect(cx, cy, cw, ch); x.clip(); CB.drawGun(x, g, k, cx + cw / 2, cy + ch / 2, cw - 20, ch - 10, { time }); x.restore();
      x.fillStyle = '#fff'; x.font = '12px sans-serif'; x.fillText(g + ' / ' + s, cx + 6, cy + 14);
      if (close) { x.save(); x.beginPath(); x.rect(cw, cy, cw, ch); x.clip(); CB.drawGun(x, g, k, cw + cw / 2 + (0.5 - X) * cw * Z, cy + ch * 0.5 + ch * 0.1 * Z, cw * Z, ch * Z, { time }); x.restore(); }
    });
    return c.toDataURL('image/png');
  }, { guns, skin, cfg: JSON.parse(cfg), W: +W, time: +time, close: E.CLOSE !== '0', X: +(E.X || 0.36), Z: +(E.Z || 2.6) });
  const f = path.join(__dirname, '..', 'shots', name + '.png'); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log(f); await b.close(); process.exit(bad ? 1 : 0);
})();
